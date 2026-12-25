CREATE TABLE public.saved_searches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  platforms text[] NOT NULL DEFAULT '{}',
  keywords text[] NOT NULL DEFAULT '{}',
  exclude_words text[] NOT NULL DEFAULT '{}',
  niche text NOT NULL DEFAULT '',
  active_only boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_searches TO authenticated;
GRANT ALL ON public.saved_searches TO service_role;
ALTER TABLE public.saved_searches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Свои сохранённые поиски: чтение" ON public.saved_searches FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Свои сохранённые поиски: создание" ON public.saved_searches FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Свои сохранённые поиски: изменение" ON public.saved_searches FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Свои сохранённые поиски: удаление" ON public.saved_searches FOR DELETE TO authenticated USING (auth.uid() = user_id);

ALTER TABLE public.tenders ADD COLUMN summary text NOT NULL DEFAULT '';
ALTER TABLE public.tenders ADD COLUMN summary_at timestamptz;

CREATE OR REPLACE VIEW public.tender_client_matches WITH (security_invoker = true) AS
 SELECT t.id AS tender_id,
    c.id AS client_id,
    t.user_id,
    t.title,
    t.platform,
    t.customer,
    t.price,
    t.region,
    t.published_at,
    t.deadline_at,
    t.url,
    t.description,
    c.name AS client_name,
    c.inn AS client_inn,
    c.contact_name,
    c.phone,
    c.email,
    c.manager,
        CASE
            WHEN t.customer_inn <> ''::text AND c.inn = t.customer_inn THEN 'inn'::text
            ELSE 'name'::text
        END AS match_kind,
    t.customer_inn,
    t.contact_name AS tender_contact_name,
    t.contact_phone AS tender_contact_phone,
    t.contact_email AS tender_contact_email,
    t.work_status,
    t.is_favorite,
    t.summary
   FROM public.tenders t
     JOIN public.clients c ON c.user_id = t.user_id AND (t.customer_inn <> ''::text AND c.inn = t.customer_inn OR t.customer_key <> ''::text AND c.name_key = t.customer_key AND (t.customer_inn = ''::text OR c.inn = ''::text));