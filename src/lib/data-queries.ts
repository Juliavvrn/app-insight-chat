import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

export const PAGE_SIZE = 50;

export type TenderFilter = { q: string; platform: string; status: string; favorite: boolean; page: number };
type TenderListFilter = Omit<TenderFilter, "page">;

// Символы, которые ломают текстовый фильтр, убираем из поискового запроса.
const safeText = (text: string) => text.replace(/[,()%*"\\]/g, " ").trim();

function tendersBase(filter: TenderListFilter) {
  let query = supabase
    .from("tenders")
    .select("*", { count: "exact" })
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("id");
  if (filter.platform) query = query.eq("platform", filter.platform);
  if (filter.status) query = query.eq("work_status", filter.status);
  if (filter.favorite) query = query.eq("is_favorite", true);
  const text = safeText(filter.q);
  if (text) query = query.or(`title.ilike.%${text}%,customer.ilike.%${text}%,customer_inn.ilike.%${text}%`);
  return query;
}

export const tendersQuery = (filter: TenderFilter) =>
  queryOptions({
    queryKey: ["tenders", filter],
    queryFn: async () => {
      const from = (filter.page - 1) * PAGE_SIZE;
      const { data, error, count } = await tendersBase(filter).range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      return { rows: data, total: count ?? 0 };
    },
  });

// Все подходящие тендеры для выгрузки: читаем страницами, пока не закончатся.
export async function fetchAllTenders(filter: TenderListFilter) {
  const all = [];
  for (let from = 0; ; ) {
    const { data, error } = await tendersBase(filter).range(from, from + 999);
    if (error) throw error;
    all.push(...data);
    if (data.length === 0) break;
    from += data.length;
  }
  return all;
}

export const clientsQuery = (filter: { q: string; page: number }) =>
  queryOptions({
    queryKey: ["clients", filter],
    queryFn: async () => {
      const from = (filter.page - 1) * PAGE_SIZE;
      let query = supabase.from("clients").select("*", { count: "exact" }).order("name").order("id");
      const text = safeText(filter.q);
      if (text) query = query.or(`name.ilike.%${text}%,inn.ilike.%${text}%`);
      const { data, error, count } = await query.range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      return { rows: data, total: count ?? 0 };
    },
  });

export const matchesQuery = (page: number) =>
  queryOptions({
    queryKey: ["matches", page],
    queryFn: async () => {
      const from = (page - 1) * PAGE_SIZE;
      const { data, error, count } = await supabase
        .from("tender_client_matches")
        .select("*", { count: "exact" })
        .order("published_at", { ascending: false, nullsFirst: false })
        .order("tender_id")
        .order("client_id")
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      return { rows: data, total: count ?? 0 };
    },
  });

// Один тендер для карточки. Чужой или удалённый тендер правила доступа не вернут — показываем «не найдено».
export const tenderQuery = (id: string) =>
  queryOptions({
    queryKey: ["tenders", "one", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("tenders").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data;
    },
  });

export const tenderMatchesQuery = (tenderId: string) =>
  queryOptions({
    queryKey: ["matches", "tender", tenderId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tender_client_matches")
        .select("*")
        .eq("tender_id", tenderId)
        .order("match_kind")
        .order("client_id")
        .limit(20);
      if (error) throw error;
      return data;
    },
  });

export const crmConnectionsQuery = queryOptions({
  queryKey: ["crm"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("crm_connections")
      .select("id, provider, account_label, last_sync_at, last_sync_count, last_error")
      .order("provider");
    if (error) throw error;
    return data;
  },
});

// Сколько компаний в списке клиентов пришло из каждой системы (по подключению или из файла).
export const clientSourceCountsQuery = queryOptions({
  queryKey: ["clients", "sources"],
  queryFn: async () => {
    const sources = ["bitrix24", "amocrm", "onec"] as const;
    const counts = await Promise.all(
      sources.map(async (source) => {
        const { count, error } = await supabase.from("clients").select("id", { count: "exact", head: true }).eq("source", source);
        if (error) throw error;
        return [source, count ?? 0] as const;
      }),
    );
    return Object.fromEntries(counts) as Record<(typeof sources)[number], number>;
  },
});

export const MAX_SAVED_SEARCHES = 20;

export const savedSearchesQuery = queryOptions({
  queryKey: ["saved-searches"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("saved_searches")
      .select("id, name, platforms, keywords, exclude_words, niche, active_only")
      .order("name")
      .limit(MAX_SAVED_SEARCHES);
    if (error) throw error;
    return data;
  },
});

export const profileQuery = queryOptions({
  queryKey: ["profile"],
  queryFn: async () => {
    const { data: session } = await supabase.auth.getSession();
    const user = session.session?.user;
    if (!user) throw new Error("Нет активной сессии");
    const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (error) throw error;
    return { userId: user.id, email: user.email ?? "", profile: data };
  },
});
