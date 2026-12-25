import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { z } from "zod";

import { PageError, PageNotFound } from "@/components/page-states";
import { Pager } from "@/components/pager";
import { StatusSelect } from "@/components/tender-controls";
import { Badge } from "@/components/ui/badge";
import { matchesQuery } from "@/lib/data-queries";
import { formatDate } from "@/lib/format";
import { platformTitle } from "@/lib/platforms";

const searchSchema = z.object({ page: z.number().default(1).catch(1) });

export const Route = createFileRoute("/_authenticated/matches")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ page: Math.max(1, search.page) }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(matchesQuery(deps.page)),
  head: () => ({ meta: [{ title: "Совпадения — ITender" }, { name: "description", content: "Совпадения в личном кабинете ITender." }, { property: "og:title", content: "Совпадения — ITender" }, { property: "og:description", content: "Совпадения в личном кабинете ITender." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: MatchesPage,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

function MatchesPage() {
  const { page } = Route.useLoaderDeps();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(matchesQuery(page));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Тендеры ваших клиентов</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Здесь закупки, у которых заказчик совпал с компанией из вашего списка клиентов: сначала по ИНН, а если ИНН неизвестен — по
          названию. Совпадение по названию стоит проверить. Совпадений: {data.total}.
        </p>
      </div>

      {data.rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Совпадений пока нет. Добавьте{" "}
          <Link to="/clients" className="text-primary hover:underline">
            список клиентов
          </Link>{" "}
          и запустите{" "}
          <Link to="/tenders" className="text-primary hover:underline">
            поиск тендеров
          </Link>
          . Заказчика указывают B2B-Center, РАД и часть закупок ЭТП МОЛЛ.
        </div>
      ) : (
        <ul className="space-y-4">
          {data.rows.map((row) => (
            <li
              key={`${row.tender_id}-${row.client_id}`}
              className="grid gap-px overflow-hidden rounded-lg border border-border bg-border lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"
            >
              <article className="bg-card p-5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {row.match_kind === "inn" ? (
                    <Badge>Совпал ИНН</Badge>
                  ) : (
                    <Badge variant="outline" className="border-highlight bg-highlight-soft text-highlight-foreground">
                      Совпало название — проверьте
                    </Badge>
                  )}
                  <Badge variant="secondary">{platformTitle(row.platform ?? "")}</Badge>
                  <span>Опубликован {formatDate(row.published_at)}</span>
                  <span>Заявки до {formatDate(row.deadline_at, true)}</span>
                </div>
                <h2 className="mt-2 text-base font-semibold text-foreground">
                  {row.tender_id ? (
                    <Link to="/tenders/$tenderId" params={{ tenderId: row.tender_id }} className="hover:text-primary hover:underline">
                      {row.title}
                    </Link>
                  ) : (
                    row.title
                  )}
                  {row.url && (
                    <a href={row.url} target="_blank" rel="noreferrer" aria-label="Открыть на площадке" className="ml-1 inline-block align-middle">
                      <ExternalLink className="size-3.5 text-muted-foreground hover:text-primary" />
                    </a>
                  )}
                </h2>
                <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="inline text-muted-foreground">Заказчик: </dt>
                    <dd className="inline">
                      {row.customer}
                      {row.customer_inn ? `, ИНН ${row.customer_inn}` : ""}
                    </dd>
                  </div>
                  {(row.tender_contact_name || row.tender_contact_phone || row.tender_contact_email) && (
                    <div>
                      <dt className="inline text-muted-foreground">Контакт по закупке: </dt>
                      <dd className="inline">
                        {[row.tender_contact_name, row.tender_contact_phone, row.tender_contact_email].filter(Boolean).join(", ")}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="inline text-muted-foreground">Цена: </dt>
                    <dd className="inline">{row.price || "—"}</dd>
                  </div>
                  {row.region && (
                    <div>
                      <dt className="inline text-muted-foreground">Регион: </dt>
                      <dd className="inline">{row.region}</dd>
                    </div>
                  )}
                </dl>
                {row.summary ? (
                  <div className="mt-3 rounded-md border border-border bg-background p-3">
                    <p className="text-xs font-medium text-muted-foreground">Кратко о закупке (составлено ИИ по карточке площадки)</p>
                    <p className="mt-1 whitespace-pre-line text-sm text-foreground">{row.summary}</p>
                  </div>
                ) : (
                  row.description && row.description !== row.title && <p className="mt-3 text-sm text-muted-foreground">{row.description}</p>
                )}
                {row.tender_id && (
                  <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                    Статус:
                    <StatusSelect id={row.tender_id} status={row.work_status ?? "new"} />
                  </div>
                )}
              </article>
              <aside className="bg-highlight-soft p-5 text-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-highlight-foreground">Действующий клиент</p>
                <p className="mt-1 text-base font-semibold text-foreground">{row.client_name}</p>
                <dl className="mt-3 space-y-1">
                  {(
                    [
                      ["ИНН", row.client_inn],
                      ["Контакт", row.contact_name],
                      ["Телефон", row.phone],
                      ["Email", row.email],
                      ["Ответственный", row.manager],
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
              </aside>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} total={data.total} onPage={(next) => void navigate({ to: ".", search: (prev) => ({ ...prev, page: next }) })} />
    </div>
  );
}
