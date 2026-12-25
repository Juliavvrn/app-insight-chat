import type { FoundTender } from "../search-filter";
import { parseIsoMoscow } from "../search-filter";
import { fetchSource, pause } from "./http.server";
import type { SourceResult } from "./types";

type Procedure = {
  id?: number | string;
  name?: string;
  date?: string;
  status?: string;
  startPrice?: number;
  parameter?: string;
};

export async function searchOnlinecontract(keywords: string[]): Promise<SourceResult> {
  const rows = new Map<string, FoundTender>();
  const errors: string[] = [];
  for (const term of keywords) {
    try {
      const params = new URLSearchParams({ "filters[search]": term, limit: "20", offset: "0", sort: "-id" });
      const response = await fetchSource(`https://api.onlc.ru/purchases/v1/public/procedures?${params}`, {
        Accept: "application/json",
      });
      const payload = (await response.json()) as { data?: Procedure[] };
      const items = Array.isArray(payload.data) ? payload.data : [];
      for (const item of items) {
        const id = String(item.id ?? "").trim();
        const title = (item.name ?? "").replace(/\s+/g, " ").trim();
        if (!id || !title) continue;
        rows.set(id, {
          platform: "onlinecontract",
          sourceId: id,
          title: title.slice(0, 500),
          customer: "",
          price: item.startPrice ? `${item.startPrice.toLocaleString("ru-RU")} ₽` : "",
          region: "",
          publishedAt: null,
          deadlineAt: parseIsoMoscow(item.date),
          url: `https://onlinecontract.ru/otp/Zakupki/${id}`,
          status: item.status ?? "",
          description: title,
          searchTerm: term,
        });
      }
      if (items.length === 20) errors.push(`«${term}»: показаны первые 20 закупок, на площадке их больше`);
      await pause(150);
    } catch (error) {
      errors.push(`«${term}»: ${error instanceof Error ? error.message : "нет ответа"}`);
      break;
    }
  }
  return { rows: [...rows.values()], errors };
}
