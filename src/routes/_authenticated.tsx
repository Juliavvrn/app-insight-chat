import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Handshake, LogOut, Plug, Search, UserRound, Users } from "lucide-react";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

// Сессия хранится в браузере, поэтому раздел кабинета открывается только на стороне браузера.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/auth" });
    return { userEmail: data.session.user.email ?? "" };
  },
  component: CabinetLayout,
});

const NAV = [
  { to: "/tenders", label: "Тендеры", icon: Search },
  { to: "/clients", label: "Клиенты", icon: Users },
  { to: "/matches", label: "Совпадения", icon: Handshake },
  { to: "/integrations", label: "CRM и 1С", icon: Plug },
] as const;

function CabinetLayout() {
  const { userEmail } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        queryClient.clear();
        void navigate({ to: "/auth" });
      }
    });
    return () => data.subscription.unsubscribe();
  }, [navigate, queryClient]);

  return (
    <div className="min-h-screen bg-background pb-28 md:pb-10">
      <header className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-4 px-4 pt-5 sm:px-6 md:grid-cols-[auto_minmax(0,1fr)_auto]">
        <Link to="/tenders" className="flex min-w-0 items-center gap-3" aria-label="ITender — к тендерам">
          <Brand compact />
        </Link>
        <nav aria-label="Разделы кабинета" className="hidden justify-self-center rounded-full bg-card p-1 shadow-soft md:flex">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground lg:px-4"
              activeProps={{ className: "bg-primary !text-primary-foreground" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex min-w-0 items-center gap-3 justify-self-end">
          <Link to="/profile" aria-label="Профиль" title="Профиль" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-card text-foreground shadow-soft" activeProps={{ className: "bg-primary !text-primary-foreground" }}><UserRound className="size-5" /></Link>
          <span className="hidden max-w-48 truncate text-sm text-muted-foreground xl:block">{userEmail}</span>
          <Button
            variant="ghost"
            size="icon-lg"
            className="bg-card shadow-soft"
            aria-label="Выйти"
            title="Выйти"
            onClick={() => void supabase.auth.signOut()}
          >
            <LogOut />
          </Button>
        </div>
        <div className="col-span-full min-w-0">
          <p className="truncate text-lg font-semibold tracking-tight text-foreground">Здравствуйте, {userEmail.split("@")[0] || "коллега"}</p>
          <p className="font-serif text-base italic text-muted-foreground">С кем работаем сегодня?</p>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <Outlet />
      </main>
      <nav
        aria-label="Разделы кабинета"
        className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] items-center gap-0.5 rounded-full bg-card p-1 shadow-soft ring-1 ring-border md:hidden"
      >
        {NAV.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            aria-label={item.label}
            className="group flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground"
            activeProps={{ className: "bg-primary !text-primary-foreground", "data-active": "true" }}
          >
            <item.icon className="size-4 shrink-0" />
            <span className="hidden group-data-[active=true]:inline">{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
