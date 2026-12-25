ALTER TABLE public.tenders
  ADD COLUMN customer_inn text NOT NULL DEFAULT '',
  ADD COLUMN customer_full_name text NOT NULL DEFAULT '',
  ADD COLUMN customer_address text NOT NULL DEFAULT '',
  ADD COLUMN contact_name text NOT NULL DEFAULT '',
  ADD COLUMN contact_phone text NOT NULL DEFAULT '',
  ADD COLUMN contact_email text NOT NULL DEFAULT '',
  ADD COLUMN work_status text NOT NULL DEFAULT 'new',
  ADD COLUMN is_favorite boolean NOT NULL DEFAULT false,
  ADD COLUMN note text NOT NULL DEFAULT '',
  ADD COLUMN details_loaded_at timestamptz;

ALTER TABLE public.tenders
  ADD CONSTRAINT tenders_work_status_check CHECK (work_status IN ('new', 'review', 'participate', 'rejected'));

CREATE INDEX tenders_user_customer_inn_idx ON public.tenders (user_id, customer_inn);
CREATE INDEX clients_user_inn_idx ON public.clients (user_id, inn);
CREATE INDEX clients_user_name_key_idx ON public.clients (user_id, name_key);

CREATE OR REPLACE VIEW public.tender_client_matches WITH (security_invoker = true) AS
SELECT
  t.id AS tender_id, c.id AS client_id, t.user_id,
  t.title, t.platform, t.customer, t.price, t.region, t.published_at, t.deadline_at, t.url, t.description,
  c.name AS client_name, c.inn AS client_inn, c.contact_name, c.phone, c.email, c.manager,
  CASE WHEN t.customer_inn <> '' AND c.inn = t.customer_inn THEN 'inn' ELSE 'name' END AS match_kind,
  t.customer_inn,
  t.contact_name AS tender_contact_name,
  t.contact_phone AS tender_contact_phone,
  t.contact_email AS tender_contact_email,
  t.work_status,
  t.is_favorite
FROM public.tenders t
JOIN public.clients c ON c.user_id = t.user_id AND (
  (t.customer_inn <> '' AND c.inn = t.customer_inn)
  OR (t.customer_key <> '' AND c.name_key = t.customer_key AND (t.customer_inn = '' OR c.inn = ''))
);
GRANT SELECT ON public.tender_client_matches TO authenticated;
GRANT ALL ON public.tender_client_matches TO service_role;