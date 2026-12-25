import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

export function PageError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  console.error(error);
  return (
    <div className="mx-auto my-10 max-w-md rounded-3xl border border-border bg-card px-6 py-12 text-center shadow-soft">
      <h1 className="text-xl font-semibold">Не удалось загрузить данные</h1>
      <p className="mt-2 text-sm text-muted-foreground">Проверьте соединение и попробуйте ещё раз.</p>
      <Button
        className="mt-6"
        onClick={() => {
          router.invalidate();
          reset();
        }}
      >
        Повторить
      </Button>
    </div>
  );
}

export function PageNotFound() {
  return (
    <div className="mx-auto my-10 max-w-md rounded-3xl border border-border bg-card px-6 py-12 text-center shadow-soft">
      <h1 className="text-xl font-semibold">Страница не найдена</h1>
      <Button asChild className="mt-6">
        <Link to="/">На главную</Link>
      </Button>
    </div>
  );
}
