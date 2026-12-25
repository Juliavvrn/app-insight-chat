import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export const PAGE_SIZE = 50;

export type TenderFilter = { q: string; platform: string; page: number };

// Символы, которые ломают текстовый фильтр, убираем из поискового запроса.
const safeText = (text: string) => text.replace(/[,()%*"\\]/g, " ").trim();

function tendersBase(filter: Pick<TenderFilter, "q" | "platform">) {
  let query = supabase
    .from("tenders")
    .select("*", { count: "exact" })
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("id");
  if (filter.platform) query = query.eq("platform", filter.platform);
  const text = safeText(filter.q);
  if (text) query = query.or(`title.ilike.%${text}%,customer.ilike.%${text}%`);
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
export async function fetchAllTenders(filter: Pick<TenderFilter, "q" | "platform">) {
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
