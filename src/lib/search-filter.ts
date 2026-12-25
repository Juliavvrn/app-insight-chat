// Общие правила отбора найденных закупок: дата публикации, актуальность, слова-исключения.
export type FoundTender = {
  platform: string;
  sourceId: string;
  title: string;
  customer: string;
  price: string;
  region: string;
  publishedAt: string | null;
  deadlineAt: string | null;
  url: string;
  status: string;
  description: string;
  searchTerm: string;
  customerFullName?: string;
  contactName?: string; // ответственное лицо заказчика, если площадка его показывает
  closed?: boolean; // площадка сообщила, что приём заявок завершён
};

export type SearchFilter = {
  dateFrom: string | null; // ГГГГ-ММ-ДД, по московскому времени
  activeOnly: boolean;
  excludeWords: string[];
  now: Date;
};

export function passesFilter(tender: FoundTender, filter: SearchFilter): boolean {
  if (filter.dateFrom && tender.publishedAt) {
    const from = new Date(`${filter.dateFrom}T00:00:00+03:00`).getTime();
    if (new Date(tender.publishedAt).getTime() < from) return false;
  }
  if (filter.activeOnly && tender.closed) return false;
  if (filter.activeOnly && tender.deadlineAt) {
    if (new Date(tender.deadlineAt).getTime() < filter.now.getTime()) return false;
  }
  const text = `${tender.title} ${tender.description}`.toLowerCase();
  return !filter.excludeWords.some((word) => word.trim() !== "" && text.includes(word.trim().toLowerCase()));
}

// Ключевое слово считается найденным, если основа каждого его слова есть в тексте.
export function matchKeywords(text: string, keywords: string[]): string[] {
  const hay = text.toLowerCase().replace(/ё/g, "е");
  return keywords.filter((keyword) => {
    const words = keyword.toLowerCase().replace(/ё/g, "е").split(/[^a-zа-я0-9]+/).filter(Boolean);
    return words.length > 0 && words.every((word) => hay.includes(word.length > 5 ? word.slice(0, word.length - 2) : word));
  });
}

// «25.12.2026 12:53» или «25.12.2026» (московское время) → ISO.
export function parseRuDate(value: string | null | undefined): string | null {
  const match = /(\d{2})\.(\d{2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(value ?? "");
  if (!match) return null;
  const [, day, month, year, hour = "00", minute = "00"] = match;
  const date = new Date(`${year}-${month}-${day}T${hour.padStart(2, "0")}:${minute}:00+03:00`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

// ISO без часового пояса считаем московским временем.
export function parseIsoMoscow(value: string | null | undefined): string | null {
  if (!value) return null;
  const withZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}+03:00`;
  const date = new Date(withZone);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
