import {createHmac,timingSafeEqual} from "node:crypto";
import {requireAdminMfa} from "./admin-session-cookies";

// Signed issuance time; never renewed by a normal JWT refresh.
// A pending MFA login gets only ten minutes, a completed login eight hours.
export const ADMIN_SESSION_MAX_AGE=8*60*60;
export const ADMIN_MFA_PENDING_MAX_AGE=10*60;
export function adminProofMaxAge(claims:unknown){
 return requireAdminMfa()&&(!claims||typeof claims!=="object"||!("aal" in claims)||claims.aal!=="aal2")
  ?ADMIN_MFA_PENDING_MAX_AGE:ADMIN_SESSION_MAX_AGE;
}
function signature(claims:unknown,issuedAt:number):string|null{
 const secret=process.env.ADMIN_SESSION_PROOF_SECRET;
 if(!secret||Buffer.byteLength(secret,"utf8")<32||!claims||typeof claims!=="object")return null;
 const c=claims as Record<string,unknown>;
 if(typeof c.sub!=="string"||!c.sub||c.sub.length>128||
    typeof c.session_id!=="string"||!c.session_id||c.session_id.length>128)return null;
 const aal=c.aal==="aal2"?"aal2":c.aal==="aal1"?"aal1":"unknown";
 return createHmac("sha256",secret)
  .update(JSON.stringify(["viagelato-admin-session-v2",c.sub,c.session_id,aal,issuedAt])).digest("hex");
}
export function createAdminSessionProof(claims:unknown){
 const issuedAt=Math.floor(Date.now()/1000);
 const signed=signature(claims,issuedAt);
 return signed?issuedAt+"."+signed:null;
}
export function verifyAdminSessionProof(claims:unknown,proof:string|undefined){
 if(!proof||!/^\d{10}\.[a-f0-9]{64}$/.test(proof))return false;
 const [timestamp,mac]=proof.split(".");
 const issuedAt=Number(timestamp);
 const age=Math.floor(Date.now()/1000)-issuedAt;
 if(age<0||age>=adminProofMaxAge(claims))return false;
 const expected=signature(claims,issuedAt);
 return Boolean(expected&&timingSafeEqual(Buffer.from(expected,"hex"),Buffer.from(mac,"hex")));
}
