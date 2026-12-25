import { describe, expect, it } from "vitest";

import { amoBase, bitrixWebhook, mapAmo, mapBitrix, mapOnec, onecBase, safeHttpsUrl } from "@/lib/crm/parse";
import { profileError, type ProfileForm } from "@/lib/profile";

describe("адрес подключения CRM", () => {
  it("пускает только https-адрес с доменным именем", () => {
    expect(safeHttpsUrl("crm.example.ru/base")?.href).toBe("https://crm.example.ru/base");
    for (const bad of ["http://crm.example.ru", "https://127.0.0.1/x", "https://localhost/x", "https://[::1]/x", "https://2130706433/", "https://user:pass@crm.example.ru", "https://server.local/base", "https://localhost./x", "https://server.local./base", ""]) {
      expect(safeHttpsUrl(bad)).toBeNull();
    }
  });
  it("вебхук Битрикс24 принимается только в своём виде", () => {
    expect(bitrixWebhook("https://acme.bitrix24.ru/rest/1/abc123xyz/crm.company.list")?.url).toBe("https://acme.bitrix24.ru/rest/1/abc123xyz/");
    expect(bitrixWebhook("https://acme.bitrix24.ru/crm/")).toBeNull();
  });
  it("amoCRM — только адрес аккаунта amoCRM", () => {
    expect(amoBase("acme.amocrm.ru")?.url).toBe("https://acme.amocrm.ru");
    expect(amoBase("https://evil.example.com/acme.amocrm.ru")).toBeNull();
  });
  it("адрес базы 1С дополняется путём к интерфейсу данных", () => {
    expect(onecBase("https://1c.acme.ru/buh/")?.url).toBe("https://1c.acme.ru/buh/odata/standard.odata");
    expect(onecBase("https://1c.acme.ru/buh/odata/standard.odata/Catalog_X")?.url).toBe("https://1c.acme.ru/buh/odata/standard.odata");
  });
});

describe("компании из CRM", () => {
  it("Битрикс24: ИНН из реквизитов, контакт и ответственный", () => {
    const clients = mapBitrix(
      [{ ID: "7", TITLE: "ООО «Ромашка»", PHONE: [{ VALUE: "+7 495 000-00-00" }], EMAIL: [{ VALUE: "info@romashka.ru" }], ASSIGNED_BY_ID: "3" }, { ID: "8", TITLE: "ООО" }],
      [{ ENTITY_ID: "7", RQ_INN: "7707083893" }],
      [{ ID: "70", NAME: "Анна", LAST_NAME: "Петрова", COMPANY_ID: "7" }],
      [{ ID: "3", NAME: "Олег", LAST_NAME: "Сидоров" }],
    );
    expect(clients).toEqual([
      { name: "ООО «Ромашка»", name_key: "ромашка", inn: "7707083893", contact_name: "Анна Петрова", phone: "+7 495 000-00-00", email: "info@romashka.ru", manager: "Олег Сидоров" },
    ]);
  });
  it("amoCRM: ИНН берётся из поля «ИНН», а не из похожих названий", () => {
    const [client] = mapAmo(
      [{
        id: 11, name: "АО Вектор", responsible_user_id: 5,
        custom_fields_values: [
          { field_name: "Инновации", field_code: null, values: [{ value: "1111111111" }] },
          { field_name: "ИНН", field_code: null, values: [{ value: "5009000000" }] },
          { field_name: "Телефон", field_code: "PHONE", values: [{ value: "88001234567" }] },
        ],
        _embedded: { contacts: [{ id: 42 }] },
      }],
      [{ id: 42, name: "Иван Ильин" }],
      [{ id: 5, name: "Мария" }],
    );
    expect(client).toMatchObject({ name_key: "вектор", inn: "5009000000", phone: "88001234567", contact_name: "Иван Ильин", manager: "Мария" });
  });
  it("1С: папки и помеченные на удаление не загружаются, повторы склеиваются", () => {
    const clients = mapOnec([
      { Description: "Покупатели", IsFolder: true },
      { Description: "Старый", DeletionMark: true, IsFolder: false },
      { Description: "Альфа ООО", ИНН: "7701000000", IsFolder: false, КонтактнаяИнформация: [{ Тип: "Телефон", Представление: "+7 900 111-22-33" }, { Тип: "АдресЭлектроннойПочты", Представление: "a@alfa.ru" }] },
      { Description: "ООО Альфа", ИНН: "7701000000", IsFolder: false },
    ]);
    expect(clients).toHaveLength(1);
    expect(clients[0]).toMatchObject({ name: "Альфа ООО", inn: "7701000000", phone: "+7 900 111-22-33", email: "a@alfa.ru" });
  });
});

describe("профиль", () => {
  const form = (over: Partial<ProfileForm>): ProfileForm => ({
    account_type: "company", full_name: "", company_name: "", inn: "", kpp: "", ogrn: "", legal_address: "", phone: "", job_title: "", ...over,
  });
  it("компании нужно название и ИНН из 10 цифр", () => {
    expect(profileError(form({}))).toMatch(/название компании/);
    expect(profileError(form({ company_name: "ООО Ромашка", inn: "770708389312" }))).toMatch(/10 цифр/);
    expect(profileError(form({ company_name: "ООО Ромашка", inn: "7707083893" }))).toBeNull();
  });
  it("ИП и частному лицу нужно ФИО и ИНН из 12 цифр", () => {
    expect(profileError(form({ account_type: "entrepreneur" }))).toMatch(/фамилию/);
    expect(profileError(form({ account_type: "entrepreneur", full_name: "Иванов Иван", inn: "7707083893" }))).toMatch(/12 цифр/);
    expect(profileError(form({ account_type: "individual", full_name: "Иванов Иван", inn: "770708389312" }))).toBeNull();
  });
});
