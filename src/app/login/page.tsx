"use client";
import {type FormEvent,useState,useSyncExternalStore} from "react";
import Link from "next/link";
import {Eye,EyeOff,LockKeyhole} from "lucide-react";
import {useRouter} from "next/navigation";
import {TurnstileChallenge} from "@/components/turnstile-challenge";
import {browserDb} from "@/lib/browser";

export default function Login(){
 const[email,setEmail]=useState("");
 const[password,setPassword]=useState("");
 const[error,setError]=useState("");
 const[busy,setBusy]=useState(false);
 const[mfaRequired,setMfaRequired]=useState(false);
 const[code,setCode]=useState("");
 const[showPassword,setShowPassword]=useState(false);
 const[turnstileToken,setTurnstileToken]=useState("");
 const[challengeVersion,setChallengeVersion]=useState(0);
 const siteKey=process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()??"";
 // useSyncExternalStore keeps SSR and hydration consistent while reading the URL.
 // Opt-in test URL: /login?servidor=1. Normal login remains untouched.
 const serverCanary=useSyncExternalStore(
  ()=>()=>{},
  ()=>new URLSearchParams(window.location.search).get("servidor")==="1",
  ()=>false
 );
 const useServerLogin=process.env.NEXT_PUBLIC_ADMIN_SERVER_LOGIN_ENABLED==="true"||serverCanary;
 const router=useRouter();

 async function submit(e:FormEvent){
  e.preventDefault();if(busy)return;
  setBusy(true);setError("");
  try{
   if(mfaRequired){
    const response=await fetch("/api/auth/admin-mfa",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify({code})});
    if(!response.ok)throw new Error(response.status===429?"Demasiados intentos. Probá más tarde.":"No pudimos verificar el código. Revisalo o volvé a iniciar sesión.");
    setCode("");
   }else if(useServerLogin){
    const response=await fetch("/api/auth/admin-login",{
     method:"POST",headers:{"Content-Type":"application/json"},
     credentials:"same-origin",cache:"no-store",
     body:JSON.stringify({email:email.trim(),password,turnstile_token:turnstileToken||undefined})
    });
    const result=await response.json().catch(()=>({error:"No se pudo verificar el acceso."}));
    if(!response.ok)throw new Error(
     response.status===401?"No se pudo ingresar. Revisá el email, la contraseña y los permisos.":
     response.status===429?"Demasiados intentos de acceso. Probá más tarde.":
     result.error||"No se pudo verificar el acceso administrativo."
    );
    if(result.mfaRequired===true){setPassword("");setMfaRequired(true);return;}
   }else{
    // Compatibilidad temporal para mantener acceso a los admins actuales.
    const client=browserDb();
    const {error:signInError}=await client.auth.signInWithPassword({
     email:email.trim(),password
    });
    if(signInError)throw new Error("No se pudo ingresar. Revisá el email y la contraseña.");
   }
   // El endpoint protegido verifica sesión y pertenencia a admin_users en ambos modos.
   const verify=await fetch("/api/admin/session",{cache:"no-store",credentials:"same-origin"});
   if(!verify.ok){
    if(useServerLogin){
     await fetch("/api/auth/admin-logout",{method:"POST",credentials:"same-origin",cache:"no-store"}).catch(()=>{});
    }else await browserDb().auth.signOut({scope:"local"});
    throw new Error("No se pudo confirmar la sesión o los permisos de administrador.");
   }
   router.replace("/admin");
   router.refresh();
  }catch(err){
   setError(err instanceof Error?err.message:"Error de acceso");
  }finally{setBusy(false);if(siteKey&&useServerLogin){setTurnstileToken("");setChallengeVersion(v=>v+1);}}
 }
 return <main className="auth-shell"><form className="panel auth-panel" onSubmit={submit}>
  <div className="admin-login-heading"><LockKeyhole size={24} aria-hidden="true"/><span>VIAGELATO · PANEL</span></div>
  <h1>Acceso administrador</h1>
  <p>Gestioná los productos, pedidos y mensajes de WhatsApp desde tu celular.</p>
  {mfaRequired?<><label>Código de autenticación<input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,6))} pattern="[0-9]{6}" required/></label><p>Ingresá los seis dígitos de tu aplicación autenticadora.</p><button type="button" className="btn" disabled={busy} onClick={async()=>{setBusy(true);try{const response=await fetch("/api/auth/admin-logout",{method:"POST",credentials:"same-origin",cache:"no-store"});if(!response.ok)throw new Error("logout failed");}catch{setError("No se pudo cerrar la sesión pendiente.");return;}finally{setBusy(false);}setMfaRequired(false);setCode("");setError("");}}>Volver al inicio de sesión</button></>:<><label>Email<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required/></label>
  <label>Contraseña<div className="admin-password-input"><input type={showPassword?"text":"password"} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/><button className="admin-password-toggle" type="button" aria-label={showPassword?"Ocultar contraseña":"Mostrar contraseña"} aria-pressed={showPassword} onClick={()=>setShowPassword(value=>!value)}>{showPassword?<EyeOff size={20} aria-hidden="true"/>:<Eye size={20} aria-hidden="true"/>}</button></div></label>
  <p className="auth-help"><Link href="/recuperar-acceso">¿Olvidaste tu contraseña? Recuperar acceso</Link></p></>}
  {error&&<p className="error" role="alert">{error}</p>}
  {siteKey&&useServerLogin&&!mfaRequired?<TurnstileChallenge key={challengeVersion} siteKey={siteKey} action="admin_login" onTokenChange={setTurnstileToken}/>:null}
  <button disabled={busy||(mfaRequired?code.length!==6:Boolean(useServerLogin&&siteKey&&!turnstileToken))} className="btn primary full">{busy?"Verificando acceso…":mfaRequired?"Verificar código":"Ingresar"}</button>
  <Link href="/">← Volver a la tienda</Link>
 </form></main>;
}
