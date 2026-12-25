import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Новый пароль — Тендер Монитор" },
      { name: "description", content: "Смена пароля в сервисе Тендер Монитор." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Новый пароль — Тендер Монитор" },
      { property: "og:description", content: "Смена пароля в сервисе Тендер Монитор." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setReady(true);
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return void toast.error("Не удалось сменить пароль. Запросите новую ссылку.");
    toast.success("Пароль изменён");
    await navigate({ to: "/tenders" });
  }

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-8 flex justify-center">
          <Brand />
        </Link>
        <div className="rounded-lg border border-border bg-card p-6 shadow-xs">
          <h1 className="text-xl font-semibold text-foreground">Новый пароль</h1>
          {ready ? (
            <form onSubmit={submit} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="password">Придумайте пароль</Label>
                <Input id="password" type="password" autoComplete="new-password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                Сохранить пароль
              </Button>
            </form>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              Откройте эту страницу по ссылке из письма о восстановлении пароля.{" "}
              <Link to="/auth" className="text-primary hover:underline">
                Вернуться ко входу
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
