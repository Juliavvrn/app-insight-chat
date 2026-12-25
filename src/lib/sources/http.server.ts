const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export async function fetchSource(
  url: string,
  headers: Record<string, string> = {},
  redirect: "follow" | "manual" = "follow",
): Promise<Response> {
  const response = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "ru-RU,ru;q=0.9,en;q=0.7", ...headers },
    signal: AbortSignal.timeout(15000),
    redirect,
  });
  if (redirect === "manual" && response.status >= 300 && response.status < 400) return response;
  if (!response.ok) throw new Error(`площадка ответила кодом ${response.status}`);
  return response;
}

export function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

export function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&laquo;/g, "«")
    .replace(/&raquo;/g, "»")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, "&");
}

export const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
