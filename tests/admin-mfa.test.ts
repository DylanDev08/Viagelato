import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {NextRequest,NextResponse} from "next/server";
import {POST} from "@/app/api/auth/admin-mfa/route";
import {adminLoginSession} from "@/lib/admin-login-session";
import {connected,privilegedDb} from "@/lib/supabase";
import {createAdminSessionProof} from "@/lib/admin-session-proof";
import {ADMIN_SESSION_PROOF_COOKIE} from "@/lib/admin-session-cookies";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/admin-login-session",()=>({adminLoginSession:vi.fn()}));
vi.mock("@/lib/supabase",()=>({connected:vi.fn(),privilegedDb:vi.fn()}));
const claims={sub:"admin-1",session_id:"session-1",aal:"aal1"};
const getClaims=vi.fn(),getUser=vi.fn(),listFactors=vi.fn(),challengeAndVerify=vi.fn(),rpc=vi.fn(),maybeSingle=vi.fn();
const clear=vi.fn(),signOut=vi.fn(async()=>({error:null}));
const origin="https://viagelato.online";
function req(proof:string|null=createAdminSessionProof(claims),code="123456",from=origin){
 const headers=new Headers({origin:from,"Content-Type":"application/json"});
 if(proof)headers.set("cookie",ADMIN_SESSION_PROOF_COOKIE+"="+proof);
 return new NextRequest(origin+"/api/auth/admin-mfa",{method:"POST",headers,body:JSON.stringify({code})});
}
beforeEach(()=>{
 vi.clearAllMocks();
 vi.stubEnv("ADMIN_REQUIRE_MFA","true");
 vi.stubEnv("ADMIN_SESSION_PROOF_SECRET","test-only-long-secret-for-admin-proof");
 vi.stubEnv("CHECKOUT_RATE_LIMIT_SALT","test-only-long-secret-for-rate-limit");
 vi.mocked(connected).mockReturnValue(true);
 getUser.mockResolvedValue({data:{user:{id:claims.sub}},error:null});
 getClaims.mockResolvedValue({data:{claims},error:null});
 maybeSingle.mockResolvedValue({data:{user_id:claims.sub},error:null});
 rpc.mockResolvedValue({data:true,error:null});
 listFactors.mockResolvedValue({data:{totp:[{id:"factor-1",status:"verified"}]},error:null});
 challengeAndVerify.mockResolvedValue({data:{},error:null});
 vi.mocked(adminLoginSession).mockReturnValue({client:{auth:{getClaims,getUser,signOut,mfa:{listFactors,challengeAndVerify}}},clear,response:(body:unknown,status=200)=>NextResponse.json(body,{status})} as unknown as ReturnType<typeof adminLoginSession>);
 vi.mocked(privilegedDb).mockReturnValue({rpc,from:()=>({select:()=>({eq:()=>({maybeSingle})})})} as unknown as ReturnType<typeof privilegedDb>);
});
afterEach(()=>vi.unstubAllEnvs());
describe("segundo factor administrativo",()=>{
 it("rechaza origen ajeno y formatos incorrectos antes de consultar Auth",async()=>{
  expect((await POST(req(null,"123456","https://evil.example"))).status).toBe(403);
  expect((await POST(req(null,"invalid"))).status).toBe(400);
  expect(getUser).not.toHaveBeenCalled();
 });
 it("no admite sesión sin prueba firmada",async()=>{
  expect((await POST(req(null))).status).toBe(401);
  expect(challengeAndVerify).not.toHaveBeenCalled();
 });
 it("aplica rol y límite antes del desafío",async()=>{
  maybeSingle.mockResolvedValueOnce({data:null,error:null});
  expect((await POST(req())).status).toBe(401);
  rpc.mockResolvedValueOnce({data:false,error:null});
  expect((await POST(req())).status).toBe(429);
  expect(challengeAndVerify).not.toHaveBeenCalled();
 });
 it("no concede acceso si el código es incorrecto",async()=>{
  challengeAndVerify.mockResolvedValueOnce({error:{message:"invalid"}});
  expect((await POST(req())).status).toBe(401);
 });
 it("exige AAL2 confirmado después de verificar el código",async()=>{
  expect((await POST(req())).status).toBe(401);
  expect(clear).toHaveBeenCalled();
 });
 it("verifica el factor del usuario y emite prueba de AAL2",async()=>{
  getClaims.mockResolvedValueOnce({data:{claims},error:null}).mockResolvedValueOnce({data:{claims:{...claims,aal:"aal2"}},error:null});
  const response=await POST(req());
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({authorized:true});
  expect(challengeAndVerify).toHaveBeenCalledWith({factorId:"factor-1",code:"123456"});
  expect(response.cookies.get(ADMIN_SESSION_PROOF_COOKIE)?.httpOnly).toBe(true);
 });
});
