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
