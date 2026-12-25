import { cleanInn, companyKey } from "./company-name";

export type ClientDraft = {
  name: string; name_key: string; inn: string; contact_name: string; phone: string; email: string; manager: string;
};

const ALIASES: Record<keyof Omit<ClientDraft, "name_key">, RegExp> = {
  name: /^(название|наименование|компания|контрагент|клиент|организация|название компании|наименование контрагента|полное наименование)$/,
  inn: /^инн/,
  contact_name: /^(контакт|контактное лицо|фио|ф\.и\.о\.|имя)$/,
  phone: /^(телефон|рабочий телефон|мобильный телефон|номер телефона)$/,
  email: /^(e-?mail|почта|электронная почта|рабочий e-?mail)$/,
  manager: /^(ответственный|менеджер|ответственный менеджер)$/,
};

// Первая строка файла — заголовки. Возвращает клиентов без повторов или причину отказа.
export function mapClientRows(rows: unknown[][]): { clients: ClientDraft[]; error: string | null } {
  const header = (rows[0] ?? []).map((cell) => String(cell ?? "").trim().toLowerCase());
  const column = (field: keyof typeof ALIASES) => header.findIndex((title) => ALIASES[field].test(title));
  const nameIndex = column("name");
  if (nameIndex < 0) {
    return { clients: [], error: "В первой строке файла не найден столбец с названием компании (например, «Название» или «Компания»)." };
  }
  const index = {
    inn: column("inn"), contact_name: column("contact_name"), phone: column("phone"),
    email: column("email"), manager: column("manager"),
  };
  const cell = (row: unknown[], at: number) => (at < 0 ? "" : String(row[at] ?? "").trim());
  const seen = new Set<string>();
  const clients: ClientDraft[] = [];
  for (const row of rows.slice(1)) {
    const name = cell(row, nameIndex);
    const name_key = companyKey(name);
    if (!name || !name_key) continue;
    const inn = cleanInn(cell(row, index.inn));
    const id = `${name_key}|${inn}`;
    if (seen.has(id)) continue;
    seen.add(id);
    clients.push({
      name: name.slice(0, 300), name_key, inn,
      contact_name: cell(row, index.contact_name).slice(0, 200),
      phone: cell(row, index.phone).slice(0, 100),
      email: cell(row, index.email).slice(0, 200),
      manager: cell(row, index.manager).slice(0, 200),
    });
  }
  return { clients, error: clients.length === 0 ? "В файле не найдено ни одной компании." : null };
}
