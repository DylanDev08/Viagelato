import {afterEach,describe,expect,it,vi} from "vitest";
import {createAdminSessionProof,verifyAdminSessionProof} from "@/lib/admin-session-proof";
const claims={sub:"user-1",session_id:"session-1"};
afterEach(()=>{vi.unstubAllEnvs();vi.useRealTimers();});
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

describe("vencimiento y nivel de seguridad firmados",()=>{
 it("vence a las ocho horas y no permite alterar la fecha",()=>{
  vi.stubEnv("ADMIN_SESSION_PROOF_SECRET","test-only-key-longer-than-thirty-two-bytes");
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-12T12:00:00Z"));
  const proof=createAdminSessionProof(claims)!;
  vi.setSystemTime(new Date("2026-12-12T19:59:59Z"));
  expect(verifyAdminSessionProof(claims,proof)).toBe(true);
  vi.setSystemTime(new Date("2026-12-12T20:00:00Z"));
  expect(verifyAdminSessionProof(claims,proof)).toBe(false);
  expect(verifyAdminSessionProof(claims,Math.floor(Date.now()/1000)+"."+proof.split(".")[1])).toBe(false);
 });
 it("MFA pendiente vence en diez minutos y no puede convertirse en AAL2",()=>{
  vi.stubEnv("ADMIN_REQUIRE_MFA","true");
  vi.stubEnv("ADMIN_SESSION_PROOF_SECRET","test-only-key-longer-than-thirty-two-bytes");
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-12T12:00:00Z"));
  const pending={...claims,aal:"aal1"};
  const proof=createAdminSessionProof(pending)!;
  expect(verifyAdminSessionProof(pending,proof)).toBe(true);
  expect(verifyAdminSessionProof({...pending,aal:"aal2"},proof)).toBe(false);
  vi.setSystemTime(new Date("2026-12-12T12:10:00Z"));
  expect(verifyAdminSessionProof(pending,proof)).toBe(false);
 });
});
