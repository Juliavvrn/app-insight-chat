import type { ClientDraft } from "../client-import";
import { cleanInn, companyKey } from "../company-name";

type Row = Record<string, unknown>;

const text = (value: unknown): string => (typeof value === "string" || typeof value === "number" ? String(value).trim() : "");
export const rows = (value: unknown): Row[] =>
  Array.isArray(value) ? value.filter((item): item is Row => typeof item === "object" && item !== null) : [];

// Адрес вводит пользователь, поэтому пускаем сервер только на https-адрес с доменным именем:
// без IP-адресов, локальных имён и логина с паролем внутри адреса.
export function safeHttpsUrl(input: string): URL | null {
  const value = input.trim();
  if (!value || /\s/.test(value)) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password) return null;
  if (host.endsWith(".")) return null;
  if (!host.includes(".") || host.includes(":") || host.startsWith("[") || /^[\d.]+$/.test(host)) return null;
  if (/(^|\.)(localhost|local|internal|lan|home|corp|intranet)$/.test(host)) return null;
  return url;
}

export function bitrixWebhook(input: string): { url: string; host: string } | null {
  const url = safeHttpsUrl(input);
  const match = url ? /^\/rest\/(\d+)\/([a-z0-9]+)(\/|$)/i.exec(url.pathname) : null;
  if (!url || !match) return null;
  return { url: `${url.origin}/rest/${match[1]}/${match[2]}/`, host: url.host };
}

export function amoBase(input: string): { url: string; host: string } | null {
  const url = safeHttpsUrl(input);
  if (!url || !/^[a-z0-9-]+\.(amocrm\.ru|amocrm\.com|kommo\.com)$/.test(url.hostname.toLowerCase())) return null;
  return { url: url.origin, host: url.host };
}

export function onecBase(input: string): { url: string; host: string } | null {
  const url = safeHttpsUrl(input);
  if (!url) return null;
  const path = url.pathname.replace(/\/odata(\/.*)?$/i, "").replace(/\/+$/, "");
  return { url: `${url.origin}${path}/odata/standard.odata`, host: url.host };
}

function client(fields: { name: string; inn: string; contact: string; phone: string; email: string; manager: string }): ClientDraft | null {
  const name = fields.name.slice(0, 300);
  const name_key = companyKey(name);
  if (!name || !name_key) return null;
  return {
    name,
    name_key,
    inn: cleanInn(fields.inn),
    contact_name: fields.contact.slice(0, 200),
    phone: fields.phone.slice(0, 100),
    email: fields.email.slice(0, 200),
    manager: fields.manager.slice(0, 200),
  };
}

// Одна компания (название + ИНН) остаётся в списке один раз.
export function uniqueClients(list: (ClientDraft | null)[]): ClientDraft[] {
  const seen = new Map<string, ClientDraft>();
  for (const item of list) {
    if (item && !seen.has(`${item.name_key}|${item.inn}`)) seen.set(`${item.name_key}|${item.inn}`, item);
  }
  return [...seen.values()];
}

const firstMulti = (value: unknown) => text(rows(value)[0]?.["VALUE"]);
const personName = (row: Row) => [text(row["NAME"]), text(row["LAST_NAME"])].filter(Boolean).join(" ");

// Битрикс24: компании, их реквизиты (ИНН), контакты и сотрудники приходят отдельными списками.
export function mapBitrix(companies: Row[], requisites: Row[], contacts: Row[], users: Row[]): ClientDraft[] {
  const innBy = new Map<string, string>();
  for (const item of requisites) {
    const id = text(item["ENTITY_ID"]);
    const inn = cleanInn(text(item["RQ_INN"]));
    if (id && inn && !innBy.has(id)) innBy.set(id, inn);
  }
  const contactBy = new Map<string, string>();
  for (const item of contacts) {
    const id = text(item["COMPANY_ID"]);
    const name = personName(item);
    if (id && name && !contactBy.has(id)) contactBy.set(id, name);
  }
  const userBy = new Map(users.map((item) => [text(item["ID"]), personName(item)]));
  return uniqueClients(
    companies.map((item) => {
      const id = text(item["ID"]);
      return client({
        name: text(item["TITLE"]),
        inn: innBy.get(id) ?? "",
        contact: contactBy.get(id) ?? "",
        phone: firstMulti(item["PHONE"]),
        email: firstMulti(item["EMAIL"]),
        manager: userBy.get(text(item["ASSIGNED_BY_ID"])) ?? "",
      });
    }),
  );
}

function amoField(company: Row, match: (field: Row) => boolean): string {
  const field = rows(company["custom_fields_values"]).find(match);
  return field ? text(rows(field["values"])[0]?.["value"]) : "";
}

export function amoContactId(company: Row): string {
  const embedded = company["_embedded"];
  if (typeof embedded !== "object" || embedded === null) return "";
  return text(rows((embedded as Row)["contacts"])[0]?.["id"]);
}

// amoCRM: телефон и почта — стандартные поля, ИНН — поле, название которого начинается с «ИНН».
export function mapAmo(companies: Row[], contacts: Row[], users: Row[]): ClientDraft[] {
  const contactBy = new Map(contacts.map((item) => [text(item["id"]), text(item["name"])]));
  const userBy = new Map(users.map((item) => [text(item["id"]), text(item["name"])]));
  return uniqueClients(
    companies.map((item) =>
      client({
        name: text(item["name"]),
        inn: amoField(item, (field) => /^\s*инн(?![а-яё])/i.test(text(field["field_name"]))),
        contact: contactBy.get(amoContactId(item)) ?? "",
        phone: amoField(item, (field) => field["field_code"] === "PHONE"),
        email: amoField(item, (field) => field["field_code"] === "EMAIL"),
        manager: userBy.get(text(item["responsible_user_id"])) ?? "",
      }),
    ),
  );
}

// 1С: справочник «Контрагенты» — без папок и помеченных на удаление.
export function mapOnec(counterparties: Row[]): ClientDraft[] {
  return uniqueClients(
    counterparties
      .filter((item) => item["IsFolder"] !== true && item["DeletionMark"] !== true)
      .map((item) => {
        const info = rows(item["КонтактнаяИнформация"]);
        const contactInfo = (kind: string) => text(info.find((line) => text(line["Тип"]) === kind)?.["Представление"]);
        return client({
          name: text(item["Description"]) || text(item["НаименованиеПолное"]),
          inn: text(item["ИНН"]),
          contact: "",
          phone: contactInfo("Телефон"),
          email: contactInfo("АдресЭлектроннойПочты"),
          manager: "",
        });
      }),
  );
}
