CREATE FUNCTION public.import_clients(rows jsonb, source_name text)
RETURNS integer
LANGUAGE sql
SECURITY INVOKER
SET search_path = public
AS $$
  WITH saved AS (
    INSERT INTO public.clients (name, name_key, inn, contact_name, phone, email, manager, source)
    SELECT left(r.name, 300), r.name_key, coalesce(r.inn, ''), left(coalesce(r.contact_name, ''), 200), left(coalesce(r.phone, ''), 100),
           left(coalesce(r.email, ''), 200), left(coalesce(r.manager, ''), 200), left(source_name, 40)
    FROM jsonb_to_recordset(rows) AS r(name text, name_key text, inn text, contact_name text, phone text, email text, manager text)
    WHERE coalesce(r.name, '') <> '' AND coalesce(r.name_key, '') <> ''
    ON CONFLICT (user_id, name_key, inn) DO UPDATE SET
      name = EXCLUDED.name,
      source = EXCLUDED.source,
      contact_name = coalesce(nullif(EXCLUDED.contact_name, ''), clients.contact_name),
      phone = coalesce(nullif(EXCLUDED.phone, ''), clients.phone),
      email = coalesce(nullif(EXCLUDED.email, ''), clients.email),
      manager = coalesce(nullif(EXCLUDED.manager, ''), clients.manager)
    RETURNING 1
  )
  SELECT count(*)::integer FROM saved;
$$;
REVOKE EXECUTE ON FUNCTION public.import_clients(jsonb, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.import_clients(jsonb, text) TO authenticated, service_role;