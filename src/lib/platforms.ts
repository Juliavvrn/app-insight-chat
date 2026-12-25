// Площадки поиска. available=false — площадка есть в плане, но пока не отвечает серверу сервиса.
export type Platform = { id: string; title: string; available: boolean; note: string };

export const PLATFORMS: Platform[] = [
  { id: "b2b", title: "B2B-Center", available: true, note: "С названием заказчика" },
  { id: "tenderguru", title: "TenderGuru", available: true, note: "Сводная выдача гос. и коммерческих площадок, без названия заказчика" },
  { id: "onlinecontract", title: "Onlinecontract", available: true, note: "Без названия заказчика" },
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
  { id: "otc", title: "OTC.ru", available: false, note: "Площадка отклоняет автоматические запросы" },
  { id: "bidzaar", title: "Bidzaar", available: false, note: "Выдача доступна только в браузере" },
];

export const AVAILABLE_PLATFORM_IDS = PLATFORMS.filter((p) => p.available).map((p) => p.id);

export function platformTitle(id: string): string {
  return PLATFORMS.find((p) => p.id === id)?.title ?? id;
}
