import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { z } from "zod";

import { PageError, PageNotFound } from "@/components/page-states";
import { Pager } from "@/components/pager";
import { Badge } from "@/components/ui/badge";
import { matchesQuery } from "@/lib/data-queries";
import { formatDate } from "@/lib/format";
import { platformTitle } from "@/lib/platforms";

const searchSchema = z.object({ page: z.number().default(1).catch(1) });

export const Route = createFileRoute("/_authenticated/matches")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ page: Math.max(1, search.page) }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(matchesQuery(deps.page)),
  head: () => ({ meta: [{ title: "Совпадения — Тендер Монитор" }, { name: "robots", content: "noindex" }] }),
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
          Здесь закупки, у которых заказчик совпал по названию с компанией из вашего списка клиентов. Совпадений: {data.total}.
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
          . Заказчика сейчас указывает только B2B-Center.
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
                  <Badge variant="secondary">{platformTitle(row.platform ?? "")}</Badge>
                  <span>Опубликован {formatDate(row.published_at)}</span>
                  <span>Заявки до {formatDate(row.deadline_at, true)}</span>
                </div>
                <h2 className="mt-2 text-base font-semibold text-foreground">
                  <a href={row.url ?? "#"} target="_blank" rel="noreferrer" className="hover:text-primary hover:underline">
                    {row.title}
                    <ExternalLink className="ml-1 inline size-3.5 text-muted-foreground" />
                  </a>
                </h2>
                <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="inline text-muted-foreground">Заказчик: </dt>
                    <dd className="inline">{row.customer}</dd>
                  </div>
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
                {row.description && row.description !== row.title && (
                  <p className="mt-3 text-sm text-muted-foreground">{row.description}</p>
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
