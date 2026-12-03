-- Clean up legacy CampusX 1.0 triggers, RPCs, and direct profile UPDATE RLS policy
-- that reference dropped tables or bypass the CampusX 2.0 service-role API.

DROP TRIGGER IF EXISTS campusx_on_auth_user_update ON auth.users;

DROP FUNCTION IF EXISTS public.place_trade(uuid, text, numeric, numeric);
DROP FUNCTION IF EXISTS public.resolve_market(uuid, text, text);
DROP FUNCTION IF EXISTS public.is_admin(uuid);
DROP FUNCTION IF EXISTS public.admin_set_user_status(uuid, text);
DROP FUNCTION IF EXISTS public.admin_delete_user(uuid);
DROP FUNCTION IF EXISTS public.record_login();

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
