CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  company_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own profile select" ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()));
CREATE POLICY "Own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Own profile update" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, company_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    COALESCE(NEW.raw_user_meta_data->>'company_name', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.tenders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  platform text NOT NULL,
  source_id text NOT NULL,
  title text NOT NULL,
  customer text NOT NULL DEFAULT '',
  customer_key text NOT NULL DEFAULT '',
  price text NOT NULL DEFAULT '',
  region text NOT NULL DEFAULT '',
  published_at timestamptz,
  deadline_at timestamptz,
  url text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  niche text NOT NULL DEFAULT '',
  matched_keywords text[] NOT NULL DEFAULT '{}',
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, platform, source_id)
);
CREATE INDEX tenders_user_published_idx ON public.tenders (user_id, published_at DESC NULLS LAST, id);
CREATE INDEX tenders_user_customer_key_idx ON public.tenders (user_id, customer_key);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tenders TO authenticated;
GRANT ALL ON public.tenders TO service_role;
ALTER TABLE public.tenders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own tenders select" ON public.tenders FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Own tenders insert" ON public.tenders FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own tenders update" ON public.tenders FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own tenders delete" ON public.tenders FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  name_key text NOT NULL DEFAULT '',
  inn text NOT NULL DEFAULT '',
  contact_name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  manager text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'file',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name_key, inn)
);
CREATE INDEX clients_user_name_idx ON public.clients (user_id, name, id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clients TO authenticated;
GRANT ALL ON public.clients TO service_role;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own clients select" ON public.clients FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Own clients insert" ON public.clients FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own clients update" ON public.clients FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own clients delete" ON public.clients FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE VIEW public.tender_client_matches WITH (security_invoker = true) AS
SELECT
  t.id AS tender_id, c.id AS client_id, t.user_id,
  t.title, t.platform, t.customer, t.price, t.region, t.published_at, t.deadline_at, t.url, t.description,
  c.name AS client_name, c.inn AS client_inn, c.contact_name, c.phone, c.email, c.manager
FROM public.tenders t
JOIN public.clients c ON c.user_id = t.user_id AND c.name_key = t.customer_key
WHERE t.customer_key <> '';
GRANT SELECT ON public.tender_client_matches TO authenticated;
GRANT ALL ON public.tender_client_matches TO service_role;