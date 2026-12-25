import type { FoundTender } from "../search-filter";
import { parseRuDate } from "../search-filter";
import { fetchSource, pause } from "./http.server";
import type { SourceResult } from "./types";

type Procedure = {
  id?: number | string;
  purchaseNumber?: string;
  purchaseObjectInfo?: string;
  status?: string;
  customerShortName?: string;
  customerFullName?: string;
  responsibleFIO?: string;
  placerShortName?: string;
  maxSum?: string;
  currencyCode?: string;
  finishedPurchase?: string;
  publicationDateTime?: string | null;
  requestEndGiveDateTime?: string | null;
  typeName?: string;
  externalUrl?: string;
};

const PAGE_SIZE = 40;
const unquote = (text: string) => text.trim().replace(/^"([\s\S]*)"$/, "$1").trim();

// Закупка РАД → строка таблицы. Приём заявок закрыт, если площадка пометила закупку завершённой
// или не указала срок подачи при статусе, отличном от приёма заявок.
export function radTender(item: Procedure, searchTerm: string): FoundTender | null {
  const id = String(item.id ?? "").trim();
  const title = (item.purchaseObjectInfo ?? "").replace(/\s+/g, " ").trim();
  if (!id || !title) return null;
  const status = item.status ?? "";
  const accepting = status === "accept" || /^Ид[её]т при[её]м/i.test(status);
  const deadlineAt = parseRuDate(item.requestEndGiveDateTime);
  const external = item.externalUrl && item.externalUrl.startsWith("http") ? item.externalUrl : "";
  const rouble = !item.currencyCode || item.currencyCode === "RUB";
  return {
    platform: "rad",
    sourceId: id,
    title: title.slice(0, 500),
    customer: unquote(item.customerShortName ?? "") || unquote(item.placerShortName ?? ""),
    price: item.maxSum ? `${item.maxSum} ${rouble ? "₽" : item.currencyCode}` : "",
    region: "",
    publishedAt: parseRuDate(item.publicationDateTime),
    deadlineAt,
    url: external || `https://gz.lot-online.ru/etp_front/procedure/view/procedure/common/${id}`,
    status: accepting ? "Приём заявок" : /[а-я]/i.test(status) ? status : "",
    description: [item.typeName, item.purchaseNumber ? `№ ${item.purchaseNumber}` : ""].filter(Boolean).join(", "),
    searchTerm,
    ...(unquote(item.customerFullName ?? "") ? { customerFullName: unquote(item.customerFullName ?? "") } : {}),
    ...(item.responsibleFIO?.trim() ? { contactName: item.responsibleFIO.trim() } : {}),
    ...(item.finishedPurchase === "1" || (!deadlineAt && !accepting) ? { closed: true } : {}),
  };
}

export async function searchRad(keywords: string[]): Promise<SourceResult> {
  const rows = new Map<string, FoundTender>();
  const errors: string[] = [];
  for (const term of keywords) {
    try {
      const params = new URLSearchParams({
        "filter[*][condition]": "match",
        "filter[*][property]": "*",
        "filter[*][value]": term,
        "sort[0][property]": "publicationDateTime",
        "sort[0][direction]": "DESC",
        limit: String(PAGE_SIZE),
        offset: "0",
      });
      const response = await fetchSource(`https://gz.lot-online.ru/etp_back/procedure/list?${params}`, {
        Accept: "application/json",
      });
      const payload = (await response.json()) as { data?: { items?: Procedure[]; hasNext?: boolean } | null };
      if (!payload.data) throw new Error("площадка вернула ошибку");
      for (const item of payload.data.items ?? []) {
        const row = radTender(item, term);
        if (row) rows.set(row.sourceId, row);
      }
      if (payload.data.hasNext) errors.push(`«${term}»: показаны последние ${PAGE_SIZE} закупок, на площадке их больше`);
      await pause(150);
    } catch (error) {
      errors.push(`«${term}»: ${error instanceof Error ? error.message : "нет ответа"}`);
      break;
    }
  }
  return { rows: [...rows.values()], errors };
}
