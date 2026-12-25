// Ключ для сопоставления названий компаний: «ООО "Ромашка"» и «Ромашка, ООО» дают один ключ.
const LONG_FORMS = [
  "общество с ограниченной ответственностью",
  "публичное акционерное общество",
  "закрытое акционерное общество",
  "открытое акционерное общество",
  "непубличное акционерное общество",
  "акционерное общество",
  "индивидуальный предприниматель",
  "федеральное государственное унитарное предприятие",
  "федеральное государственное бюджетное учреждение",
  "государственное бюджетное учреждение",
  "муниципальное унитарное предприятие",
  "государственное унитарное предприятие",
];
const SHORT_FORMS = new Set([
  "ооо", "оао", "зао", "пао", "нао", "ао", "ип", "нко", "фгуп", "гуп", "муп", "фгбу", "гбу",
  "мбу", "фгау", "гау", "мку", "гку", "фку", "ано", "тоо", "llc", "ltd", "inc", "jsc",
]);

export function companyKey(name: string | null | undefined): string {
  let text = (name ?? "").toLowerCase().replace(/ё/g, "е");
  for (const form of LONG_FORMS) text = text.split(form).join(" ");
  const words = text
    .replace(/[^a-zа-я0-9]+/g, " ")
    .split(" ")
    .filter((word) => word !== "" && !SHORT_FORMS.has(word));
  return words.join(" ");
}

export function cleanInn(value: string | number | null | undefined): string {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits.length === 10 || digits.length === 12 ? digits : "";
}
