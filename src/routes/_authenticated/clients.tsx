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
import { CLIENT_FILE_ACCEPT, ClientFileError, readClientFile, saveClients } from "@/lib/client-file";
import { cleanInn, companyKey } from "@/lib/company-name";
import { clientsQuery } from "@/lib/data-queries";

const searchSchema = z.object({ q: z.string().optional(), page: z.number().default(1).catch(1) });

export const Route = createFileRoute("/_authenticated/clients")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ q: search.q ?? "", page: Math.max(1, search.page) }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(clientsQuery(deps)),
  head: () => ({ meta: [{ title: "Клиенты — ITender" }, { name: "description", content: "Клиенты в личном кабинете ITender." }, { property: "og:title", content: "Клиенты — ITender" }, { property: "og:description", content: "Клиенты в личном кабинете ITender." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: ClientsPage,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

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
      const clients = await readClientFile(file);
      return { added: await saveClients(clients, "file", false), total: clients.length };
    },
    onSuccess: async ({ added, total }) => {
      toast.success(`Компаний в файле: ${total}. Добавлено новых: ${added}.`);
      await refresh();
    },
    onError: (error) =>
      toast.error(error instanceof ClientFileError ? error.message : "Не удалось сохранить компании. Попробуйте ещё раз."),
  });

  const add = useMutation({
    mutationFn: async () => {
      const name = form.name.trim();
      const name_key = companyKey(name);
      if (!name_key) throw new Error("empty");
      return saveClients(
        [{ name, name_key, inn: cleanInn(form.inn), contact_name: form.contact_name.trim(), phone: form.phone.trim(), email: form.email.trim(), manager: "" }],
        "manual",
        false,
      );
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
      <section className="rounded-2xl bg-card shadow-soft p-5">
        <h1 className="text-xl font-semibold text-foreground">Ваши клиенты</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Загрузите список компаний в формате Excel или CSV. В таблице должны быть заголовки столбцов: «Название»
          (обязательно), «ИНН», «Контактное лицо», «Телефон», «Email», «Ответственный». Выгрузку из Битрикс24, amoCRM или 1С
          удобнее загрузить на вкладке{" "}
          <Link to="/integrations" className="text-primary hover:underline">
            «CRM и 1С»
          </Link>{" "}
          — там же есть подсказки, как её получить.
        </p>
        <div className="mt-4">
          <input
            ref={fileInput}
            type="file"
            accept={CLIENT_FILE_ACCEPT}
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

      <section className="rounded-2xl bg-card shadow-soft">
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
