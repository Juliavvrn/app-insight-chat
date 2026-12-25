import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { FileSpreadsheet, Handshake, Search, SlidersHorizontal } from "lucide-react";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const TITLE = "Тендер Монитор — поиск тендеров и закупок ваших клиентов";
const DESCRIPTION =
  "Ищите тендеры по площадкам и ключевым словам своей отрасли, выгружайте их в Excel и сразу видьте закупки, которые объявили ваши действующие клиенты.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: Search, title: "Поиск по площадкам", text: "Отметьте нужные площадки, и сервис соберёт закупки с каждой в один список." },
  { icon: SlidersHorizontal, title: "Ниша, даты, ключевые слова", text: "Готовые наборы слов для двух десятков отраслей, слова-исключения и отбор по дате публикации." },
  { icon: FileSpreadsheet, title: "Выгрузка в Excel", text: "Весь список или только отфильтрованная часть — одним файлом со ссылками на закупки." },
  { icon: Handshake, title: "Закупки ваших клиентов", text: "Загрузите список клиентов, и сервис покажет, кто из них объявил тендер, с контактами рядом." },
];

function Landing() {
  const navigate = useNavigate();
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setSignedIn(Boolean(session));
      if (event === "SIGNED_IN") void navigate({ to: "/tenders" });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Brand />
        <Button asChild variant="outline">
          {signedIn ? <Link to="/tenders">Открыть кабинет</Link> : <Link to="/auth">Войти</Link>}
        </Button>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <section className="grid gap-10 border-b border-border py-14 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-end lg:py-20">
          <div>
            <p className="inline-block rounded-full bg-highlight-soft px-3 py-1 text-sm font-medium text-highlight-foreground">
              Для отделов продаж и тендерных специалистов
            </p>
            <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight text-foreground sm:text-5xl">
              Тендеры по вашей отрасли и закупки ваших клиентов — в одном списке
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              Выберите площадки и ключевые слова, получите таблицу закупок и узнайте, какие из них объявили компании,
              с которыми вы уже работаете.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                {signedIn ? <Link to="/tenders">Открыть кабинет</Link> : <Link to="/auth">Зарегистрироваться</Link>}
              </Button>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border text-sm">
            {[
              ["3", "площадки подключены сейчас"],
              ["21", "готовый набор слов по отраслям"],
              ["Excel", "выгрузка списка в один файл"],
              ["CRM", "сопоставление со списком клиентов"],
            ].map(([value, label]) => (
              <div key={label} className="bg-card p-5">
                <dt className="text-2xl font-bold text-primary">{value}</dt>
                <dd className="mt-1 text-muted-foreground">{label}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="grid gap-8 py-14 sm:grid-cols-2">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground">
                <feature.icon className="size-5" />
              </span>
              <div>
                <h2 className="text-lg font-semibold text-foreground">{feature.title}</h2>
                <p className="mt-1 text-muted-foreground">{feature.text}</p>
              </div>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
