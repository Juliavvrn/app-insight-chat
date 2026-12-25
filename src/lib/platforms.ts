// Площадки поиска. available=false — площадка есть в плане, но пока не отвечает серверу сервиса.
export type Platform = { id: string; title: string; available: boolean; note: string };

export const PLATFORMS: Platform[] = [
  { id: "b2b", title: "B2B-Center", available: true, note: "С названием заказчика" },
  { id: "tenderguru", title: "TenderGuru", available: true, note: "Сводная выдача гос. и коммерческих площадок, без названия заказчика" },
  { id: "onlinecontract", title: "Onlinecontract", available: true, note: "Без названия заказчика" },
  { id: "rad", title: "РАД (Российский аукционный дом)", available: true, note: "44-ФЗ и 223-ФЗ, с названием заказчика" },
  { id: "mall", title: "ЭТП МОЛЛ", available: true, note: "Коммерческие закупки, заказчик указан не всегда" },
  { id: "eis", title: "ЕИС (zakupki.gov.ru)", available: false, note: "Нужен сервер в России" },
  { id: "rts", title: "РТС-Тендер", available: false, note: "Нужен сервер в России" },
  { id: "sber", title: "Сбербанк-АСТ", available: false, note: "Нужен сервер в России" },
  { id: "roseltorg", title: "Росэлторг", available: false, note: "Нужен сервер в России" },
  { id: "gpb", title: "ЭТП ГПБ", available: false, note: "Нужен сервер в России" },
  { id: "tek", title: "ТЭК-Торг", available: false, note: "Нужен сервер в России" },
  { id: "fabrikant", title: "Фабрикант", available: false, note: "Нужен сервер в России" },
  { id: "zakazrf", title: "ЗаказРФ", available: false, note: "Нужен сервер в России" },
  { id: "sberb2b", title: "SberB2B", available: false, note: "Нужен сервер в России" },
  { id: "tenderpro", title: "ТендерПро", available: false, note: "Нужен сервер в России" },
  { id: "etprf", title: "ЭТПРФ", available: false, note: "Нужен сервер в России" },
  { id: "otc", title: "OTC.ru", available: false, note: "Площадка отклоняет автоматические запросы" },
  { id: "bidzaar", title: "Bidzaar", available: false, note: "Выдача доступна только в браузере" },
  { id: "electra", title: "ТЗС Электра", available: false, note: "Площадка отклоняет автоматические запросы" },
  { id: "zakupai", title: "Закупай", available: false, note: "Поиск доступен только после входа в кабинет" },
];

export const AVAILABLE_PLATFORM_IDS = PLATFORMS.filter((p) => p.available).map((p) => p.id);

// Площадки, с карточки которых можно дочитать ИНН и реквизиты заказчика.
export const DETAIL_PLATFORM_IDS = ["b2b"];

export function platformTitle(id: string): string {
  return PLATFORMS.find((p) => p.id === id)?.title ?? id;
}
