import { cleanInn, companyKey } from "./company-name";

export type ClientDraft = {
  name: string; name_key: string; inn: string; contact_name: string; phone: string; email: string; manager: string;
};

// Заголовки столбцов из выгрузок Битрикс24, amoCRM и 1С, а также из таблиц, составленных вручную.
// Для названия порядок важен: сначала ищем самый точный заголовок.
const NAME_TITLES = [
  /^(название|наименование) (компании|контрагента|организации|клиента)$/,
  /^(название|наименование)$/,
  /^(компания|контрагент|клиент|организация)$/,
  /^(сокращенное|краткое|рабочее) наименование$/,
  /^(полное наименование|наименование полное|юридическое название)$/,
];
const INN_TITLE = /(^|[^а-яa-z])инн($|[^а-яa-z])/;
const CONTACT_TITLE = /^(контакт|контактное лицо|основное контактное лицо|основной контакт|фио|ф\.и\.о\.?|имя|полное имя контакта|контакт: фио)$/;
const PHONE_TITLE = /телефон/;
const EMAIL_TITLE = /e-?mail|почта|эл\. ?адрес/;
const MANAGER_TITLE = /^(ответственный|менеджер|ответственный менеджер|основной менеджер)$/;

const title = (cell: unknown) => String(cell ?? "").trim().toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ");

// Excel хранит ИНН числом и теряет первый ноль; в 1С встречается запись «ИНН/КПП».
export function innFromCell(value: unknown): string {
  const first = String(value ?? "").split(/[/\\,;]/)[0] ?? "";
  const digits = first.replace(/\D/g, "");
  return cleanInn(digits.length === 9 || digits.length === 11 ? `0${digits}` : digits);
}

// Строка заголовков — первая из двадцати верхних, где есть столбец с названием компании:
// над таблицей из 1С часто стоит заголовок отчёта.
function findHeader(rows: unknown[][]): { at: number; titles: string[]; name: number } | null {
  for (let at = 0; at < Math.min(rows.length, 20); at++) {
    const titles = (rows[at] ?? []).map(title);
    for (const pattern of NAME_TITLES) {
      const name = titles.findIndex((item) => pattern.test(item));
      if (name >= 0) return { at, titles, name };
    }
  }
  return null;
}

// Возвращает клиентов без повторов или причину отказа.
export function mapClientRows(rows: unknown[][]): { clients: ClientDraft[]; error: string | null } {
  const header = findHeader(rows);
  if (!header) {
    return { clients: [], error: "В файле не найден столбец с названием компании (например, «Название», «Наименование» или «Компания»)." };
  }
  const columns = (pattern: RegExp) => header.titles.flatMap((item, at) => (pattern.test(item) ? [at] : []));
  const index = {
    inn: columns(INN_TITLE), contact: columns(CONTACT_TITLE), phone: columns(PHONE_TITLE),
    email: columns(EMAIL_TITLE), manager: columns(MANAGER_TITLE),
  };
  const cell = (row: unknown[], at: number) => String(row[at] ?? "").trim();
  // Столбцов с телефоном или почтой бывает несколько — берём первый заполненный.
  const first = (row: unknown[], at: number[]) => at.map((item) => cell(row, item)).find((value) => value !== "") ?? "";
  const seen = new Set<string>();
  const clients: ClientDraft[] = [];
  for (const row of rows.slice(header.at + 1)) {
    const name = cell(row, header.name);
    const name_key = companyKey(name);
    if (!name || !name_key) continue;
    const inn = index.inn.map((at) => innFromCell(row[at])).find((value) => value !== "") ?? "";
    const id = `${name_key}|${inn}`;
    if (seen.has(id)) continue;
    seen.add(id);
    clients.push({
      name: name.slice(0, 300), name_key, inn,
      contact_name: first(row, index.contact).slice(0, 200),
      phone: first(row, index.phone).slice(0, 100),
      email: first(row, index.email).slice(0, 200),
      manager: first(row, index.manager).slice(0, 200),
    });
  }
  return { clients, error: clients.length === 0 ? "В файле не найдено ни одной компании." : null };
}

export type FileKind = "xlsx" | "html" | "old-excel" | "text";

// Вид файла определяем по содержимому: Битрикс24 под видом Excel отдаёт веб-таблицу с расширением .xls.
export function fileKind(bytes: Uint8Array): FileKind {
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return "xlsx";
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) return "old-excel";
  const start = new TextDecoder("utf-8").decode(bytes.subarray(0, 600)).toLowerCase();
  return /<(html|table|meta|\?xml|!doctype)/.test(start) ? "html" : "text";
}
