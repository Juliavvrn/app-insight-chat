// Кто пользуется сервисом: компания, индивидуальный предприниматель или частное лицо.
export const ACCOUNT_TYPES = [
  { id: "company", title: "Компания", hint: "Юридическое лицо: ООО, АО и другие" },
  { id: "entrepreneur", title: "ИП", hint: "Индивидуальный предприниматель" },
  { id: "individual", title: "Частное лицо", hint: "Физическое лицо или самозанятый" },
] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number]["id"];
export const isAccountType = (value: string): value is AccountType => ACCOUNT_TYPES.some((item) => item.id === value);

export type ProfileForm = {
  account_type: AccountType;
  full_name: string;
  company_name: string;
  inn: string;
  kpp: string;
  ogrn: string;
  legal_address: string;
  phone: string;
  job_title: string;
};

const digits = (value: string) => value.replace(/\D/g, "");

// Приводит форму к виду для сохранения: лишние для выбранного типа поля очищаются.
export function normalizeProfile(form: ProfileForm): ProfileForm {
  const company = form.account_type === "company";
  const person = form.account_type === "individual";
  return {
    account_type: form.account_type,
    full_name: form.full_name.trim(),
    company_name: company ? form.company_name.trim() : "",
    inn: digits(form.inn),
    kpp: company ? digits(form.kpp) : "",
    ogrn: person ? "" : digits(form.ogrn),
    legal_address: form.legal_address.trim(),
    phone: form.phone.trim(),
    job_title: company ? form.job_title.trim() : "",
  };
}

// Причина, по которой профиль нельзя сохранить, или null.
export function profileError(form: ProfileForm): string | null {
  const data = normalizeProfile(form);
  if (data.account_type === "company") {
    if (!data.company_name) return "Укажите название компании.";
    if (data.inn && data.inn.length !== 10) return "ИНН компании состоит из 10 цифр.";
    if (data.kpp && data.kpp.length !== 9) return "КПП состоит из 9 цифр.";
    if (data.ogrn && data.ogrn.length !== 13) return "ОГРН компании состоит из 13 цифр.";
    return null;
  }
  if (!data.full_name) return "Укажите фамилию, имя и отчество.";
  if (data.inn && data.inn.length !== 12) return "ИНН физического лица и ИП состоит из 12 цифр.";
  if (data.account_type === "entrepreneur" && data.ogrn && data.ogrn.length !== 15) return "ОГРНИП состоит из 15 цифр.";
  return null;
}
