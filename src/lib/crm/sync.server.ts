import { Buffer } from "node:buffer";

import type { ClientDraft } from "../client-import";
import { pause } from "../sources/http.server";
import { amoContactId, mapAmo, mapBitrix, mapOnec, rows } from "./parse";
import type { CrmProvider } from "./providers";

export type CrmCredentials = { baseUrl: string; login: string; secret: string };
export type CrmChunk = { clients: ClientDraft[]; cursor: number; done: boolean };

// Сообщение этой ошибки показывается пользователю как есть.
export class CrmError extends Error {}

type Row = Record<string, unknown>;

async function request(url: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    // Переадресации не выполняем: адрес задаёт пользователь, и сервер ходит только по нему.
    response = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(20000) });
  } catch {
    throw new CrmError("Система не ответила. Проверьте адрес и доступность из интернета.");
  }
  if (response.status >= 300 && response.status < 400) {
    throw new CrmError("Система переадресовала запрос на другой адрес. Проверьте адрес подключения.");
  }
  return response;
}

async function json(response: Response): Promise<Row> {
  try {
    const body: unknown = await response.json();
    return typeof body === "object" && body !== null ? (body as Row) : {};
  } catch {
    return {};
  }
}

// ---------- Битрикс24 ----------

async function bitrix(webhook: string, method: string, body: Row, retry = true): Promise<Row> {
  const response = await request(`${webhook}${method}.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await json(response);
  const code = typeof data["error"] === "string" ? data["error"] : "";
  if (code === "QUERY_LIMIT_EXCEEDED" && retry) {
    await pause(1200);
    return bitrix(webhook, method, body, false);
  }
  if (code === "insufficient_scope" || code === "ACCESS_DENIED") {
    throw new CrmError("У вебхука нет права «CRM». Отметьте его в настройках вебхука в Битрикс24.");
  }
  if (response.status === 401 || response.status === 404 || code === "INVALID_CREDENTIALS" || code === "NO_AUTH_FOUND") {
    throw new CrmError("Битрикс24 не принял вебхук. Проверьте, что адрес скопирован полностью и вебхук не удалён.");
  }
  if (response.status === 403 && !code) {
    throw new CrmError("Битрикс24 отклонил запрос. Проверьте адрес вебхука; если он верный, портал не принимает обращения с сервера сервиса.");
  }
  if (code || !response.ok) {
    console.error(`[crm:bitrix24] ${method} ${response.status} ${code}`);
    throw new CrmError("Битрикс24 вернул ошибку. Попробуйте позже.");
  }
  return data;
}

async function bitrixChunk(webhook: string, cursor: number): Promise<CrmChunk> {
  const clients: ClientDraft[] = [];
  let start = cursor;
  for (let step = 0; step < 5; step++) {
    const page = await bitrix(webhook, "crm.company.list", {
      order: { ID: "ASC" },
      select: ["ID", "TITLE", "PHONE", "EMAIL", "ASSIGNED_BY_ID"],
      start,
    });
    const companies = rows(page["result"]);
    const ids = companies.map((item) => String(item["ID"] ?? "")).filter(Boolean);
    if (ids.length > 0) {
      const managers = [...new Set(companies.map((item) => String(item["ASSIGNED_BY_ID"] ?? "")).filter(Boolean))];
      const [requisites, contacts, users] = await Promise.all([
        bitrix(webhook, "crm.requisite.list", { filter: { ENTITY_TYPE_ID: 4, ENTITY_ID: ids }, select: ["ENTITY_ID", "RQ_INN"] }),
        bitrix(webhook, "crm.contact.list", { filter: { COMPANY_ID: ids }, select: ["ID", "NAME", "LAST_NAME", "COMPANY_ID"] }),
        // Имена ответственных требуют права «Пользователи»; без него просто оставляем поле пустым.
        managers.length > 0 ? bitrix(webhook, "user.get", { ID: managers }).catch((): Row => ({})) : Promise.resolve<Row>({}),
      ]);
      clients.push(...mapBitrix(companies, rows(requisites["result"]), rows(contacts["result"]), rows(users["result"])));
    }
    if (typeof page["next"] !== "number") return { clients, cursor: start, done: true };
    start = page["next"];
  }
  return { clients, cursor: start, done: false };
}

// ---------- amoCRM ----------

async function amo(creds: CrmCredentials, path: string, optional = false): Promise<Row> {
  const response = await request(`${creds.baseUrl}${path}`, { headers: { Authorization: `Bearer ${creds.secret}` } });
  if (response.status === 204) return {};
  if (response.ok) return json(response);
  if (optional) return {};
  if (response.status === 401) throw new CrmError("amoCRM не приняла токен. Проверьте адрес аккаунта и создайте новый долгосрочный токен.");
  if (response.status === 402) throw new CrmError("Аккаунт amoCRM не оплачен — доступ к данным закрыт.");
  if (response.status === 403) throw new CrmError("У токена amoCRM нет доступа к компаниям.");
  console.error(`[crm:amocrm] ${path.split("?")[0]} ${response.status}`);
  throw new CrmError("amoCRM вернула ошибку. Попробуйте позже.");
}

const embedded = (data: Row, key: string): Row[] => {
  const box = data["_embedded"];
  return typeof box === "object" && box !== null ? rows((box as Row)[key]) : [];
};

async function amoChunk(creds: CrmCredentials, cursor: number): Promise<CrmChunk> {
  const page = await amo(creds, `/api/v4/companies?limit=250&page=${cursor + 1}&with=contacts&order[id]=asc`);
  const companies = embedded(page, "companies");
  if (companies.length === 0) return { clients: [], cursor, done: true };
  const contactIds = [...new Set(companies.map(amoContactId).filter(Boolean))];
  const contacts: Row[] = [];
  for (let from = 0; from < contactIds.length; from += 80) {
    const query = contactIds.slice(from, from + 80).map((id) => `filter[id][]=${encodeURIComponent(id)}`).join("&");
    contacts.push(...embedded(await amo(creds, `/api/v4/contacts?limit=250&${query}`, true), "contacts"));
  }
  const users = embedded(await amo(creds, "/api/v4/users?limit=250", true), "users");
  const links = page["_links"];
  const hasNext = typeof links === "object" && links !== null && "next" in links;
  return { clients: mapAmo(companies, contacts, users), cursor: cursor + 1, done: !hasNext };
}

// ---------- 1С ----------

const ONEC_PAGE = 300;

async function onec(creds: CrmCredentials, top: number, skip: number): Promise<Row[]> {
  const query = `$format=json&$top=${top}&$skip=${skip}&$orderby=Ref_Key&$filter=${encodeURIComponent("DeletionMark eq false")}`;
  const response = await request(`${creds.baseUrl}/${encodeURIComponent("Catalog_Контрагенты")}?${query}`, {
    headers: {
      Accept: "application/json",
      Authorization: `Basic ${Buffer.from(`${creds.login}:${creds.secret}`, "utf8").toString("base64")}`,
    },
  });
  if (response.status === 401 || response.status === 403) throw new CrmError("1С не приняла пользователя или пароль, либо у пользователя нет права чтения.");
  if (response.status === 404) {
    throw new CrmError("По этому адресу не найден справочник «Контрагенты». Проверьте адрес базы и включите для него интерфейс OData.");
  }
  if (!response.ok) {
    console.error(`[crm:onec] ${response.status}`);
    throw new CrmError("1С вернула ошибку. Проверьте, что база опубликована и интерфейс OData включён.");
  }
  const data = await json(response);
  if (!Array.isArray(data["value"])) throw new CrmError("По этому адресу отвечает не 1С. Проверьте адрес опубликованной базы.");
  return rows(data["value"]);
}

async function onecChunk(creds: CrmCredentials, cursor: number): Promise<CrmChunk> {
  const clients: ClientDraft[] = [];
  let skip = cursor;
  for (let step = 0; step < 3; step++) {
    const page = await onec(creds, ONEC_PAGE, skip);
    clients.push(...mapOnec(page));
    skip += page.length;
    if (page.length < ONEC_PAGE) return { clients, cursor: skip, done: true };
  }
  return { clients, cursor: skip, done: false };
}

// ---------- Общие точки входа ----------

// Один небольшой запрос, который подтверждает, что адрес и ключ рабочие.
export async function testCrm(provider: CrmProvider, creds: CrmCredentials): Promise<void> {
  if (provider === "bitrix24") await bitrix(creds.secret, "crm.company.list", { select: ["ID"], start: 0 });
  else if (provider === "amocrm") await amo(creds, "/api/v4/account");
  else await onec(creds, 1, 0);
}

// Очередная порция компаний; большие базы загружаются за несколько вызовов.
export function fetchCrmChunk(provider: CrmProvider, creds: CrmCredentials, cursor: number): Promise<CrmChunk> {
  if (provider === "bitrix24") return bitrixChunk(creds.secret, cursor);
  if (provider === "amocrm") return amoChunk(creds, cursor);
  return onecChunk(creds, cursor);
}
