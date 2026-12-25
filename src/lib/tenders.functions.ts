import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { companyKey } from "./company-name";
import { MAX_KEYWORDS } from "./niches";
import { AVAILABLE_PLATFORM_IDS } from "./platforms";
import { matchKeywords, passesFilter } from "./search-filter";
import { loadCardText, loadDetails } from "./sources/details.server";
import { searchB2b } from "./sources/b2b.server";
import { searchMall } from "./sources/mall.server";
import { searchOnlinecontract } from "./sources/onlinecontract.server";
import { searchRad } from "./sources/rad.server";
import { searchTenderGuru } from "./sources/tenderguru.server";
import type { SourceResult } from "./sources/types";
import { summarizeTender } from "./tender-summary.server";

const searchInput = z.object({
  platforms: z.array(z.string().max(40)).min(1).max(20),
  keywords: z.array(z.string().trim().min(2).max(120)).min(1).max(MAX_KEYWORDS),
  excludeWords: z.array(z.string().trim().max(80)).max(30),
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  activeOnly: z.boolean(),
  niche: z.string().max(80),
});

export type PlatformReport = { platform: string; found: number; saved: number; added: number; errors: string[] };

const SOURCES: Record<string, (keywords: string[]) => Promise<SourceResult>> = {
  b2b: searchB2b,
  tenderguru: searchTenderGuru,
  onlinecontract: searchOnlinecontract,
  rad: searchRad,
  mall: searchMall,
};

export const runTenderSearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => searchInput.parse(data))
  .handler(async ({ data, context }): Promise<{ reports: PlatformReport[] }> => {
    const platforms = data.platforms.filter((id) => AVAILABLE_PLATFORM_IDS.includes(id));
    const now = new Date();
    const reports = await Promise.all(
      platforms.map(async (platform): Promise<PlatformReport> => {
        const search = SOURCES[platform];
        if (!search) return { platform, found: 0, saved: 0, added: 0, errors: ["поиск по площадке пока не подключён"] };
        let result: SourceResult;
        try {
          result = await search(data.keywords);
        } catch (error) {
          console.error(`[search:${platform}]`, error);
          return { platform, found: 0, saved: 0, added: 0, errors: ["площадка не ответила"] };
        }
        const accepted = result.rows.filter((row) =>
          passesFilter(row, { dateFrom: data.dateFrom, activeOnly: data.activeOnly, excludeWords: data.excludeWords, now }),
        );
        if (accepted.length === 0) return { platform, found: result.rows.length, saved: 0, added: 0, errors: result.errors };
        const records = accepted.map((row) => {
          const matched = matchKeywords(row.title, data.keywords);
          return {
            user_id: context.userId,
            platform: row.platform,
            source_id: row.sourceId,
            title: row.title,
            customer: row.customer,
            customer_key: companyKey(row.customer),
            customer_full_name: row.customerFullName ?? "",
            contact_name: row.contactName ?? "",
            price: row.price,
            region: row.region,
            published_at: row.publishedAt,
            deadline_at: row.deadlineAt,
            url: row.url,
            status: row.status,
            niche: data.niche,
            matched_keywords: matched.length > 0 ? matched : [row.searchTerm],
            description: row.description,
          };
        });
        const { data: inserted, error } = await context.supabase
          .from("tenders")
          .upsert(records, { onConflict: "user_id,platform,source_id", ignoreDuplicates: true })
          .select("id");
        if (error) {
          console.error(`[search:${platform}] save`, error);
          return { platform, found: result.rows.length, saved: 0, added: 0, errors: [...result.errors, "не удалось сохранить результаты"] };
        }
        return { platform, found: result.rows.length, saved: accepted.length, added: inserted?.length ?? 0, errors: result.errors };
      }),
    );
    return { reports };
  });

export type DetailsStatus = "loaded" | "empty" | "unsupported" | "not_found" | "failed";

// Дочитывает с карточки площадки ИНН, полное название и адрес заказчика и сохраняет их в тендер.
export const loadTenderDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<{ status: DetailsStatus }> => {
    const { data: tender, error } = await context.supabase
      .from("tenders")
      .select("id, platform, url")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw error;
    if (!tender) return { status: "not_found" };
    let result;
    try {
      result = await loadDetails(tender.platform, tender.url);
    } catch (cause) {
      console.error(`[details:${tender.platform}]`, cause);
      return { status: "failed" };
    }
    if (result.kind === "unsupported") return { status: "unsupported" };
    const patch =
      result.kind === "found"
        ? {
            customer_inn: result.details.customerInn,
            customer_full_name: result.details.customerFullName,
            customer_address: result.details.customerAddress,
            details_loaded_at: new Date().toISOString(),
          }
        : { details_loaded_at: new Date().toISOString() };
    const { error: saveError } = await context.supabase.from("tenders").update(patch).eq("id", tender.id);
    if (saveError) throw saveError;
    return { status: result.kind === "found" ? "loaded" : "empty" };
  });

export type SummaryStatus = "ready" | "unsupported" | "not_found" | "no_text" | "source_failed" | "credits" | "busy" | "failed";

// Готовит краткое изложение закупки по открытой карточке площадки и сохраняет его в тендер.
export const summarizeTenderCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<{ status: SummaryStatus }> => {
    const { data: tender, error } = await context.supabase
      .from("tenders")
      .select("id, platform, url, title, customer, price")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw error;
    if (!tender) return { status: "not_found" };
    let cardText: string | null;
    try {
      cardText = await loadCardText(tender.platform, tender.url);
    } catch (cause) {
      console.error(`[summary:${tender.platform}]`, cause);
      return { status: "source_failed" };
    }
    if (cardText === null) return { status: "unsupported" };
    if (cardText.length < 200) return { status: "no_text" };
    const result = await summarizeTender(tender, cardText);
    if (!result.ok) return { status: result.reason };
    const { error: saveError } = await context.supabase
      .from("tenders")
      .update({ summary: result.text, summary_at: new Date().toISOString() })
      .eq("id", tender.id);
    if (saveError) throw saveError;
    return { status: "ready" };
  });
