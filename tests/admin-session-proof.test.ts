import {afterEach,describe,expect,it,vi} from "vitest";
import {createAdminSessionProof,verifyAdminSessionProof} from "@/lib/admin-session-proof";
const claims={sub:"user-1",session_id:"session-1"};
afterEach(()=>vi.unstubAllEnvs());
describe("prueba de sesión administrativa emitida por servidor",()=>{
 it("falla cerrado sin secreto válido o sin session_id",()=>{
  vi.stubEnv("ADMIN_SESSION_PROOF_SECRET","");
  expect(createAdminSessionProof(claims)).toBeNull();
  expect(verifyAdminSessionProof(claims,"a".repeat(64))).toBe(false);
  vi.stubEnv("ADMIN_SESSION_PROOF_SECRET","test-only-key-longer-than-thirty-two-bytes");
  expect(createAdminSessionProof({sub:"user-1"})).toBeNull();
 });
 it("valida exclusivamente la sesión y usuario firmados",()=>{
  vi.stubEnv("ADMIN_SESSION_PROOF_SECRET","test-only-key-longer-than-thirty-two-bytes");
  const proof=createAdminSessionProof(claims)!;
  expect(verifyAdminSessionProof(claims,proof)).toBe(true);
  expect(verifyAdminSessionProof({...claims,sub:"other"},proof)).toBe(false);
  expect(verifyAdminSessionProof({...claims,session_id:"other"},proof)).toBe(false);
  expect(verifyAdminSessionProof(claims,undefined)).toBe(false);
  expect(verifyAdminSessionProof(claims,"not-a-signature")).toBe(false);
  vi.stubEnv("ADMIN_SESSION_PROOF_SECRET","different-test-key-longer-than-thirty-two");
  expect(verifyAdminSessionProof(claims,proof)).toBe(false);
 });
});
