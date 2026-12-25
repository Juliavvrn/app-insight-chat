import type { FoundTender } from "../search-filter";
import { parseIsoMoscow } from "../search-filter";
import { stripTags } from "./http.server";

// Разбор страницы выдачи TenderGuru. Заказчик и цена скрыты площадкой без регистрации.
export function parseTenderGuruPage(html: string, searchTerm: string): FoundTender[] {
  const rows: FoundTender[] = [];
  const blocks = html.split(/<td[^>]*\sid=['"]id(?=\d+['"])/).slice(1);
  for (const block of blocks) {
    const id = /^(\d+)/.exec(block)?.[1];
    const body = block.split("</td>")[0] ?? "";
    const title = stripTags(/class=tender_link[^>]*>([\s\S]*?)<\/a>/.exec(body)?.[1] ?? "");
    if (!id || !title) continue;
    const region = stripTags(/itemprop='addressRegion'>([\s\S]*?)<\/span>/.exec(body)?.[1] ?? "");
    rows.push({
      platform: "tenderguru",
      sourceId: id,
      title: title.slice(0, 500),
      customer: "",
      price: "",
      region,
      publishedAt: parseIsoMoscow(/itemprop=['"]startDate['"] content=['"]([^'"]+)/.exec(body)?.[1]),
      deadlineAt: parseIsoMoscow(/itemprop=['"]endDate['"] content=['"]([^'"]+)/.exec(body)?.[1]),
      url: `https://www.tenderguru.ru/tender/${id}`,
      status: "",
      description: title,
      searchTerm,
    });
  }
  return rows;
}
