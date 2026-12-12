# Tanda de seguridad del dominio viagelato.online

Cambios de aplicación preparados en una rama, sin migraciones remotas ni merge. La última auditoría de base documentada no sustituye verificación actual.

## Activación gradual
1. Establecer NEXT_PUBLIC_SITE_URL=https://viagelato.online en Vercel; validar también callback de recuperación y URL de sitio en Supabase Auth. No copiar secretos entre proyectos.
2. Probar en staging el login por servidor (bandera ADMIN_SERVER_LOGIN_CANARY_ENABLED y /login?servidor=1). Activar NEXT_PUBLIC_ADMIN_SERVER_LOGIN_ENABLED=true solo después de comprobar acceso, cierre de sesión y recuperación.
3. Generar un secreto aleatorio de al menos 32 bytes para ADMIN_SESSION_PROOF_SECRET y guardarlo únicamente en el entorno servidor; no incluirlo en Git. En staging habilitar ADMIN_REQUIRE_SERVER_SESSION=true junto con el login por servidor. La activación invalida sesiones anteriores sin prueba firmada: volver a iniciar sesión. Probar rechazo de sesión legacy, prueba alterada, usuario sin rol y expiración. Conservar acceso administrativo de emergencia; rollback deshabilitando la bandera estricta y redesplegando.
4. La prueba HMAC vinculada a sub y session_id no sustituye validación de Auth ni rol admin_users. La limitación de intentos por IP (5/15 min) y cuenta (12/15 min) se aplica al endpoint de login propio; configurar CAPTCHA y rate limits de Supabase Auth también, porque su endpoint público sigue existiendo. El límite de cuenta puede producir bloqueos temporales dirigidos: revisar métricas.
5. Turnstile requiere claves reales en Vercel y autorizar viagelato.online en Cloudflare; no activar con configuración parcial. Revisar MFA TOTP (AAL2 obligatorio en servidor, recuperación y pruebas), signup público deshabilitado si no se necesita y protección de contraseñas filtradas según plan.
6. No cambiar RLS sin inspeccionar el proyecto mxopaakzlmjbnrwolpgh. Revisar tablas, políticas, grants, RPC, vista catalog_public security_invoker, Storage y Security Advisor. Usar pruebas existentes en PostgreSQL descartable; no ejecutar schema.sql sobre producción.
7. Verificar HTTP redirige a HTTPS, HSTS, no-store, 404 (el streaming puede devolver 200 con noindex), orígenes y CSP. La CSP base restringe framing, base, objetos y formularios; una CSP completa con nonce necesita validar hidratación Next y Turnstile. No activar HSTS includeSubDomains/preload hasta confirmar TODOS los subdominios, incluidos correo y FTP.
8. Render todavía sirve una versión antigua; no desactivarlo sin revisar /api/cron y dependencias. Restringir origen legado y acceso web tras confirmar su retiro. Mantener indexación desactivada hasta QA comercial.

## Gates
npm ci; npm test; npm run lint; npm run typecheck; npm run test:db; npm audit --omit=dev --audit-level=moderate; npm run build. Pruebas de navegador autenticadas con cuentas de staging, nunca credenciales de producción en CI. Sin merge hasta que los gates estén verdes y se valide recuperación.
