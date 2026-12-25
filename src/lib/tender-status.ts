// Статусы работы с тендером. Значения совпадают с допустимыми в таблице tenders.
export const WORK_STATUSES = [
  { id: "new", title: "Новый" },
  { id: "review", title: "Изучаем" },
  { id: "participate", title: "Участвуем" },
  { id: "rejected", title: "Не подходит" },
] as const;

export type WorkStatus = (typeof WORK_STATUSES)[number]["id"];

export function isWorkStatus(value: string): value is WorkStatus {
  return WORK_STATUSES.some((status) => status.id === value);
}

export function workStatusTitle(value: string | null | undefined): string {
  return WORK_STATUSES.find((status) => status.id === value)?.title ?? "Новый";
}
