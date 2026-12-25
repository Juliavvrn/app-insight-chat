import type { FoundTender } from "../search-filter";
import { parseRuDate } from "../search-filter";
import { fetchSource, pause, stripTags } from "./http.server";
import type { SourceResult } from "./types";

type Trade = {
  trade_id?: number | string;
  description?: string;
  url?: string;
  date_actual?: string;
  date_published?: string;
  org_name_short?: string;
  price?: string;
  region?: string;
};

const PAGES = 2;

export async function searchB2b(keywords: string[]): Promise<SourceResult> {
  const rows = new Map<string, FoundTender>();
  const errors: string[] = [];
  for (const term of keywords) {
    try {
      for (let page = 1; page <= PAGES; page++) {
        const params = new URLSearchParams({
          query: term, fz_type: "all", include_firm_tree: "false", company_type: "2",
          mod_derivatives: "false", mod_phrase: "false", page: String(page), page_size: "20",
          sort: "date_desc", macro_trade_type: "buy", tab: "actual", is_seo: "0",
        });
        const referer = `https://www.b2b-center.ru/app/next/market-search?${new URLSearchParams({ q: term, show: "actual" })}`;
        const response = await fetchSource(`https://www.b2b-center.ru/site/api/v1/market-search/?${params}`, {
          Accept: "application/json",
          Referer: referer,
        });
        const payload = (await response.json()) as { trades?: Trade[]; page_count?: number };
        const trades = payload.trades ?? [];
        for (const item of trades) {
          const id = String(item.trade_id ?? "").trim();
          const title = stripTags(item.description ?? "");
          if (!id || !title) continue;
          const path = (item.url ?? "").split("#")[0] ?? "";
          rows.set(id, {
            platform: "b2b",
            sourceId: id,
            title: title.slice(0, 500),
            customer: stripTags(item.org_name_short ?? ""),
            price: stripTags(item.price ?? ""),
            region: stripTags(item.region ?? ""),
            publishedAt: parseRuDate(item.date_published),
            deadlineAt: parseRuDate(item.date_actual),
            url: new URL(path, "https://www.b2b-center.ru").href,
            status: "Приём заявок",
            description: title,
            searchTerm: term,
          });
        }
        if (trades.length < 20 || page >= (payload.page_count ?? 1)) break;
        if (page === PAGES) errors.push(`«${term}»: показаны первые ${PAGES * 20} закупок, на площадке их больше`);
        await pause(150);
      }
    } catch (error) {
      errors.push(`«${term}»: ${error instanceof Error ? error.message : "нет ответа"}`);
      break;
    }
  }
  return { rows: [...rows.values()], errors };
}
