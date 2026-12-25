import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { PageError, PageNotFound } from "@/components/page-states";
import { Pager } from "@/components/pager";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { mapClientRows, type ClientDraft } from "@/lib/client-import";
import { cleanInn, companyKey } from "@/lib/company-name";
import { clientsQuery } from "@/lib/data-queries";

const searchSchema = z.object({ q: z.string().optional(), page: z.number().default(1).catch(1) });

export const Route = createFileRoute("/_authenticated/clients")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ q: search.q ?? "", page: Math.max(1, search.page) }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(clientsQuery(deps)),
  head: () => ({ meta: [{ title: "Клиенты — Тендер Монитор" }, { name: "robots", content: "noindex" }] }),
  component: ClientsPage,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

async function readRows(file: File): Promise<unknown[][]> {
  if (/\.csv$/i.test(file.name)) {
    // CSV из Excel и 1С часто сохранён в windows-1251, а не в UTF-8.
    const bytes = await file.arrayBuffer();
    let text: string;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      text = new TextDecoder("windows-1251").decode(bytes);
    }
    const { default: Papa } = await import("papaparse");
    return Papa.parse<unknown[]>(text.replace(/^\uFEFF/, ""), { skipEmptyLines: true }).data;
  }
  const { readSheet } = await import("read-excel-file/browser");
  return readSheet(file);
}

async function saveClients(clients: ClientDraft[]): Promise<number> {
  let added = 0;
  for (let start = 0; start < clients.length; start += 500) {
    const { data, error } = await supabase
      .from("clients")
      .upsert(clients.slice(start, start + 500), { onConflict: "user_id,name_key,inn", ignoreDuplicates: true })
      .select("id");
    if (error) throw error;
    added += data.length;
  }
  return added;
}

function ClientsPage() {
  const filter = Route.useLoaderDeps();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(clientsQuery(filter));
  const fileInput = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(filter.q);
  const [form, setForm] = useState({ name: "", inn: "", contact_name: "", phone: "", email: "" });

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["clients"] }),
      queryClient.invalidateQueries({ queryKey: ["matches"] }),
    ]);

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const { clients, error } = mapClientRows(await readRows(file));
      if (error) throw new Error(error);
      return { added: await saveClients(clients), total: clients.length };
    },
    onSuccess: async ({ added, total }) => {
      toast.success(`Компаний в файле: ${total}. Добавлено новых: ${added}.`);
      await refresh();
    },
    onError: (error) =>
      toast.error(error instanceof Error && /столбец|компании/.test(error.message) ? error.message : "Не удалось прочитать файл. Подойдут Excel (.xlsx) и CSV."),
  });

  const add = useMutation({
    mutationFn: async () => {
      const name = form.name.trim();
      const name_key = companyKey(name);
      if (!name_key) throw new Error("empty");
      return saveClients([{ name, name_key, inn: cleanInn(form.inn), contact_name: form.contact_name.trim(), phone: form.phone.trim(), email: form.email.trim(), manager: "" }]);
    },
    onSuccess: async (added) => {
      if (added === 0) toast.info("Такой клиент уже есть в списке");
      else toast.success("Клиент добавлен");
      setForm({ name: "", inn: "", contact_name: "", phone: "", email: "" });
      await refresh();
    },
    onError: () => toast.error("Не удалось добавить клиента. Проверьте название."),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("clients").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("Не удалось удалить клиента"),
  });

  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value })),
  });

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-border bg-card p-5">
        <h1 className="text-xl font-semibold text-foreground">Ваши клиенты</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Загрузите выгрузку компаний из Битрикс24, amoCRM или 1С в формате Excel или CSV. В первой строке должны быть
          заголовки: «Название» (обязательно), «ИНН», «Контактное лицо», «Телефон», «Email», «Ответственный». Чтобы компании
          загружались прямо из вашей системы,{" "}
          <Link to="/integrations" className="text-primary hover:underline">
            подключите CRM или 1С
          </Link>
          .
        </p>
        <div className="mt-4">
          <input
            ref={fileInput}
            type="file"
            accept=".xlsx,.csv"
            className="hidden"
            aria-label="Файл со списком клиентов"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) upload.mutate(file);
              event.target.value = "";
            }}
          />
          <Button onClick={() => fileInput.current?.click()} disabled={upload.isPending}>
            <Upload />
            {upload.isPending ? "Загружаем…" : "Загрузить файл"}
          </Button>
        </div>
        <form
          className="mt-6 grid gap-3 border-t border-border pt-5 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1.5fr_1fr_1.5fr_auto] lg:items-end"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            add.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="c-name">Название компании</Label>
            <Input id="c-name" required maxLength={300} {...field("name")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-inn">ИНН</Label>
            <Input id="c-inn" inputMode="numeric" maxLength={14} {...field("inn")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-contact">Контактное лицо</Label>
            <Input id="c-contact" maxLength={200} {...field("contact_name")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-phone">Телефон</Label>
            <Input id="c-phone" maxLength={100} {...field("phone")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-email">Email</Label>
            <Input id="c-email" type="email" maxLength={200} {...field("email")} />
          </div>
          <Button type="submit" variant="outline" disabled={add.isPending}>
            Добавить
          </Button>
        </form>
      </section>

      <section className="rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-end gap-3 border-b border-border p-4">
          <div className="mr-auto">
            <h2 className="text-lg font-semibold text-foreground">Список клиентов</h2>
            <p className="text-sm text-muted-foreground">Всего: {data.total}</p>
          </div>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void navigate({ to: ".", search: (prev) => ({ ...prev, q: text.trim() || undefined, page: 1 }) });
            }}
          >
            <Input aria-label="Поиск по названию или ИНН" placeholder="Название или ИНН" className="w-56" value={text} onChange={(e) => setText(e.target.value)} />
            <Button type="submit" variant="outline">
              Найти
            </Button>
          </form>
        </div>
        {data.rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">
            {filter.q ? "По этому запросу клиентов нет." : "Клиентов пока нет. Загрузите файл или добавьте компанию вручную."}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Компания</TableHead>
                <TableHead>ИНН</TableHead>
                <TableHead>Контактное лицо</TableHead>
                <TableHead>Телефон</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Ответственный</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="whitespace-normal font-medium">{row.name}</TableCell>
                  <TableCell>{row.inn || "—"}</TableCell>
                  <TableCell>{row.contact_name || "—"}</TableCell>
                  <TableCell>{row.phone || "—"}</TableCell>
                  <TableCell>{row.email || "—"}</TableCell>
                  <TableCell>{row.manager || "—"}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon-sm" aria-label="Удалить клиента" disabled={remove.isPending} onClick={() => remove.mutate(row.id)}>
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
    </div>
  );
}
