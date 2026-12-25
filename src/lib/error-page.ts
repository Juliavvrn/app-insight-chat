export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8" />
    <title>Страница не загрузилась — ITender</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { font: 15px/1.5 system-ui, -apple-system, sans-serif; background: oklch(0.955 0 0); color: oklch(0.18 0 0); display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2rem; box-sizing: border-box; background: oklch(1 0 0); border-radius: 2rem; box-shadow: 0 14px 34px -14px oklch(0 0 0 / 12%); }
      h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
      p { color: oklch(0.48 0 0); margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.5rem 1rem; border-radius: 999px; font: inherit; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: oklch(0.18 0 0); color: oklch(1 0 0); }
      .secondary { background: oklch(1 0 0); color: oklch(0.18 0 0); border-color: oklch(0.86 0 0); }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Страница не загрузилась</h1>
      <p>Попробуйте обновить страницу или вернитесь на главную.</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">Повторить</button>
        <a class="secondary" href="/">На главную</a>
      </div>
    </div>
  </body>
</html>`;
}
