<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Архитектура (Тендер Монитор)

- Поиск по площадкам — отдельный модуль на площадку в `src/lib/sources/<имя>.server.ts`, возвращает `SourceResult`; регистрация в `SOURCES` (`src/lib/tenders.functions.ts`) и в `src/lib/platforms.ts`. Почему: площадки меняются независимо, поломка одной не трогает остальные.
- Площадка без рабочего коннектора остаётся в `platforms.ts` с `available: false` и причиной. Почему: пользователь видит честный статус, а не пустую выдачу.
- Сопоставление тендеров с клиентами — только по ключу `companyKey()` (`src/lib/company-name.ts`), записанному в `tenders.customer_key` и `clients.name_key`; совпадения читаются из представления `tender_client_matches`. Почему: одно правило нормализации для обеих сторон.
- Данные кабинета читаются в браузере клиентом Lovable Cloud под правилами доступа строк; раздел `_authenticated` работает без серверной отрисовки, так как сессия хранится в браузере.
- Площадки, недоступные из-за рубежа, опрашиваются через ретранслятор на российском сервере владельца: `POST /fetch` с заголовком `X-Relay-Token` и телом `{url, method, headers, body}`, код ответа площадки приходит в `X-Relay-Status`. Почему: серверная среда не умеет работать через обычный прокси и не открывает адреса по IP без домена.
- Интерфейс и сообщения — на русском.
- Реквизиты заказчика дочитываются с карточки площадки по запросу, а не при поиске: загрузчик на площадку в `src/lib/sources/details.server.ts`, адрес и каждая переадресация проверяются на домен площадки. Почему: адрес тендера может изменить сам пользователь, а сотни карточек за один поиск превышают лимиты серверной среды.
- Совпадение тендера с клиентом определяет только представление `tender_client_matches`: по ИНН, иначе по `companyKey()`; при двух разных ИНН совпадения нет.
- CRM клиента сервиса (Битрикс24, amoCRM, 1С) — модуль `src/lib/crm/`: описание систем в `providers.ts`, проверка адресов и разбор ответов в `parse.ts`, запросы в `sync.server.ts`; подключение у каждого пользователя своё, строка в `crm_connections`. Почему: системы и аккаунты у клиентов разные, общего ключа быть не может.
- Ключи доступа к CRM лежат только в `crm_credentials` в зашифрованном виде (`CRM_SECRET_KEY`), таблица закрыта для браузера, читает и пишет её только серверная функция после проверки пользователя. Адрес CRM вводит пользователь, поэтому он проходит `safeHttpsUrl()` и запрос не следует переадресациям.
- Компании из CRM загружаются порциями: `syncCrm` возвращает курсор, браузер вызывает её до `done`. Почему: большая база не укладывается в лимиты одного серверного вызова.
- Список компаний из файла читается в браузере (`src/lib/client-file.ts`, разбор заголовков в `client-import.ts`); обновление существующих клиентов из файла и из CRM идёт только через операцию базы `import_clients`. Почему: пустая ячейка не должна стирать уже сохранённый контакт.
- Краткое изложение закупки готовится только по нажатию пользователя, через Lovable AI Gateway (`src/lib/tender-summary.server.ts`), по тексту карточки от загрузчика площадки в `details.server.ts`. Почему: каждый вызов модели платный, а текст площадки — недоверенные данные.
