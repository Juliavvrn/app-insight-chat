import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState, type FormEvent } from "react";
import { RefreshCw, Unplug, Upload } from "lucide-react";
import { toast } from "sonner";

import { PageError, PageNotFound } from "@/components/page-states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { CLIENT_FILE_ACCEPT, ClientFileError, readClientFile, saveClients } from "@/lib/client-file";
import { connectCrm, syncCrm } from "@/lib/crm.functions";
import { CRM_PROVIDERS, type CrmProviderInfo } from "@/lib/crm/providers";
import { clientSourceCountsQuery, crmConnectionsQuery } from "@/lib/data-queries";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/integrations")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(crmConnectionsQuery),
      context.queryClient.ensureQueryData(clientSourceCountsQuery),
    ]),
  head: () => ({ meta: [{ title: "CRM и 1С — ITender" }, { name: "description", content: "CRM и 1С в личном кабинете ITender." }, { property: "og:title", content: "CRM и 1С — ITender" }, { property: "og:description", content: "CRM и 1С в личном кабинете ITender." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: IntegrationsPage,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

type Connection = {
  id: string;
  provider: string;
  account_label: string;
  last_sync_at: string | null;
  last_sync_count: number;
  last_error: string;
};

function IntegrationsPage() {
  const { data } = useSuspenseQuery(crmConnectionsQuery);
  const { data: counts } = useSuspenseQuery(clientSourceCountsQuery);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-foreground">CRM и 1С</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Перенесите сюда свою базу компаний — они попадут в{" "}
          <Link to="/clients" className="text-primary hover:underline">
            список клиентов
          </Link>
          , а тендеры этих компаний появятся на вкладке «Совпадения». Есть два способа: загрузить файл, выгруженный из системы,
          или подключить систему, чтобы список обновлялся по кнопке. Можно использовать одну систему или несколько. Ключи
          доступа хранятся в зашифрованном виде и не показываются после сохранения.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {CRM_PROVIDERS.map((info) => (
          <ProviderCard key={info.id} info={info} count={counts[info.id]} connection={data.find((item) => item.provider === info.id)} />
        ))}
      </div>
    </div>
  );
}

function ProviderCard({ info, count, connection }: { info: CrmProviderInfo; count: number; connection: Connection | undefined }) {
  const queryClient = useQueryClient();
  const connectFn = useServerFn(connectCrm);
  const syncFn = useServerFn(syncCrm);
  const [form, setForm] = useState({ address: "", login: "", secret: "" });
  const [loaded, setLoaded] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["crm"] }),
      queryClient.invalidateQueries({ queryKey: ["clients"] }),
      queryClient.invalidateQueries({ queryKey: ["matches"] }),
    ]);

  // Большая база приходит порциями: запрашиваем следующую, пока система не сообщит, что компаний больше нет.
  const sync = useMutation({
    mutationFn: async () => {
      setLoaded(0);
      let cursor = 0;
      let total = 0;
      for (let step = 0; step < 500; step++) {
        const result = await syncFn({ data: { provider: info.id, cursor } });
        if (result.error) throw new Error(result.error);
        total += result.imported;
        setLoaded(total);
        if (result.done) return total;
        cursor = result.cursor;
      }
      return total;
    },
    onSuccess: (total) => toast.success(`${info.title}: загружено компаний — ${total}`),
    onError: (error) => toast.error(error instanceof Error ? error.message : "Не удалось загрузить компании"),
    onSettled: refresh,
  });

  // Загрузка без подключения: файл, выгруженный из системы, читается прямо в браузере.
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const clients = await readClientFile(file);
      await saveClients(clients, info.id, true);
      return clients.length;
    },
    onSuccess: (total) => toast.success(`${info.title}: из файла загружено компаний — ${total}`),
    onError: (error) => toast.error(error instanceof ClientFileError ? error.message : "Не удалось сохранить компании. Попробуйте ещё раз."),
    onSettled: refresh,
  });

  const connect = useMutation({
    mutationFn: async () => {
      const result = await connectFn({ data: { provider: info.id, ...form } });
      if (!result.ok) throw new Error(result.error);
    },
    onSuccess: async () => {
      setForm({ address: "", login: "", secret: "" });
      toast.success(`${info.title} подключён. Загружаем компании…`);
      await refresh();
      sync.mutate();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Не удалось подключить систему"),
  });

  const disconnect = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("crm_connections").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success(`${info.title} отключён`);
      await refresh();
    },
    onError: () => toast.error("Не удалось отключить систему"),
  });

  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value })),
  });
  const busy = connect.isPending || sync.isPending || disconnect.isPending || upload.isPending;

  return (
    <section className="flex flex-col rounded-2xl bg-card shadow-soft p-5" aria-label={info.title}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-foreground">{info.title}</h2>
        {connection ? <Badge>Подключено</Badge> : <Badge variant="outline">Не подключено</Badge>}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{info.about}</p>
      <p className="mt-2 text-sm text-foreground">В списке клиентов из этой системы: {count}</p>

      <div className="mt-4 rounded-md border border-border bg-background p-4">
        <h3 className="text-sm font-semibold text-foreground">Загрузить базу файлом</h3>
        <p className="mt-1 text-sm text-muted-foreground">Без подключения: Excel (.xlsx) или CSV, выгруженный из системы.</p>
        <details className="mt-2 text-sm text-muted-foreground">
          <summary className="cursor-pointer text-primary hover:underline">Как получить файл</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            {info.fileSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </details>
        <input
          ref={fileInput}
          type="file"
          accept={CLIENT_FILE_ACCEPT}
          className="hidden"
          aria-label={`Файл с компаниями из ${info.title}`}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) upload.mutate(file);
            event.target.value = "";
          }}
        />
        <Button variant="outline" className="mt-3" disabled={busy} onClick={() => fileInput.current?.click()}>
          <Upload />
          {upload.isPending ? "Загружаем…" : "Загрузить файл"}
        </Button>
      </div>

      <h3 className="mt-5 text-sm font-semibold text-foreground">
        {connection ? "Подключение" : "Или подключить систему"}
      </h3>

      {connection ? (
        <div className="mt-3 flex flex-1 flex-col gap-4">
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Аккаунт</dt>
              <dd className="min-w-0 truncate font-medium text-foreground">{connection.account_label}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Последняя загрузка</dt>
              <dd className="text-foreground">{connection.last_sync_at ? formatDate(connection.last_sync_at, true) : "ещё не было"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Загружено по подключению</dt>
              <dd className="text-foreground">{sync.isPending ? loaded : connection.last_sync_count}</dd>
            </div>
          </dl>
          {connection.last_error && !sync.isPending && (
            <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{connection.last_error}</p>
          )}
          <div className="mt-auto flex flex-wrap gap-2">
            <Button onClick={() => sync.mutate()} disabled={busy}>
              <RefreshCw className={sync.isPending ? "animate-spin" : ""} />
              {sync.isPending ? "Загружаем…" : "Обновить клиентов"}
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" disabled={busy}>
                  <Unplug />
                  Отключить
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Отключить {info.title}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Ключ доступа будет удалён. Уже загруженные компании останутся в списке клиентов.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Отмена</AlertDialogCancel>
                  <AlertDialogAction onClick={() => disconnect.mutate(connection.id)}>Отключить</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      ) : (
        <form
          className="mt-3 flex flex-1 flex-col gap-3"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            connect.mutate();
          }}
        >
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            {info.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {info.addressLabel && (
            <div className="space-y-1.5">
              <Label htmlFor={`${info.id}-address`}>{info.addressLabel}</Label>
              <Input id={`${info.id}-address`} required maxLength={500} placeholder={info.addressPlaceholder} autoComplete="off" {...field("address")} />
            </div>
          )}
          {info.loginLabel && (
            <div className="space-y-1.5">
              <Label htmlFor={`${info.id}-login`}>{info.loginLabel}</Label>
              <Input id={`${info.id}-login`} required maxLength={200} autoComplete="off" {...field("login")} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor={`${info.id}-secret`}>{info.secretLabel}</Label>
            <Input
              id={`${info.id}-secret`}
              type="password"
              required
              maxLength={4000}
              placeholder={info.secretPlaceholder}
              autoComplete="new-password"
              {...field("secret")}
            />
          </div>
          <Button type="submit" className="mt-auto" disabled={busy}>
            {connect.isPending ? "Проверяем…" : `Подключить ${info.title}`}
          </Button>
        </form>
      )}
    </section>
  );
}
