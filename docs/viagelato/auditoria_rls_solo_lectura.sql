-- Ejecutar SOLO en el SQL Editor del proyecto Viagelato mxopaakzlmjbnrwolpgh.
-- Solo metadata, no secretos ni datos de clientes. No aplica cambios.
begin read only;
select n.nspname as schema,c.relname as tabla,c.relrowsecurity as rls,c.relforcerowsecurity as force_rls
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','storage') and c.relkind in ('r','p') order by 1,2;
select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_policies
where schemaname in ('public','storage') order by 1,2,3;
select table_schema,table_name,grantee,privilege_type
from information_schema.table_privileges
where table_schema in ('public','storage') and grantee in ('anon','authenticated','PUBLIC')
order by 1,2,3,4;
-- Effective grants include inherited roles and PUBLIC (not only direct ACLs).
select n.nspname,c.relname,r.rolname,
 has_table_privilege(r.oid,c.oid,'SELECT') as can_select,
 has_table_privilege(r.oid,c.oid,'INSERT') as can_insert,
 has_table_privilege(r.oid,c.oid,'UPDATE') as can_update,
 has_table_privilege(r.oid,c.oid,'DELETE') as can_delete
from pg_class c join pg_namespace n on n.oid=c.relnamespace
cross join pg_roles r
where n.nspname in ('public','storage') and c.relkind in ('r','p','v','m')
 and r.rolname in ('anon','authenticated') order by 1,2,3;
select p.proname,pg_get_function_identity_arguments(p.oid) as args,p.prosecdef as security_definer,
has_function_privilege('anon',p.oid,'EXECUTE') as anon_execute,
has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_execute,
p.proconfig as settings
from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by 1,2;
select c.relname,c.reloptions from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind in ('v','m') order by 1;
select id,public from storage.buckets order by id;
rollback;
