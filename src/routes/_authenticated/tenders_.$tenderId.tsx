import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ExternalLink, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { PageError, PageNotFound } from "@/components/page-states";
import { FavoriteButton, StatusSelect, useTenderUpdate } from "@/components/tender-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { tenderMatchesQuery, tenderQuery } from "@/lib/data-queries";
import { formatDate } from "@/lib/format";
import { DETAIL_PLATFORM_IDS, platformTitle } from "@/lib/platforms";
import { loadTenderDetails, summarizeTenderCard, type SummaryStatus } from "@/lib/tenders.functions";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/_authenticated/tenders_/$tenderId")({
  loader: async ({ context, params }) => {
    if (!UUID.test(params.tenderId)) throw notFound();
    await Promise.all([
      context.queryClient.ensureQueryData(tenderQuery(params.tenderId)),
      context.queryClient.ensureQueryData(tenderMatchesQuery(params.tenderId)),
    ]);
  },
  head: () => ({ meta: [{ title: "Карточка тендера — ITender" }, { name: "description", content: "Карточка тендера в личном кабинете ITender." }, { property: "og:title", content: "Карточка тендера — ITender" }, { property: "og:description", content: "Карточка тендера в личном кабинете ITender." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: TenderCard,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

const SUMMARY_PROBLEMS: Partial<Record<SummaryStatus, string>> = {
  unsupported: "Для этой площадки краткое изложение пока недоступно.",
  not_found: "Тендер не найден.",
  no_text: "Площадка не показала описание закупки.",
  source_failed: "Площадка не ответила. Попробуйте позже.",
  credits: "Закончился запас запросов к ИИ. Пополните баланс и попробуйте снова.",
  busy: "Сейчас слишком много запросов. Попробуйте через минуту.",
  failed: "Не удалось подготовить изложение. Попробуйте ещё раз.",
};

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground">{value || "—"}</dd>
    </div>
  );
}

function TenderCard() {
  const { tenderId } = Route.useParams();
  const queryClient = useQueryClient();
  const { data: tender } = useSuspenseQuery(tenderQuery(tenderId));
  const { data: matches } = useSuspenseQuery(tenderMatchesQuery(tenderId));
  const update = useTenderUpdate();
  const [note, setNote] = useState(tender.note);

  const canLoadDetails = DETAIL_PLATFORM_IDS.includes(tender.platform);
  const loadDetails = useServerFn(loadTenderDetails);
  const details = useMutation({
    mutationFn: loadDetails,
    onSuccess: async ({ status }) => {
      if (status === "failed") toast.error("Площадка не ответила. Попробуйте позже.");
      if (status === "empty") toast.info("Площадка не показала реквизиты заказчика.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["tenders"] }),
        queryClient.invalidateQueries({ queryKey: ["matches"] }),
      ]);
    },
    onError: () => toast.error("Не удалось получить сведения с площадки"),
  });

  const summarize = useServerFn(summarizeTenderCard);
  const summary = useMutation({
    mutationFn: summarize,
    onSuccess: async ({ status }) => {
      const problem = SUMMARY_PROBLEMS[status];
      if (problem) toast.error(problem);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["tenders"] }),
        queryClient.invalidateQueries({ queryKey: ["matches"] }),
      ]);
    },
    onError: () => toast.error("Не удалось подготовить изложение. Попробуйте ещё раз."),
  });

  // При первом открытии карточки один раз дочитываем реквизиты заказчика с площадки.
  const requested = useRef(false);
  const mutateDetails = details.mutate;
  useEffect(() => {
    if (!canLoadDetails || tender.details_loaded_at || requested.current) return;
    requested.current = true;
    mutateDetails({ data: { id: tender.id } });
  }, [canLoadDetails, tender.details_loaded_at, tender.id, mutateDetails]);

  return (
    <div className="space-y-5">
      <Link to="/tenders" search={{ page: 1 }} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="size-4" />
        Ко всем тендерам
      </Link>

      <header className="rounded-2xl bg-card shadow-soft p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="secondary">{platformTitle(tender.platform)}</Badge>
          <span>№ {tender.source_id}</span>
          {tender.status && <span>{tender.status}</span>}
        </div>
        <h1 className="mt-2 text-xl font-semibold text-foreground">{tender.title}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <StatusSelect id={tender.id} status={tender.work_status} className="h-9 w-40" />
          <FavoriteButton id={tender.id} favorite={tender.is_favorite} />
          {tender.url && (
            <Button asChild variant="outline" size="sm">
              <a href={tender.url} target="_blank" rel="noreferrer">
                <ExternalLink />
                Открыть на площадке
              </a>
            </Button>
          )}
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <section className="rounded-2xl bg-card shadow-soft p-5">
            <h2 className="text-base font-semibold text-foreground">Закупка</h2>
            <dl className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field label="Цена" value={tender.price} />
              <Field label="Регион" value={tender.region} />
              <Field label="Опубликован" value={tender.published_at ? formatDate(tender.published_at, true) : ""} />
              <Field label="Приём заявок до" value={tender.deadline_at ? formatDate(tender.deadline_at, true) : ""} />
              <Field label="Ниша" value={tender.niche} />
              <Field label="Найден по словам" value={tender.matched_keywords.join(", ")} />
            </dl>
            {tender.description && tender.description !== tender.title && (
              <p className="mt-4 text-sm text-muted-foreground">{tender.description}</p>
            )}
          </section>

          {canLoadDetails && (
            <section className="rounded-2xl bg-card shadow-soft p-5" aria-label="Кратко о закупке">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-foreground">Кратко о закупке</h2>
                <Button variant="outline" size="sm" disabled={summary.isPending} onClick={() => summary.mutate({ data: { id: tender.id } })}>
                  <Sparkles />
                  {summary.isPending ? "Готовим изложение…" : tender.summary ? "Подготовить заново" : "Подготовить изложение"}
                </Button>
              </div>
              {tender.summary ? (
                <>
                  <p className="mt-3 whitespace-pre-line text-sm text-foreground">{tender.summary}</p>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Составлено ИИ по открытой карточке площадки{tender.summary_at ? ` ${formatDate(tender.summary_at, true)}` : ""}.
                    Документы закупки площадка показывает только после входа — сверяйте условия с ними.
                  </p>
                </>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  ИИ прочитает открытую карточку закупки на площадке и коротко перечислит, что закупают, сроки и условия.
                </p>
              )}
            </section>
          )}

          <section className="rounded-2xl bg-card shadow-soft p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-foreground">Заказчик</h2>
              {canLoadDetails && (
                <Button variant="outline" size="sm" disabled={details.isPending} onClick={() => details.mutate({ data: { id: tender.id } })}>
                  <RefreshCw className={details.isPending ? "animate-spin" : ""} />
                  {details.isPending ? "Получаем сведения…" : "Обновить с площадки"}
                </Button>
              )}
            </div>
            <dl className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field label="Название" value={tender.customer} />
              <Field label="ИНН" value={tender.customer_inn} />
              <div className="sm:col-span-2">
                <Field label="Полное название" value={tender.customer_full_name} />
              </div>
              <div className="sm:col-span-2">
                <Field label="Адрес" value={tender.customer_address} />
              </div>
              <Field label="Контактное лицо" value={tender.contact_name} />
              <Field label="Телефон и почта" value={[tender.contact_phone, tender.contact_email].filter(Boolean).join(", ")} />
            </dl>
            <p className="mt-4 text-xs text-muted-foreground">
              {canLoadDetails
                ? tender.details_loaded_at
                  ? `Сведения с площадки получены ${formatDate(tender.details_loaded_at, true)}.`
                  : "Сведения с площадки ещё не получены."
                : "Для этой площадки показано только то, что она отдаёт в результатах поиска."}
            </p>
          </section>
        </div>

        <div className="space-y-5">
          <section className="rounded-2xl border border-border bg-highlight-soft p-5">
            <h2 className="text-base font-semibold text-foreground">Действующий клиент</h2>
            {matches.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">Среди ваших клиентов заказчик не найден.</p>
            ) : (
              <ul className="mt-3 space-y-4">
                {matches.map((match) => (
                  <li key={match.client_id} className="text-sm">
                    <p className="font-semibold text-foreground">{match.client_name}</p>
                    <p className="text-xs text-highlight-foreground">
                      {match.match_kind === "inn" ? "Совпал ИНН" : "Совпало название — проверьте"}
                    </p>
                    <dl className="mt-2 space-y-1">
                      {(
                        [
                          ["ИНН", match.client_inn],
                          ["Контакт", match.contact_name],
                          ["Телефон", match.phone],
                          ["Email", match.email],
                          ["Ответственный", match.manager],
                        ] as const
                      )
                        .filter(([, value]) => value)
                        .map(([label, value]) => (
                          <div key={label}>
                            <dt className="inline text-muted-foreground">{label}: </dt>
                            <dd className="inline text-foreground">{value}</dd>
                          </div>
                        ))}
                    </dl>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl bg-card shadow-soft p-5">
            <Label htmlFor="note" className="text-base font-semibold">
              Заметка
            </Label>
            <Textarea
              id="note"
              className="mt-3"
              rows={5}
              maxLength={2000}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Что важно помнить по этой закупке"
            />
            <Button
              className="mt-3"
              size="sm"
              disabled={update.isPending || note === tender.note}
              onClick={() =>
                update.mutate({ id: tender.id, patch: { note: note.trim() } }, { onSuccess: () => toast.success("Заметка сохранена") })
              }
            >
              Сохранить заметку
            </Button>
          </section>
        </div>
      </div>
    </div>
  );
}
