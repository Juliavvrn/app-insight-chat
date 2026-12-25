import { parseB2bDetails, type TenderDetails } from "./b2b-detail";
import { fetchSource } from "./http.server";

// Площадки, с карточки которых сервис умеет дочитывать реквизиты заказчика.
// Адрес берётся из сохранённого тендера, поэтому разрешаем только адрес самой площадки.
const LOADERS: Record<string, { host: string; parse: (html: string) => TenderDetails | null }> = {
  b2b: { host: "www.b2b-center.ru", parse: parseB2bDetails },
};

export type DetailsResult = { kind: "unsupported" } | { kind: "empty" } | { kind: "found"; details: TenderDetails };

function allowedUrl(url: string, host: string, base?: URL): URL | null {
  try {
    const target = new URL(url, base);
    return target.protocol === "https:" && target.hostname === host ? target : null;
  } catch {
    return null;
  }
}

export async function loadDetails(platform: string, url: string): Promise<DetailsResult> {
  const loader = LOADERS[platform];
  if (!loader) return { kind: "unsupported" };
  let target = allowedUrl(url, loader.host);
  if (!target) return { kind: "unsupported" };
  // Переадресации проходим сами и на каждом шаге снова проверяем, что адрес принадлежит площадке.
  for (let hop = 0; hop < 4; hop++) {
    const response = await fetchSource(target.href, { Accept: "text/html" }, "manual");
    if (response.status < 300 || response.status >= 400) {
      const details = loader.parse(await response.text());
      return details ? { kind: "found", details } : { kind: "empty" };
    }
    const next = allowedUrl(response.headers.get("location") ?? "", loader.host, target);
    if (!next) throw new Error("площадка переадресовала на посторонний адрес");
    target = next;
  }
  throw new Error("слишком много переадресаций");
}
