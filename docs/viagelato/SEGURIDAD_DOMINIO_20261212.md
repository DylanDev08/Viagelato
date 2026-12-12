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

## Segunda tanda: MFA TOTP y CAPTCHA
- ADMIN_REQUIRE_MFA=true implica sesión estricta; AAL2 es obligatorio en proxy y assertAdmin. El login devuelve un estado pendiente y el segundo endpoint solo acepta sesión firmada, rol vigente y código TOTP de seis dígitos. Límite 6/15 minutos por usuario. No se habilita enrolamiento abierto en el login: primero inscribir y verificar factores mediante un procedimiento controlado, probar recuperación y disponer de un administrador de contingencia. Actualmente usa el primer factor TOTP verificado; validar esta restricción con los operadores. No activar en producción sin enrolamiento y pruebas de navegador.
- ADMIN_REQUIRE_TURNSTILE=true hace obligatorio CAPTCHA para login server; no activar hasta configurar las dos claves y la allowlist del widget en Cloudflare. No sustituye MFA ni el CAPTCHA de Auth.
- auditoria_rls_solo_lectura.sql permite recoger metadatos del proyecto correcto sin aplicar migraciones ni exportar clientes. Revisar resultados y Security Advisor antes de cambiar políticas.
- La prueba de cierre de sesión ahora exige borrar la cookie de prueba adicional además de los fragmentos de Auth.

## Tercera tanda: cierre y expiración de sesión
- El cierre debe borrar cada fragmento de cookie por su nombre exacto; no permitir que las opciones del SDK sobrescriban dicho nombre. Los tests exigen los tres nombres y Max-Age=0 en la prueba firmada.
- Prueba v2: HMAC de usuario, session_id, AAL y fecha de emisión. Duración absoluta de 8 horas, o 10 minutos para MFA pendiente. Un refresh ordinario del JWT no extiende la prueba; al completar MFA se emite la prueba AAL2 nueva. Una prueba de AAL1 no autoriza AAL2. Los formatos anteriores dejan de ser válidos cuando se active modo estricto.
- Revocación inmediata de una sesión robada todavía requiere comprobar auth.sessions en un mecanismo privado o un registro propio de revocación. getUser y rol vigente son necesarios pero no garantizan revocación inmediata de todos los JWT. Validar el proyecto real y tiempos de expiración antes de cambios SQL. Nunca exponer auth.sessions por Data API.
- El pipeline ejecuta ambos audits tras instalar dependencias aun cuando fallen los tests; npm audit --omit=dev sigue bloqueando el merge. El npm ci anterior informó 8 alertas (7 moderadas y 1 crítica), sin detalle de su alcance; no asumir que afectan producción ni aplicar npm audit fix --force sin revisar el árbol.

## Cuarta tanda: dependencias
- CI del commit d6b7242: 395/395 tests, 84 suites, lint, TypeScript, PostgreSQL descartable, build y npm audit --omit=dev aprobados; 0 alertas de producción según npm audit. Auditoría completa: 8 alertas de desarrollo.
- cross-spawn 7.0.6 -> 7.1.1: mismo rango mayor y mismas dependencias declaradas, integridad tomada del registro npm. Validar con npm ci, npm audit y CI. No modificar dependencias de runtime.
- minimatch 10.2.6 requiere actualización coordinada de typescript-eslint (el padre exige ^10.2.2). Usar npm update typescript-eslint --package-lock-only --ignore-scripts y npm ci, verificar que el árbol usa minimatch >=11.0.8 y no cambiar eslint-config-next ni Next.js sin revisión. No forzar minimatch 11 bajo un rango incompatible.

- Candidato de actualización coordinada: typescript-eslint y sus paquetes internos 8.72.1 -> 8.75.0; minimatch interno 10.2.6 -> 11.0.12 y nueva dependencia @isaacs/nonrecursive-glob-match 1.1.0. Metadata e integridades obtenidas de npm; no se modifica package.json ni dependencias productivas. El lockfile se editó con metadata, no con npm, porque el entorno local no alcanza el registro. npm ci, auditoría y build en CI son obligatorios antes de merge; regenerar con npm si hay divergencia.
