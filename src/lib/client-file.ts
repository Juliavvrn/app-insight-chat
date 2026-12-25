// Чтение файла со списком компаний в браузере и сохранение его в список клиентов.
import { supabase } from "@/integrations/supabase/client";
import { fileKind, mapClientRows, type ClientDraft } from "./client-import";

export const CLIENT_FILE_ACCEPT = ".xlsx,.xls,.csv,.txt";
export const MAX_CLIENT_FILE_BYTES = 20 * 1024 * 1024;

// Ошибка с текстом, который можно показать пользователю как есть.
export class ClientFileError extends Error {}

function decode(bytes: ArrayBuffer): string {
  // CSV из Excel и 1С часто сохранён в windows-1251, а не в UTF-8.
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, "");
  } catch {
    return new TextDecoder("windows-1251").decode(bytes);
  }
}

async function readRows(file: File): Promise<unknown[][]> {
  if (file.size > MAX_CLIENT_FILE_BYTES) throw new ClientFileError("Файл больше 20 МБ. Разделите выгрузку на несколько файлов.");
  const bytes = await file.arrayBuffer();
  const kind = fileKind(new Uint8Array(bytes));
  if (kind === "old-excel") {
    throw new ClientFileError("Это файл старого формата Excel (.xls). Откройте его и сохраните как «Книга Excel (.xlsx)» или CSV.");
  }
  if (kind === "xlsx") {
    const { readSheet } = await import("read-excel-file/browser");
    return readSheet(file);
  }
  if (kind === "html") {
    const page = new DOMParser().parseFromString(decode(bytes), "text/html");
    return Array.from(page.querySelectorAll("tr"), (row) =>
      Array.from(row.querySelectorAll("th,td"), (cell) => (cell.textContent ?? "").trim()),
    );
  }
  const { default: Papa } = await import("papaparse");
  return Papa.parse<unknown[]>(decode(bytes), { skipEmptyLines: true }).data;
}

export async function readClientFile(file: File): Promise<ClientDraft[]> {
  let rows: unknown[][];
  try {
    rows = await readRows(file);
  } catch (cause) {
    if (cause instanceof ClientFileError) throw cause;
    console.error(cause);
    throw new ClientFileError("Не удалось прочитать файл. Подойдут Excel (.xlsx) и CSV.");
  }
  const { clients, error } = mapClientRows(rows);
  if (error) throw new ClientFileError(error);
  return clients;
}

// source — откуда список: "file", "manual" или система (bitrix24, amocrm, onec).
// refresh: true обновляет компании, которые уже есть в списке, но пустая ячейка файла не стирает сохранённый контакт
// (это делает операция базы import_clients); false оставляет существующие компании как были.
export async function saveClients(clients: ClientDraft[], source: string, refresh: boolean): Promise<number> {
  let saved = 0;
  for (let start = 0; start < clients.length; start += 500) {
    const part = clients.slice(start, start + 500);
    if (refresh) {
      const { data, error } = await supabase.rpc("import_clients", { rows: part, source_name: source });
      if (error) throw error;
      saved += data;
      continue;
    }
    const { data, error } = await supabase
      .from("clients")
      .upsert(part.map((item) => ({ ...item, source })), { onConflict: "user_id,name_key,inn", ignoreDuplicates: true })
      .select("id");
    if (error) throw error;
    saved += data.length;
  }
  return saved;
}
