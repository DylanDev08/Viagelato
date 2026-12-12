import {createHmac,randomUUID} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {z} from "zod";
import {adminLoginSession} from "@/lib/admin-login-session";
import {ADMIN_SESSION_PROOF_COOKIE,requireAdminMfa} from "@/lib/admin-session-cookies";
import {adminProofMaxAge,createAdminSessionProof,verifyAdminSessionProof} from "@/lib/admin-session-proof";
import {connected,privilegedDb} from "@/lib/supabase";
import {readJsonBody,RequestBodyError} from "@/lib/request-body";
import {isAllowedAdminMutation} from "@/lib/admin-origin";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const schema=z.object({code:z.string().regex(/^\d{6}$/)}).strict();
function deny(status:number,error:string){
 const r=NextResponse.json({error},{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
 if(status===429)r.headers.set("Retry-After","900");
 return r;
}
export async function POST(request:NextRequest){
 if(!isAllowedAdminMutation(request))return deny(403,"Origen no permitido");
 if(!requireAdminMfa()||!connected())return deny(503,"Verificación no disponible");
 let raw:unknown;
 try{raw=await readJsonBody(request,1024);}catch(e){return deny(e instanceof RequestBodyError?e.status:400,"Solicitud inválida");}
 const parsed=schema.safeParse(raw);
 if(!parsed.success)return deny(400,"Código inválido");
 try{
  const session=adminLoginSession(request);
  const verified=await session.client.auth.getUser();
  const user=verified.data.user;
  const jwt=await session.client.auth.getClaims();
  const claims=jwt.data?.claims;
  if(verified.error||!user||jwt.error||claims?.sub!==user.id||
    !verifyAdminSessionProof(claims,request.cookies.get(ADMIN_SESSION_PROOF_COOKIE)?.value))return deny(401,"No autorizado");
  const db=privilegedDb();
  const role=await db.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
  if(role.error||!role.data)return deny(401,"No autorizado");
  const salt=process.env.CHECKOUT_RATE_LIMIT_SALT;
  if(!salt||Buffer.byteLength(salt,"utf8")<32)return deny(503,"Verificación no disponible");
  const digest=createHmac("sha256",salt).update("admin-mfa:v1:"+user.id).digest("hex");
  const limit=await db.rpc("consume_checkout_attempt",{p_key_hash:digest,p_idempotency_key:randomUUID(),p_limit:6,p_window_minutes:15});
  if(limit.error||typeof limit.data!=="boolean")return deny(503,"Verificación no disponible");
  if(!limit.data)return deny(429,"Demasiados intentos");
  const factors=await session.client.auth.mfa.listFactors();
  const factor=factors.data?.totp.find(f=>f.status==="verified");
  if(factors.error||!factor)return deny(403,"Autenticador no disponible");
  const result=await session.client.auth.mfa.challengeAndVerify({factorId:factor.id,code:parsed.data.code});
  if(result.error)return session.response({error:"Código inválido"},401);
  const updated=await session.client.auth.getClaims();
  const next=updated.data?.claims;
  const proof=!updated.error&&next?.sub===user.id&&next.aal==="aal2"?createAdminSessionProof(next):null;
  if(!proof){
   await session.client.auth.signOut({scope:"local"}).catch(()=>{});
   session.clear();
   return session.response({error:"No se pudo verificar la sesión"},401);
  }
  const response=session.response({authorized:true});
  response.cookies.set(ADMIN_SESSION_PROOF_COOKIE,proof,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:adminProofMaxAge(next)});
  return response;
 }catch{return deny(503,"Verificación no disponible");}
}
