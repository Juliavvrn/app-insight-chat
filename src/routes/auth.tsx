import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { ACCOUNT_TYPES, isAccountType, type AccountType } from "@/lib/profile";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Вход — Тендер Монитор" },
      { name: "description", content: "Вход и регистрация в сервисе поиска тендеров Тендер Монитор." },
      { property: "og:title", content: "Вход — Тендер Монитор" },
      { property: "og:description", content: "Вход и регистрация в сервисе поиска тендеров Тендер Монитор." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

function GoogleLogo() {
  return (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="size-[18px]!">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [company, setCompany] = useState("");
  const [accountType, setAccountType] = useState<AccountType>("company");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/tenders" });
    });
  }, [navigate]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) return void toast.error("Не удалось войти. Проверьте почту и пароль.");
        await navigate({ to: "/tenders" });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { full_name: fullName, company_name: accountType === "company" ? company : "", account_type: accountType } },
        });
        if (error) return void toast.error("Не удалось зарегистрироваться. Проверьте почту и пароль (не короче 6 знаков).");
        if (data.session) await navigate({ to: "/tenders" });
        else setNotice("Мы отправили письмо на вашу почту. Перейдите по ссылке из письма, чтобы завершить регистрацию.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) return void toast.error("Не удалось отправить письмо. Попробуйте позже.");
        setNotice("Если такая почта зарегистрирована, на неё отправлена ссылка для смены пароля.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function oauth(provider: "google" | "lovable") {
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.redirected) return;
    if (result.error) return void toast.error("Не удалось войти. Попробуйте ещё раз.");
    await navigate({ to: "/tenders" });
  }

  const title = mode === "signin" ? "Вход в кабинет" : mode === "signup" ? "Регистрация" : "Восстановление пароля";

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-8 flex justify-center">
          <Brand />
        </Link>
        <div className="rounded-lg border border-border bg-card p-6 shadow-xs">
          <h1 className="text-xl font-semibold text-foreground">{title}</h1>
          <form onSubmit={submit} className="mt-5 space-y-4">
            {mode === "signup" && (
              <>
                <fieldset>
                  <legend className="text-sm font-medium text-foreground">Кто регистрируется</legend>
                  <RadioGroup
                    className="mt-2 gap-2"
                    value={accountType}
                    onValueChange={(value) => {
                      if (isAccountType(value)) setAccountType(value);
                    }}
                  >
                    {ACCOUNT_TYPES.map((item) => (
                      <div key={item.id} className="flex items-center gap-2">
                        <RadioGroupItem id={`reg-${item.id}`} value={item.id} />
                        <Label htmlFor={`reg-${item.id}`} className="font-normal">
                          {item.title} <span className="text-muted-foreground">— {item.hint.toLowerCase()}</span>
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </fieldset>
                <div className="space-y-1.5">
                  <Label htmlFor="fullName">Ваше имя</Label>
                  <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} required />
                </div>
                {accountType === "company" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="company">Компания</Label>
                    <Input id="company" value={company} onChange={(e) => setCompany(e.target.value)} maxLength={200} />
                  </div>
                )}
              </>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">Электронная почта</Label>
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            {mode !== "forgot" && (
              <div className="space-y-1.5">
                <Label htmlFor="password">Пароль</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={6}
                  required
                />
              </div>
            )}
            {notice && <p className="rounded-md bg-accent p-3 text-sm text-accent-foreground">{notice}</p>}
            <Button type="submit" className="w-full" disabled={busy}>
              {mode === "signin" ? "Войти" : mode === "signup" ? "Зарегистрироваться" : "Отправить ссылку"}
            </Button>
          </form>

          {mode !== "forgot" && (
            <div className="mt-4 space-y-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                className="w-full border-google-border bg-google-surface text-google-text hover:bg-google-surface hover:text-google-text"
                onClick={() => void oauth("google")}
              >
                <GoogleLogo />
                Продолжить с Google
              </Button>
              <Button type="button" variant="outline" className="w-full" onClick={() => void oauth("lovable")}>
                <LovableMark className="size-[18px]!" />
                Продолжить с Lovable
              </Button>
            </div>
          )}

          <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
            {mode === "signin" ? (
              <>
                <button type="button" className="text-primary hover:underline" onClick={() => { setMode("signup"); setNotice(""); }}>
                  Создать аккаунт
                </button>
                <button type="button" className="text-muted-foreground hover:underline" onClick={() => { setMode("forgot"); setNotice(""); }}>
                  Забыли пароль?
                </button>
              </>
            ) : (
              <button type="button" className="text-primary hover:underline" onClick={() => { setMode("signin"); setNotice(""); }}>
                У меня уже есть аккаунт
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
