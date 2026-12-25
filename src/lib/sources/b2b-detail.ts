// Реквизиты организатора из открытой карточки закупки B2B-Center.
// Карточка содержит подряд: полное название, ИНН, КПП, ОКПО, ОГРН, адрес.
export type TenderDetails = { customerFullName: string; customerInn: string; customerAddress: string };

const TEXT = String.raw`((?:[^"\\]|\\.){2,400})`;
const REQUISITES = new RegExp(String.raw`"${TEXT}","(\d{10}|\d{12})","(?:\d{9})?","\d{0,14}","(?:\d{13}|\d{15})"(?:,"((?:[^"\\]|\\.){0,400})")?`);

function unescape(text: string): string {
  try {
    return String(JSON.parse(`"${text}"`)).replace(/\s+/g, " ").trim();
  } catch {
    return text.replace(/\\(.)/g, "$1").replace(/\s+/g, " ").trim();
  }
}

export function parseB2bDetails(html: string): TenderDetails | null {
  const match = REQUISITES.exec(html);
  if (!match) return null;
  const [, name = "", inn = "", address = ""] = match;
  return { customerFullName: unescape(name), customerInn: inn, customerAddress: unescape(address) };
}

const ENTITIES: Record<string, string> = { nbsp: " ", quot: '"', laquo: "«", raquo: "»", lt: "<", gt: ">", amp: "&", mdash: "—", ndash: "–" };

// Открытая часть карточки без меню и блока «С этими торгами также смотрят».
export function b2bCardText(html: string): string {
  const text = html
    .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/g, (whole, name: string) => ENTITIES[name] ?? whole)
    .replace(/\s+/g, " ")
    .trim();
  const menuEnd = text.lastIndexOf("Все сервисы", 2500);
  const tail = text.indexOf("С этими торгами также смотрят");
  return text.slice(menuEnd >= 0 ? menuEnd + "Все сервисы".length : 0, tail >= 0 ? tail : undefined).trim().slice(0, 8000);
}
