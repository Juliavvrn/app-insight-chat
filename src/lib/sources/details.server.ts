import { b2bCardText, parseB2bDetails, type TenderDetails } from "./b2b-detail";
import { fetchSource } from "./http.server";

// Площадки, с карточки которых сервис умеет дочитывать реквизиты заказчика.
// Адрес берётся из сохранённого тендера, поэтому разрешаем только адрес самой площадки.
const LOADERS: Record<string, { host: string; parse: (html: string) => TenderDetails | null; text: (html: string) => string }> = {
  b2b: { host: "www.b2b-center.ru", parse: parseB2bDetails, text: b2bCardText },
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

// Страница карточки закупки или null, если площадка не поддерживается либо адрес не её.
async function fetchCard(platform: string, url: string): Promise<{ html: string; loader: (typeof LOADERS)[string] } | null> {
  const loader = LOADERS[platform];
  if (!loader) return null;
  let target = allowedUrl(url, loader.host);
  if (!target) return null;
  // Переадресации проходим сами и на каждом шаге снова проверяем, что адрес принадлежит площадке.
  for (let hop = 0; hop < 4; hop++) {
    const response = await fetchSource(target.href, { Accept: "text/html" }, "manual");
    if (response.status < 300 || response.status >= 400) return { html: await response.text(), loader };
    const next = allowedUrl(response.headers.get("location") ?? "", loader.host, target);
    if (!next) throw new Error("площадка переадресовала на посторонний адрес");
    target = next;
  }
  throw new Error("слишком много переадресаций");
}

export async function loadDetails(platform: string, url: string): Promise<DetailsResult> {
  const card = await fetchCard(platform, url);
  if (!card) return { kind: "unsupported" };
  const details = card.loader.parse(card.html);
  return details ? { kind: "found", details } : { kind: "empty" };
}

// Открытый текст карточки закупки для краткого изложения; null — площадка не поддерживается.
export async function loadCardText(platform: string, url: string): Promise<string | null> {
  const card = await fetchCard(platform, url);
  return card ? card.loader.text(card.html) : null;
}
