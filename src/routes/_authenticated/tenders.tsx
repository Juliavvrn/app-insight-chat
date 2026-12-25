import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { Bookmark, Download, ExternalLink, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { PageError, PageNotFound } from "@/components/page-states";
import { Pager } from "@/components/pager";
import { FavoriteButton, StatusSelect } from "@/components/tender-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllTenders, MAX_SAVED_SEARCHES, savedSearchesQuery, tendersQuery } from "@/lib/data-queries";
import { downloadBlob } from "@/lib/download";
import { formatDate } from "@/lib/format";
import { MAX_KEYWORDS, NICHES, parseKeywords } from "@/lib/niches";
import { AVAILABLE_PLATFORM_IDS, PLATFORMS, platformTitle } from "@/lib/platforms";
import { WORK_STATUSES, workStatusTitle } from "@/lib/tender-status";
import { runTenderSearch, type PlatformReport } from "@/lib/tenders.functions";

const searchSchema = z.object({
  q: z.string().optional(),
  platform: z.string().optional(),
  status: z.string().optional(),
  fav: z.boolean().optional(),
  page: z.number().default(1).catch(1),
});

export const Route = createFileRoute("/_authenticated/tenders")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({
    q: search.q ?? "",
    platform: search.platform ?? "",
    status: search.status ?? "",
    favorite: search.fav === true,
    page: Math.max(1, search.page),
  }),
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(tendersQuery(deps)),
      context.queryClient.ensureQueryData(savedSearchesQuery),
    ]),
  head: () => ({ meta: [{ title: "Тендеры — ITender" }, { name: "description", content: "Тендеры в личном кабинете ITender." }, { property: "og:title", content: "Тендеры — ITender" }, { property: "og:description", content: "Тендеры в личном кабинете ITender." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: TendersPage,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

function TendersPage() {
  return (
    <div className="space-y-6">
      <SearchPanel />
      <TenderTable />
    </div>
  );
}

function SearchPanel() {
  const queryClient = useQueryClient();
  const search = useServerFn(runTenderSearch);
  const [platforms, setPlatforms] = useState<string[]>(AVAILABLE_PLATFORM_IDS);
  const [niche, setNiche] = useState("");
  const [keywordsText, setKeywordsText] = useState("");
  const [excludeText, setExcludeText] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [activeOnly, setActiveOnly] = useState(true);
  const [reports, setReports] = useState<PlatformReport[]>([]);

  const { data: saved } = useSuspenseQuery(savedSearchesQuery);
  const [saveName, setSaveName] = useState("");

  const keywords = parseKeywords(keywordsText);

  // Сохранённый поиск запоминает условия; площадки, которые перестали отвечать, при загрузке пропускаются.
  const save = useMutation({
    mutationFn: async () => {
      const name = saveName.trim();
      if (!name) throw new Error("Дайте поиску название");
      if (platforms.length === 0) throw new Error("Выберите хотя бы одну площадку");
      if (keywords.length === 0) throw new Error("Укажите ключевые слова или выберите нишу");
      if (keywords.length > MAX_KEYWORDS) throw new Error(`За один поиск можно указать до ${MAX_KEYWORDS} ключевых слов`);
      const exists = saved.some((item) => item.name === name);
      if (!exists && saved.length >= MAX_SAVED_SEARCHES) throw new Error(`Можно сохранить до ${MAX_SAVED_SEARCHES} поисков. Удалите ненужный.`);
      const { error } = await supabase.from("saved_searches").upsert(
        { name, platforms, keywords, exclude_words: parseKeywords(excludeText).slice(0, 30), niche, active_only: activeOnly },
        { onConflict: "user_id,name" },
      );
      if (error) throw new Error("Не удалось сохранить поиск");
      return exists;
    },
    onSuccess: async (exists) => {
      toast.success(exists ? "Поиск обновлён" : "Поиск сохранён");
      setSaveName("");
      await queryClient.invalidateQueries({ queryKey: ["saved-searches"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Не удалось сохранить поиск"),
  });

  const removeSaved = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("saved_searches").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["saved-searches"] }),
    onError: () => toast.error("Не удалось удалить поиск"),
  });

  function applySaved(item: (typeof saved)[number]) {
    setPlatforms(item.platforms.filter((id) => AVAILABLE_PLATFORM_IDS.includes(id)));
    setNiche(NICHES.some((entry) => entry.id === item.niche) ? item.niche : "");
    setKeywordsText(item.keywords.join("\n"));
    setExcludeText(item.exclude_words.join(", "));
    setActiveOnly(item.active_only);
    setSaveName(item.name);
    toast.info(`Условия поиска «${item.name}» подставлены. Нажмите «Найти тендеры».`);
  }

  const run = useMutation({
    mutationFn: search,
    onSuccess: async ({ reports: result }) => {
      setReports(result);
      const added = result.reduce((sum, report) => sum + report.added, 0);
      toast.success(added > 0 ? `Добавлено новых тендеров: ${added}` : "Новых тендеров не найдено");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["tenders"] }),
        queryClient.invalidateQueries({ queryKey: ["matches"] }),
      ]);
    },
    onError: () => toast.error("Поиск не удался. Попробуйте ещё раз."),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (platforms.length === 0) return void toast.error("Выберите хотя бы одну площадку");
    if (keywords.length === 0) return void toast.error("Укажите ключевые слова или выберите нишу");
    if (keywords.length > MAX_KEYWORDS) return void toast.error(`За один поиск можно указать до ${MAX_KEYWORDS} ключевых слов`);
    run.mutate({
      data: {
        platforms,
        keywords,
        excludeWords: parseKeywords(excludeText),
        dateFrom: dateFrom || null,
        activeOnly,
        niche: NICHES.find((item) => item.id === niche)?.title ?? "",
      },
    });
  }

  return (
    <form onSubmit={submit} className="rounded-2xl bg-card shadow-soft p-5">
      <h1 className="text-xl font-semibold text-foreground">Поиск тендеров</h1>
      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <fieldset>
          <legend className="text-sm font-medium text-foreground">Площадки</legend>
          <div className="mt-2 grid gap-x-4 gap-y-2 sm:grid-cols-2">
            {PLATFORMS.map((platform) => (
              <label
                key={platform.id}
                className={`flex items-start gap-2 text-sm ${platform.available ? "text-foreground" : "text-muted-foreground"}`}
              >
                <Checkbox
                  className="mt-0.5"
                  disabled={!platform.available}
                  checked={platforms.includes(platform.id)}
                  onCheckedChange={(checked) =>
                    setPlatforms((current) =>
                      checked === true ? [...current, platform.id] : current.filter((id) => id !== platform.id),
                    )
                  }
                />
                <span className="min-w-0">
                  {platform.title}
                  <span className="block text-xs text-muted-foreground">{platform.note}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="niche">Ниша</Label>
              <Select
                value={niche}
                onValueChange={(value) => {
                  setNiche(value);
                  setKeywordsText((NICHES.find((item) => item.id === value)?.keywords ?? []).join("\n"));
                }}
              >
                <SelectTrigger id="niche">
                  <SelectValue placeholder="Выберите отрасль" />
                </SelectTrigger>
                <SelectContent>
                  {NICHES.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dateFrom">Опубликованы с</Label>
              <Input id="dateFrom" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="keywords">
              Ключевые слова{" "}
              <span className={keywords.length > MAX_KEYWORDS ? "text-destructive" : "text-muted-foreground"}>
                ({keywords.length} из {MAX_KEYWORDS})
              </span>
            </Label>
            <Textarea
              id="keywords"
              rows={5}
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              placeholder="По одному на строку или через запятую"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="exclude">Слова-исключения</Label>
            <Input id="exclude" value={excludeText} onChange={(e) => setExcludeText(e.target.value)} placeholder="Например: аренда, утилизация" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={activeOnly} onCheckedChange={(checked) => setActiveOnly(checked === true)} />
              Только с открытым приёмом заявок
            </label>
            <Button type="submit" disabled={run.isPending}>
              <Search />
              {run.isPending ? "Идёт поиск…" : "Найти тендеры"}
            </Button>
          </div>
        </div>
      </div>

      <div className="mt-5 border-t border-border pt-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="saveName">Сохранить эти условия как</Label>
            <Input
              id="saveName"
              className="w-64"
              maxLength={80}
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="Например: ИТ-закупки банков"
            />
          </div>
          <Button type="button" variant="outline" disabled={save.isPending} onClick={() => save.mutate()}>
            <Bookmark />
            Сохранить поиск
          </Button>
        </div>
        {saved.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Сохранённые поиски">
            {saved.map((item) => (
              <li key={item.id} className="flex items-center rounded-md border border-border bg-background text-sm">
                <button type="button" className="px-3 py-1.5 font-medium text-foreground hover:text-primary" onClick={() => applySaved(item)}>
                  {item.name}
                </button>
                <button
                  type="button"
                  aria-label={`Удалить поиск «${item.name}»`}
                  className="border-l border-border px-2 py-1.5 text-muted-foreground hover:text-destructive"
                  disabled={removeSaved.isPending}
                  onClick={() => removeSaved.mutate(item.id)}
                >
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {run.isPending && (
        <p className="mt-4 text-sm text-muted-foreground">Опрашиваем площадки. Обычно это занимает до минуты.</p>
      )}
      {reports.length > 0 && !run.isPending && (
        <ul className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
          {reports.map((report) => (
            <li key={report.platform}>
              <span className="font-medium text-foreground">{platformTitle(report.platform)}:</span> найдено {report.found},
              подошло под условия {report.saved}, новых {report.added}
              {report.errors.length > 0 && (
                <span className="block text-xs text-muted-foreground">{report.errors.join("; ")}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

function TenderTable() {
  const filter = Route.useLoaderDeps();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(tendersQuery(filter));
  const [text, setText] = useState(filter.q);
  const [exporting, setExporting] = useState(false);

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tenders").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["tenders"] }),
        queryClient.invalidateQueries({ queryKey: ["matches"] }),
      ]),
    onError: () => toast.error("Не удалось удалить тендер"),
  });

  async function exportExcel() {
    setExporting(true);
    try {
      const rows = await fetchAllTenders(filter);
      if (rows.length === 0) return void toast.error("Нет тендеров для выгрузки");
      const { default: writeXlsxFile } = await import("write-excel-file/browser");
      const head = [
        "Площадка", "Номер", "Название", "Заказчик", "ИНН заказчика", "Контактное лицо", "Цена", "Регион", "Опубликован",
        "Приём заявок до", "Ниша", "Ключевые слова", "Статус", "Избранное", "Заметка", "Ссылка",
      ];
      const sheet = [
        head.map((value) => ({ value, fontWeight: "bold" as const })),
        ...rows.map((row) =>
          [
            platformTitle(row.platform), row.source_id, row.title, row.customer, row.customer_inn, row.contact_name, row.price,
            row.region, formatDate(row.published_at, true), formatDate(row.deadline_at, true), row.niche,
            row.matched_keywords.join("; "), workStatusTitle(row.work_status), row.is_favorite ? "Да" : "", row.note, row.url,
          ].map((value) => ({ value })),
        ),
      ];
      const widths = [18, 14, 70, 32, 16, 28, 18, 22, 18, 18, 24, 30, 14, 12, 40, 50];
      const blob = await writeXlsxFile(sheet, { sheet: "Тендеры", columns: widths.map((width) => ({ width })), stickyRowsCount: 1 }).toBlob();
      downloadBlob(blob, `tenders-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (error) {
      console.error(error);
      toast.error("Не удалось сформировать файл");
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="rounded-2xl bg-card shadow-soft">
      <div className="flex flex-wrap items-end gap-3 border-b border-border p-4">
        <div className="mr-auto">
          <h2 className="text-lg font-semibold text-foreground">Найденные тендеры</h2>
          <p className="text-sm text-muted-foreground">Всего: {data.total}</p>
        </div>
        <form
          className="flex w-full min-w-0 gap-2 sm:w-auto"
          onSubmit={(event) => {
            event.preventDefault();
            void navigate({ to: ".", search: (prev) => ({ ...prev, q: text.trim() || undefined, page: 1 }) });
          }}
        >
          <Input
            aria-label="Поиск по названию или заказчику"
            placeholder="Название или заказчик"
            className="min-w-0 flex-1 sm:w-56 sm:flex-none"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Button type="submit" variant="outline">
            Найти в списке
          </Button>
        </form>
        <Select
          value={filter.platform || "all"}
          onValueChange={(value) =>
            void navigate({ to: ".", search: (prev) => ({ ...prev, platform: value === "all" ? undefined : value, page: 1 }) })
          }
        >
          <SelectTrigger className="w-48" aria-label="Площадка">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Все площадки</SelectItem>
            {PLATFORMS.filter((platform) => platform.available).map((platform) => (
              <SelectItem key={platform.id} value={platform.id}>
                {platform.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={filter.status || "all"}
          onValueChange={(value) =>
            void navigate({ to: ".", search: (prev) => ({ ...prev, status: value === "all" ? undefined : value, page: 1 }) })
          }
        >
          <SelectTrigger className="w-40" aria-label="Статус">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Все статусы</SelectItem>
            {WORK_STATUSES.map((status) => (
              <SelectItem key={status.id} value={status.id}>
                {status.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="flex h-9 items-center gap-2 text-sm">
          <Checkbox
            checked={filter.favorite}
            onCheckedChange={(checked) =>
              void navigate({ to: ".", search: (prev) => ({ ...prev, fav: checked === true ? true : undefined, page: 1 }) })
            }
          />
          Только избранное
        </label>
        <Button onClick={() => void exportExcel()} disabled={exporting}>
          <Download />
          {exporting ? "Готовим файл…" : "Выгрузить в Excel"}
        </Button>
      </div>

      {data.rows.length === 0 ? (
        <p className="p-10 text-center text-sm text-muted-foreground">
          {filter.q || filter.platform || filter.status || filter.favorite
            ? "По этим условиям в списке ничего нет."
            : "Список пока пуст. Выберите нишу или введите ключевые слова и нажмите «Найти тендеры»."}
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10" />
              <TableHead className="min-w-80">Тендер</TableHead>
              <TableHead>Заказчик</TableHead>
              <TableHead>Цена</TableHead>
              <TableHead>Опубликован</TableHead>
              <TableHead>Заявки до</TableHead>
              <TableHead>Статус</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <FavoriteButton id={row.id} favorite={row.is_favorite} />
                </TableCell>
                <TableCell className="whitespace-normal">
                  <Link
                    to="/tenders/$tenderId"
                    params={{ tenderId: row.id }}
                    className="font-medium text-foreground hover:text-primary hover:underline"
                  >
                    {row.title}
                  </Link>
                  {row.url && (
                    <a href={row.url} target="_blank" rel="noreferrer" aria-label="Открыть на площадке" className="ml-1 inline-block align-middle">
                      <ExternalLink className="size-3.5 text-muted-foreground hover:text-primary" />
                    </a>
                  )}
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <Badge variant="secondary">{platformTitle(row.platform)}</Badge>
                    {row.region && <span>{row.region}</span>}
                    {row.matched_keywords.slice(0, 3).map((keyword) => (
                      <span key={keyword} className="rounded bg-highlight-soft px-1.5 py-0.5 text-highlight-foreground">
                        {keyword}
                      </span>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="whitespace-normal">
                  {row.customer || <span className="text-muted-foreground">не указан</span>}
                  {row.customer_inn && <span className="block text-xs text-muted-foreground">ИНН {row.customer_inn}</span>}
                </TableCell>
                <TableCell className="whitespace-nowrap">{row.price || "—"}</TableCell>
                <TableCell className="whitespace-nowrap">{formatDate(row.published_at)}</TableCell>
                <TableCell className="whitespace-nowrap">{formatDate(row.deadline_at, true)}</TableCell>
                <TableCell>
                  <StatusSelect id={row.id} status={row.work_status} />
                </TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon-sm" aria-label="Удалить тендер" disabled={remove.isPending} onClick={() => remove.mutate(row.id)}>
                    <Trash2 />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <div className="p-4">
        <Pager page={filter.page} total={data.total} onPage={(page) => void navigate({ to: ".", search: (prev) => ({ ...prev, page }) })} />
      </div>
    </section>
  );
}
