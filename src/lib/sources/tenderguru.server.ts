import type { FoundTender } from "../search-filter";
import { decodeCp1251, encodeCp1251Query } from "./cp1251";
import { fetchSource, pause } from "./http.server";
import { parseTenderGuruPage } from "./tenderguru";
import type { SourceResult } from "./types";

const PAGES = 2;

export async function searchTenderGuru(keywords: string[]): Promise<SourceResult> {
  const rows = new Map<string, FoundTender>();
  const errors: string[] = [];
  for (const term of keywords) {
    const phrase = `"${term.replace(/["|]+/g, " ").trim()}"`;
    try {
      for (let page = 1; page <= PAGES; page++) {
        const url = `https://www.tenderguru.ru/search.php?kwords=${encodeCp1251Query(phrase)}&tenpage=${page}&submit=1`;
        const response = await fetchSource(url);
        const html = decodeCp1251(new Uint8Array(await response.arrayBuffer()));
        if (/<title[^>]*>\s*Регистрация/i.test(html)) {
          errors.push("площадка запросила регистрацию для продолжения выдачи");
          break;
        }
        const found = parseTenderGuruPage(html, term);
        for (const row of found) rows.set(row.sourceId, row);
        await pause(650);
        if (found.length === 0 || !new RegExp(`tenpage=${page + 1}(?!\\d)`).test(html)) break;
        if (page === PAGES) errors.push(`«${term}»: показаны первые ${PAGES} страницы выдачи`);
      }
    } catch (error) {
      errors.push(`«${term}»: ${error instanceof Error ? error.message : "нет ответа"}`);
      break;
    }
  }
  return { rows: [...rows.values()], errors };
}
