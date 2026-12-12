import {createHmac,timingSafeEqual} from "node:crypto";

// Only imported by the Node.js server/proxy. No secret in NEXT_PUBLIC_*.
function signature(claims:unknown):string|null{
 const secret=process.env.ADMIN_SESSION_PROOF_SECRET;
 if(!secret||Buffer.byteLength(secret,"utf8")<32||!claims||typeof claims!=="object")return null;
 const c=claims as Record<string,unknown>;
 if(typeof c.sub!=="string"||!c.sub||c.sub.length>128||
    typeof c.session_id!=="string"||!c.session_id||c.session_id.length>128)return null;
 return createHmac("sha256",secret)
  .update(JSON.stringify(["viagelato-admin-session-v1",c.sub,c.session_id])).digest("hex");
}
export function createAdminSessionProof(claims:unknown){return signature(claims);}
export function verifyAdminSessionProof(claims:unknown,proof:string|undefined){
 const expected=signature(claims);
 return Boolean(expected&&proof&&/^[a-f0-9]{64}$/.test(proof)&&
  timingSafeEqual(Buffer.from(expected,"hex"),Buffer.from(proof,"hex")));
}
