// Системы, из которых клиент сервиса загружает свой список компаний. У каждого пользователя подключение своё.
export type CrmProvider = "bitrix24" | "amocrm" | "onec";

export type CrmProviderInfo = {
  id: CrmProvider;
  title: string;
  about: string;
  addressLabel: string | null;
  addressPlaceholder: string;
  loginLabel: string | null;
  secretLabel: string;
  secretPlaceholder: string;
  steps: string[];
};

export const CRM_PROVIDERS: CrmProviderInfo[] = [
  {
    id: "bitrix24",
    title: "Битрикс24",
    about: "Компании, ИНН из реквизитов, контактные лица и ответственные.",
    addressLabel: null,
    addressPlaceholder: "",
    loginLabel: null,
    secretLabel: "Адрес входящего вебхука",
    secretPlaceholder: "https://ваш-портал.bitrix24.ru/rest/1/ключ/",
    steps: [
      "В Битрикс24 откройте «Разработчикам» → «Другое» → «Входящий вебхук».",
      "В правах доступа отметьте «CRM» и «Пользователи» и сохраните.",
      "Скопируйте адрес вебхука и вставьте его сюда.",
    ],
  },
  {
    id: "amocrm",
    title: "amoCRM",
    about: "Компании, ИНН из поля с названием «ИНН», контактные лица и ответственные.",
    addressLabel: "Адрес аккаунта",
    addressPlaceholder: "вашакомпания.amocrm.ru",
    loginLabel: null,
    secretLabel: "Долгосрочный токен",
    secretPlaceholder: "Токен из раздела «Ключи и доступы»",
    steps: [
      "В amoCRM откройте «Настройки» → «Интеграции» → «Создать интеграцию» (внешняя).",
      "В созданной интеграции откройте «Ключи и доступы» и создайте долгосрочный токен.",
      "Вставьте сюда адрес аккаунта и токен.",
    ],
  },
  {
    id: "onec",
    title: "1С",
    about: "Справочник «Контрагенты»: название, ИНН, телефон и почта.",
    addressLabel: "Адрес опубликованной базы",
    addressPlaceholder: "https://1c.вашакомпания.ru/buh",
    loginLabel: "Пользователь 1С",
    secretLabel: "Пароль",
    secretPlaceholder: "",
    steps: [
      "База должна быть опубликована в интернете по защищённому адресу (https) — это делает администратор 1С.",
      "В базе включите стандартный интерфейс OData и отметьте в его составе справочник «Контрагенты».",
      "Укажите адрес базы, пользователя с правом чтения и его пароль.",
      "Если база работает только внутри офиса, загрузите выгрузку контрагентов файлом на вкладке «Клиенты».",
    ],
  },
];

export const isCrmProvider = (value: string): value is CrmProvider => CRM_PROVIDERS.some((item) => item.id === value);
export const crmTitle = (id: string) => CRM_PROVIDERS.find((item) => item.id === id)?.title ?? id;
