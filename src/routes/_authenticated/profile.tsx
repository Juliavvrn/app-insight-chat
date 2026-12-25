import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { PageError, PageNotFound } from "@/components/page-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { supabase } from "@/integrations/supabase/client";
import { profileQuery } from "@/lib/data-queries";
import { ACCOUNT_TYPES, isAccountType, normalizeProfile, profileError, type ProfileForm } from "@/lib/profile";

export const Route = createFileRoute("/_authenticated/profile")({
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery),
  head: () => ({ meta: [{ title: "Профиль — ITender" }, { name: "description", content: "Профиль в личном кабинете ITender." }, { property: "og:title", content: "Профиль — ITender" }, { property: "og:description", content: "Профиль в личном кабинете ITender." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: ProfilePage,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

function ProfilePage() {
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(profileQuery);
  const saved = data.profile;
  const [form, setForm] = useState<ProfileForm>({
    account_type: saved && isAccountType(saved.account_type) ? saved.account_type : "company",
    full_name: saved?.full_name ?? "",
    company_name: saved?.company_name ?? "",
    inn: saved?.inn ?? "",
    kpp: saved?.kpp ?? "",
    ogrn: saved?.ogrn ?? "",
    legal_address: saved?.legal_address ?? "",
    phone: saved?.phone ?? "",
    job_title: saved?.job_title ?? "",
  });
  const [problem, setProblem] = useState("");

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles").upsert({ id: data.userId, ...normalizeProfile(form) });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Профиль сохранён");
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: () => toast.error("Не удалось сохранить профиль"),
  });

  const field = (key: Exclude<keyof ProfileForm, "account_type">) => ({
    value: form[key],
    onChange: (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value })),
  });
  const type = form.account_type;
  const company = type === "company";

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Профиль</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Укажите, кто пользуется сервисом: компания, индивидуальный предприниматель или частное лицо. Почта для входа: {data.email}.
        </p>
      </div>
      <form
        className="space-y-6 rounded-2xl bg-card shadow-soft p-5"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          const reason = profileError(form);
          setProblem(reason ?? "");
          if (!reason) save.mutate();
        }}
      >
        <fieldset>
          <legend className="text-sm font-medium text-foreground">Кто вы</legend>
          <RadioGroup
            className="mt-2 grid gap-2 sm:grid-cols-3"
            value={type}
            onValueChange={(value) => {
              if (isAccountType(value)) setForm((current) => ({ ...current, account_type: value }));
            }}
          >
            {ACCOUNT_TYPES.map((item) => (
              <Label
                key={item.id}
                htmlFor={`type-${item.id}`}
                className="flex cursor-pointer items-start gap-3 rounded-md border border-border p-3 has-data-[state=checked]:border-primary has-data-[state=checked]:bg-accent"
              >
                <RadioGroupItem id={`type-${item.id}`} value={item.id} className="mt-0.5" />
                <span>
                  <span className="block text-sm font-medium text-foreground">{item.title}</span>
                  <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{item.hint}</span>
                </span>
              </Label>
            ))}
          </RadioGroup>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          {company && (
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="p-company">Название компании</Label>
              <Input id="p-company" maxLength={300} placeholder="ООО «Ромашка»" {...field("company_name")} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="p-inn">ИНН</Label>
            <Input id="p-inn" inputMode="numeric" maxLength={14} {...field("inn")} />
          </div>
          {company && (
            <div className="space-y-1.5">
              <Label htmlFor="p-kpp">КПП</Label>
              <Input id="p-kpp" inputMode="numeric" maxLength={11} {...field("kpp")} />
            </div>
          )}
          {type !== "individual" && (
            <div className="space-y-1.5">
              <Label htmlFor="p-ogrn">{company ? "ОГРН" : "ОГРНИП"}</Label>
              <Input id="p-ogrn" inputMode="numeric" maxLength={17} {...field("ogrn")} />
            </div>
          )}
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="p-address">{company ? "Юридический адрес" : "Адрес"}</Label>
            <Input id="p-address" maxLength={400} {...field("legal_address")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-name">{company ? "Контактное лицо" : "Фамилия, имя, отчество"}</Label>
            <Input id="p-name" maxLength={200} autoComplete="name" {...field("full_name")} />
          </div>
          {company && (
            <div className="space-y-1.5">
              <Label htmlFor="p-job">Должность</Label>
              <Input id="p-job" maxLength={200} {...field("job_title")} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="p-phone">Телефон</Label>
            <Input id="p-phone" type="tel" maxLength={40} autoComplete="tel" {...field("phone")} />
          </div>
        </div>

        {problem && (
          <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            {problem}
          </p>
        )}
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Сохраняем…" : "Сохранить"}
        </Button>
      </form>
    </div>
  );
}
