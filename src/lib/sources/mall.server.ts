import type { FoundTender } from "../search-filter";
import { parseIsoMoscow } from "../search-filter";
import { fetchSource, pause } from "./http.server";
import type { SourceResult } from "./types";

type Announcement = {
  id?: number | string;
  slug?: string;
  title?: string;
  published_at?: string | null;
  expire_date?: string | null;
  auction_end_at?: string | null;
  object_price?: string | null;
  status?: { value?: string; label?: string } | null;
  company?: { name?: string } | null;
};

// Закупки оператора площадки публикуются от его имени — это не заказчик.
const OPERATOR = 'ООО "ЭТП"';
const CLOSED = new Set(["finished", "archived"]);

export async function searchMall(keywords: string[]): Promise<SourceResult> {
  const rows = new Map<string, FoundTender>();
  const errors: string[] = [];
  for (const term of keywords) {
    try {
      const params = new URLSearchParams({
        "filters[sale_type]": "bidding",
        "filters[deal_type]": "purchase",
        "filters[query]": term,
      });
      const response = await fetchSource(`https://backend.mall.etprf.ru/api/announcements?${params}`, {
        Accept: "application/json",
      });
      const payload = (await response.json()) as { data?: { list?: Announcement[]; has_next_page?: boolean } | null };
      const items = payload.data?.list ?? [];
      for (const item of items) {
        const id = String(item.id ?? "").trim();
        const title = (item.title ?? "").replace(/\s+/g, " ").trim();
        if (!id || !title || !item.slug) continue;
        const company = item.company?.name?.trim() ?? "";
        const price = Number(item.object_price);
        rows.set(id, {
          platform: "mall",
          sourceId: id,
          title: title.slice(0, 500),
          customer: company === OPERATOR ? "" : company,
          price: price > 0 ? `${price.toLocaleString("ru-RU")} ₽` : "",
          region: "",
          publishedAt: parseIsoMoscow(item.published_at),
          deadlineAt: parseIsoMoscow(item.expire_date ?? item.auction_end_at),
          url: `https://mall.etprf.ru/announcement/${item.slug}`,
          status: item.status?.label ?? "",
          description: title,
          searchTerm: term,
          ...(CLOSED.has(item.status?.value ?? "") ? { closed: true } : {}),
        });
      }
      if (payload.data?.has_next_page) errors.push(`«${term}»: показаны последние ${items.length} закупок, на площадке их больше`);
      await pause(150);
    } catch (error) {
      errors.push(`«${term}»: ${error instanceof Error ? error.message : "нет ответа"}`);
      break;
    }
  }
  return { rows: [...rows.values()], errors };
}
