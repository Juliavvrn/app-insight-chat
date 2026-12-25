import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { amoBase, bitrixWebhook, onecBase, uniqueClients } from "./crm/parse";
import { decryptSecret, encryptSecret } from "./crm/secret.server";
import { CrmError, fetchCrmChunk, testCrm, type CrmCredentials } from "./crm/sync.server";
import type { CrmProvider } from "./crm/providers";

const provider = z.enum(["bitrix24", "amocrm", "onec"]);

const connectInput = z.object({
  provider,
  address: z.string().trim().max(500),
  login: z.string().trim().max(200),
  secret: z.string().trim().min(1).max(4000),
});

// Проверяет введённые адреса и собирает данные подключения; возвращает понятную причину отказа.
function buildCredentials(data: z.infer<typeof connectInput>): { creds: CrmCredentials; label: string } | { error: string } {
  if (data.provider === "bitrix24") {
    const hook = bitrixWebhook(data.secret);
    if (!hook) return { error: "Это не похоже на адрес вебхука Битрикс24. Он выглядит так: https://портал.bitrix24.ru/rest/1/ключ/" };
    return { creds: { baseUrl: new URL(hook.url).origin, login: "", secret: hook.url }, label: hook.host };
  }
  if (data.provider === "amocrm") {
    const base = amoBase(data.address);
    if (!base) return { error: "Укажите адрес аккаунта amoCRM, например: вашакомпания.amocrm.ru" };
    return { creds: { baseUrl: base.url, login: "", secret: data.secret }, label: base.host };
  }
  const base = onecBase(data.address);
  if (!base) return { error: "Укажите адрес опубликованной базы 1С, он должен начинаться с https:// и содержать доменное имя." };
  if (!data.login) return { error: "Укажите пользователя 1С." };
  return { creds: { baseUrl: base.url, login: data.login, secret: data.secret }, label: base.host };
}

const failure = (provider: CrmProvider, cause: unknown): string => {
  if (cause instanceof CrmError) return cause.message;
  console.error(`[crm:${provider}]`, cause);
  return "Не удалось связаться с системой. Попробуйте позже.";
};

export const connectCrm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => connectInput.parse(data))
  .handler(async ({ data, context }): Promise<{ ok: boolean; error: string }> => {
    const built = buildCredentials(data);
    if ("error" in built) return { ok: false, error: built.error };
    try {
      await testCrm(data.provider, built.creds);
    } catch (cause) {
      return { ok: false, error: failure(data.provider, cause) };
    }
    // Ключи доступа пишет только сервер: таблица с ними закрыта для браузера.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: connection, error } = await supabaseAdmin
      .from("crm_connections")
      .upsert(
        { user_id: context.userId, provider: data.provider, account_label: built.label, last_error: "" },
        { onConflict: "user_id,provider" },
      )
      .select("id")
      .single();
    if (error) throw error;
    const { error: saveError } = await supabaseAdmin.from("crm_credentials").upsert({
      connection_id: connection.id,
      base_url: built.creds.baseUrl,
      login: built.creds.login,
      secret_encrypted: await encryptSecret(built.creds.secret),
      updated_at: new Date().toISOString(),
    });
    if (saveError) throw saveError;
    return { ok: true, error: "" };
  });

export type CrmSyncResult = { imported: number; cursor: number; done: boolean; error: string };

// Загружает очередную порцию компаний из подключённой системы в список клиентов пользователя.
export const syncCrm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ provider, cursor: z.number().int().min(0).max(10_000_000) }).parse(data))
  .handler(async ({ data, context }): Promise<CrmSyncResult> => {
    // Подключение читаем под правами пользователя: чужое правила доступа не вернут.
    const { data: connection, error } = await context.supabase
      .from("crm_connections")
      .select("id, last_sync_count")
      .eq("provider", data.provider)
      .maybeSingle();
    if (error) throw error;
    if (!connection) return { imported: 0, cursor: data.cursor, done: true, error: "Система не подключена." };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: stored, error: readError } = await supabaseAdmin
      .from("crm_credentials")
      .select("base_url, login, secret_encrypted")
      .eq("connection_id", connection.id)
      .maybeSingle();
    if (readError) throw readError;
    if (!stored) return { imported: 0, cursor: data.cursor, done: true, error: "Ключ доступа не найден. Подключите систему заново." };

    const fail = async (message: string): Promise<CrmSyncResult> => {
      await supabaseAdmin.from("crm_connections").update({ last_error: message }).eq("id", connection.id);
      return { imported: 0, cursor: data.cursor, done: true, error: message };
    };

    let chunk;
    try {
      const creds = { baseUrl: stored.base_url, login: stored.login, secret: await decryptSecret(stored.secret_encrypted) };
      chunk = await fetchCrmChunk(data.provider, creds, data.cursor);
    } catch (cause) {
      return fail(failure(data.provider, cause));
    }

    // Одна и та же компания может прийти с разных страниц порции — в одном сохранении она должна быть один раз.
    const clients = uniqueClients(chunk.clients);
    for (let from = 0; from < clients.length; from += 500) {
      const records = clients.slice(from, from + 500).map((item) => ({ ...item, user_id: context.userId, source: data.provider }));
      const { error: saveError } = await context.supabase.from("clients").upsert(records, { onConflict: "user_id,name_key,inn" });
      if (saveError) {
        console.error(`[crm:${data.provider}] save`, saveError);
        return fail("Не удалось сохранить компании. Попробуйте ещё раз.");
      }
    }

    const total = (data.cursor === 0 ? 0 : connection.last_sync_count) + clients.length;
    const { error: updateError } = await supabaseAdmin
      .from("crm_connections")
      .update({ last_sync_count: total, last_error: "", ...(chunk.done ? { last_sync_at: new Date().toISOString() } : {}) })
      .eq("id", connection.id);
    if (updateError) throw updateError;
    return { imported: clients.length, cursor: chunk.cursor, done: chunk.done, error: "" };
  });
