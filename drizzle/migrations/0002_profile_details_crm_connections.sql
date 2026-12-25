ALTER TABLE public.profiles
  ADD COLUMN account_type text NOT NULL DEFAULT 'company' CHECK (account_type IN ('company', 'entrepreneur', 'individual')),
  ADD COLUMN inn text NOT NULL DEFAULT '',
  ADD COLUMN kpp text NOT NULL DEFAULT '',
  ADD COLUMN ogrn text NOT NULL DEFAULT '',
  ADD COLUMN legal_address text NOT NULL DEFAULT '',
  ADD COLUMN phone text NOT NULL DEFAULT '',
  ADD COLUMN job_title text NOT NULL DEFAULT '';

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, company_name, account_type)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    COALESCE(NEW.raw_user_meta_data->>'company_name', ''),
    CASE WHEN NEW.raw_user_meta_data->>'account_type' IN ('company', 'entrepreneur', 'individual')
         THEN NEW.raw_user_meta_data->>'account_type' ELSE 'company' END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;

CREATE TABLE public.crm_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('bitrix24', 'amocrm', 'onec')),
  account_label text NOT NULL DEFAULT '',
  last_sync_at timestamptz,
  last_sync_count integer NOT NULL DEFAULT 0,
  last_error text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, provider)
);
GRANT SELECT, DELETE ON public.crm_connections TO authenticated;
GRANT ALL ON public.crm_connections TO service_role;
ALTER TABLE public.crm_connections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own crm connections select" ON public.crm_connections FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Own crm connections delete" ON public.crm_connections FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.crm_credentials (
  connection_id uuid PRIMARY KEY REFERENCES public.crm_connections(id) ON DELETE CASCADE,
  base_url text NOT NULL,
  login text NOT NULL DEFAULT '',
  secret_encrypted text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.crm_credentials TO service_role;
ALTER TABLE public.crm_credentials ENABLE ROW LEVEL SECURITY;