import { describe, expect, it } from "vitest";

import { cleanInn, companyKey } from "@/lib/company-name";
import { parseKeywords } from "@/lib/niches";
import { matchKeywords, parseRuDate, passesFilter, type FoundTender } from "@/lib/search-filter";
import { decodeCp1251, encodeCp1251Query } from "@/lib/sources/cp1251";
import { radTender } from "@/lib/sources/rad.server";
import { parseTenderGuruPage } from "@/lib/sources/tenderguru";

const tender = (over: Partial<FoundTender>): FoundTender => ({
  platform: "b2b", sourceId: "1", title: "Разработка сайта", customer: "", price: "", region: "",
  publishedAt: null, deadlineAt: null, url: "", status: "", description: "", searchTerm: "сайт", ...over,
});
const base = { dateFrom: null, activeOnly: false, excludeWords: [], now: new Date("2026-12-25T12:00:00+03:00") };

describe("сопоставление тендера с клиентом", () => {
  it("одна компания в разных написаниях даёт один ключ", () => {
    const key = companyKey("ООО «Ромашка»");
    expect(key).toBe("ромашка");
    expect(companyKey("Ромашка, ООО")).toBe(key);
    expect(companyKey('Общество с ограниченной ответственностью "РОМАШКА"')).toBe(key);
  });
  it("разные компании не совпадают", () => {
    expect(companyKey("АО ОЭС")).not.toBe(companyKey("АО ОЭК"));
  });
  it("ИНН принимается только из 10 или 12 цифр", () => {
    expect(cleanInn("7707 083 893")).toBe("7707083893");
    expect(cleanInn("12345")).toBe("");
  });
});

describe("отбор найденных закупок", () => {
  it("отсекает закупки, опубликованные раньше выбранной даты", () => {
    const filter = { ...base, dateFrom: "2026-12-20" };
    expect(passesFilter(tender({ publishedAt: parseRuDate("19.12.2026 23:59") }), filter)).toBe(false);
    expect(passesFilter(tender({ publishedAt: parseRuDate("20.12.2026 00:00") }), filter)).toBe(true);
  });
  it("«только актуальные» убирает закупки с истёкшим сроком подачи", () => {
    const filter = { ...base, activeOnly: true };
    expect(passesFilter(tender({ deadlineAt: parseRuDate("24.12.2026 10:00") }), filter)).toBe(false);
    expect(passesFilter(tender({ deadlineAt: parseRuDate("15.01.2027 15:00") }), filter)).toBe(true);
  });
  it("«только актуальные» убирает закупку, которую площадка пометила завершённой", () => {
    const done = radTender({ id: 1, purchaseObjectInfo: "Программное обеспечение", status: "contract_finished", requestEndGiveDateTime: null }, "по");
    const open = radTender({ id: 2, purchaseObjectInfo: "Программное обеспечение", status: "accept", requestEndGiveDateTime: "11.01.2027 09:00", customerShortName: '"ГБОУ ШКОЛА № 151"' }, "по");
    expect(passesFilter(done!, { ...base, activeOnly: true })).toBe(false);
    expect(passesFilter(done!, base)).toBe(true);
    expect(passesFilter(open!, { ...base, activeOnly: true })).toBe(true);
    expect(open!.customer).toBe("ГБОУ ШКОЛА № 151");
  });
  it("слова-исключения убирают закупку", () => {
    expect(passesFilter(tender({ title: "Разработка проектной документации" }), { ...base, excludeWords: ["проектной"] })).toBe(false);
  });
  it("находит ключевые слова с учётом окончаний", () => {
    expect(matchKeywords("Услуги по разработке сайта", ["разработка сайта", "чат-бот"])).toEqual(["разработка сайта"]);
  });
  it("разбирает список ключевых слов без повторов", () => {
    expect(parseKeywords("CRM, чат-бот\nCRM;  разработка  сайта")).toEqual(["CRM", "чат-бот", "разработка сайта"]);
  });
});

describe("TenderGuru", () => {
  it("кодирует и декодирует кириллицу windows-1251", () => {
    expect(encodeCp1251Query('"разработка сайта"')).toBe("%22%F0%E0%E7%F0%E0%E1%EE%F2%EA%E0+%F1%E0%E9%F2%E0%22");
    expect(decodeCp1251(new Uint8Array([0xd2, 0xe5, 0xed, 0xe4, 0xe5, 0xf0, 0x20, 0xb9, 0x31]))).toBe("Тендер №1");
  });
  it("разбирает карточку из выдачи", () => {
    const html = `<table><tr><td style='x' id='id99316029' ><div><meta itemprop='startDate' content='2026-12-24T08:05:00'><a href="https://www.tenderguru.ru/tender/99316029" class=tender_link><span itemprop='name'>Разработка сайта</span></a><span itemprop='addressRegion'><a href='x'>Москва</a></span><meta itemprop="endDate" content="2027-01-12T00:00:00"></div></td></tr></table>`;
    const [row] = parseTenderGuruPage(html, "сайт");
    expect(row).toMatchObject({ sourceId: "99316029", title: "Разработка сайта", region: "Москва", publishedAt: "2026-12-24T05:05:00.000Z" });
  });
});

describe("загрузка клиентов из файла", () => {
  it("находит столбцы по заголовкам и убирает повторы", async () => {
    const { mapClientRows } = await import("@/lib/client-import");
    const { clients, error } = mapClientRows([
      ["Компания", "ИНН", "Телефон", "Ответственный"],
      ["ООО Ромашка", "7707083893", "+7 495 000-00-00", "Иванова"],
      ["Ромашка, ООО", "7707083893", "", ""],
      ["", "", "", ""],
    ]);
    expect(error).toBeNull();
    expect(clients).toEqual([
      { name: "ООО Ромашка", name_key: "ромашка", inn: "7707083893", contact_name: "", phone: "+7 495 000-00-00", email: "", manager: "Иванова" },
    ]);
  });
  it("сообщает, если нет столбца с названием", async () => {
    const { mapClientRows } = await import("@/lib/client-import");
    expect(mapClientRows([["Телефон"], ["123"]]).error).toContain("не найден столбец");
  });
});

describe("реквизиты заказчика из карточки B2B-Center", () => {
  it("находит полное название, ИНН и адрес организатора", async () => {
    const { parseB2bDetails } = await import("@/lib/sources/b2b-detail");
    const html = String.raw`"2026-12-25T14:03:52+03:00",188270,"Акционерный коммерческий банк \" АК БАРС\"(публичное акционерное общество)","1653001805","165601001","13001745","1021600000124","420066, Россия, г. Казань, Декабристов, 1","market\u002Ftrade"`;
    expect(parseB2bDetails(html)).toEqual({
      customerFullName: 'Акционерный коммерческий банк " АК БАРС"(публичное акционерное общество)',
      customerInn: "1653001805",
      customerAddress: "420066, Россия, г. Казань, Декабристов, 1",
    });
  });
  it("не выдумывает ИНН, если реквизитов в карточке нет", async () => {
    const { parseB2bDetails } = await import("@/lib/sources/b2b-detail");
    expect(parseB2bDetails("<html>Доступно зарегистрированным пользователям 1234567890</html>")).toBeNull();
  });
});
