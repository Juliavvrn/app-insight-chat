import { ClientOnly, Link } from "@tanstack/react-router";
import { Component, lazy, Suspense, useState, type ReactNode, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";

function EntryForm({ signedIn }: { signedIn: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await supabase.auth.signInWithPassword({ email: String(fields.get("email") ?? ""), password: String(fields.get("password") ?? "") });
      if (result.error) setError("Не удалось войти. Проверьте почту и пароль.");
    } catch {
      setError("Не удалось войти. Попробуйте ещё раз.");
    } finally { setBusy(false); }
  }
  return <section className="entry-panel" id="entry" aria-label="Личный кабинет">
    {signedIn ? <Link className="entry-submit entry-link" to="/tenders">Открыть кабинет →</Link> : <>
      <form className="entry-form" onSubmit={submit}>
        <input aria-label="Электронная почта" name="email" type="email" autoComplete="email" placeholder="Электронная почта" required />
        <input aria-label="Пароль" name="password" type="password" autoComplete="current-password" placeholder="Пароль" required />
        {error && <p className="entry-notice" role="alert">{error}</p>}
        <button className="entry-submit" type="submit" disabled={busy}>{busy ? "Входим…" : "Войти в кабинет"} <span>→</span></button>
      </form>
      <Link className="entry-register" to="/auth">Создать аккаунт</Link>
      <Link className="entry-switch" to="/auth">Другие способы входа</Link>
    </>}
  </section>;
}

const BoxScene = lazy(() => import("./landing-box-scene"));
const ConveyorBelt = lazy(() => import("./landing-conveyor"));

function ParcelFallback() {
  return <div className="parcel-fallback" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6].map(i => <div className={`parcel parcel-${i}`} key={i}><b>КЛ</b><small>{i === 6 ? "НОВЫЙ ТЕНДЕР" : "КЛИЕНТЕНДЕР"}</small></div>)}</div>;
}
class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

const features = [
  { n: "01", title: "Ищите тендеры в одном месте", text: "Собирайте закупки с нескольких электронных площадок. Настраивайте поиск по отрасли, ключевым словам, дате публикации." },
  { n: "02", title: "Находите закупки своих клиентов", text: "Сервис сопоставляет заказчиков тендеров с вашей клиентской базой по ИНН или названию и показывает найденные совпадения отдельно." },
  { n: "03", title: "Держите работу под контролем", text: "Открывайте карточки закупок, отмечайте важное, добавляйте заметки и распределяйте тендеры по рабочим статусам." },
  { n: "04", title: "Загружайте клиентскую базу", text: "Добавляйте компании вручную, загружайте таблицы или используйте предусмотренные подключения к Битрикс24, amoCRM и 1С." },
  { n: "05", title: "Отбирайте только нужное", text: "Выбирайте отрасль из готовых направлений, добавляйте поисковые фразы и исключайте неподходящие закупки по заданным словам." },
  { n: "06", title: "Выгружайте результаты", text: "Сохраняйте найденные закупки в личном списке и выгружайте весь отфильтрованный результат в Excel для дальнейшей работы." },
];

const sources = ["B2B-Center", "TenderGuru", "Onlinecontract", "Российский аукционный дом", "ЭТП МОЛЛ"];
const industries = ["ИТ и разработка программ", "Искусственный интеллект и автоматизация", "Компьютеры и оргтехника", "Строительство и ремонт", "Проектирование и изыскания", "Стройматериалы и металл", "Энергетика и электрика", "Промышленное оборудование", "Медицина и фармацевтика", "Логистика и транспорт", "Автомобили и запчасти", "Продукты питания", "Мебель и интерьер", "Канцелярия и хозяйственные товары", "Спецодежда и защита", "Клининг и обслуживание зданий", "Охрана и безопасность", "Реклама и маркетинг", "Обучение и кадры", "Юридические услуги и консалтинг", "Сельское хозяйство"];

export default function LandingPage({ signedIn }: { signedIn: boolean }) {
  const [boxesFallen, setBoxesFallen] = useState(false);
  const [sceneKey, setSceneKey] = useState(0);
  const [topple, setTopple] = useState(false);
  const [faqOpen, setFaqOpen] = useState<number | null>(0);

  return (
    <main className="klientender-landing">
      <section className="hero" id="top">
        <header className="topbar">
          <a className="logo" href="#top" aria-label="Клиентендер — на главную"><span className="logo-mark"><i /><i /><i /></span><span>клиент<span className="logo-accent">ендер</span></span></a>
          <nav className="nav-links" aria-label="Главное меню">
            <a href="#possibilities">Возможности</a><a href="#how">Как это работает</a><a href="#for-whom">Кому подходит</a><a href="#questions">Вопросы</a>
          </nav>
          {signedIn ? <Link to="/tenders" className="top-login">Открыть кабинет <span>↗</span></Link> : <button type="button" className="top-login" onClick={() => setTopple(true)}>Войти <span>↗</span></button>}
        </header>

        <div className="hero-copy">
          <h1>С кем работаем сегодня?</h1>
          <p>Находите новые тендеры и узнавайте, когда закупки объявляют ваши действующие клиенты.</p>
        </div>

        <div className={`box-stage ${boxesFallen ? "box-stage-fallen" : ""}`}>
          <div className="entry-layer" inert={!boxesFallen}><EntryForm signedIn={signedIn} /></div>
          <div className="scene-wrap"><SceneBoundary fallback={<button className="scene-bypass" onClick={() => setBoxesFallen(true)}><ParcelFallback /></button>}><ClientOnly fallback={<ParcelFallback />}><Suspense fallback={<ParcelFallback />}><BoxScene key={sceneKey} topple={topple} onFallen={() => setBoxesFallen(true)} /></Suspense></ClientOnly></SceneBoundary></div>
          {!boxesFallen && <button type="button" className="interaction-hint" onClick={() => setTopple(true)}><span className="hint-cursor">✳</span> Проведите по коробкам или нажмите, чтобы открыть вход</button>}
          {boxesFallen && <button className="rebuild" type="button" onClick={() => { setBoxesFallen(false); setTopple(false); setSceneKey(k => k + 1); }}>Сложить коробки снова ↗</button>}
        </div>
        <div className="hero-bottom"><span>Поиск закупок. Совпадения с клиентами. Новые возможности.</span><a href="#about">Узнать о сервисе ↓</a></div>
      </section>

      <section className="intro-section section-pad" id="about">
        <div className="section-kicker">НЕ ПРОСТО ПОИСК ТЕНДЕРОВ</div>
        <div className="intro-grid"><h2>Ваши клиенты уже<br />покупают. <span>Узнайте, что.</span></h2><div className="intro-text"><p>«Клиентендер» помогает находить закупки на электронных площадках и сопоставлять заказчиков с вашей клиентской базой.</p><p>Вы видите не только новые возможности рынка, но и тендеры компаний, с которыми уже работаете. Это помогает вовремя связаться с клиентом и обсудить его потребность.</p></div></div>
        <div className="proof-line"><div><strong>21</strong><span>готовое направление<br />для поиска</span></div><div><strong>5</strong><span>площадок, доступных<br />для поиска сейчас</span></div><div><strong>3</strong><span>источника клиентской<br />базы для подключения</span></div><div><strong>1</strong><span>единый список<br />найденных закупок</span></div></div>
      </section>

      <section className="features-section section-pad" id="possibilities">
        <div className="section-kicker">ВОЗМОЖНОСТИ СЕРВИСА</div><div className="section-heading"><h2>Всё важное для работы<br />с тендерами — <span>в одном месте.</span></h2><p>От первого поиска до понятного списка закупок и совпадений с вашими клиентами.</p></div>
        <div className="feature-grid">{features.map((f) => <article className="feature-card" key={f.n}><span className="feature-number">{f.n}</span><div className="feature-icon">{["⌕","◎","↗","▤","⌘","↓"][Number(f.n)-1]}</div><h3>{f.title}</h3><p>{f.text}</p></article>)}</div>
      </section>

      <section className="match-section section-pad" id="how"><div className="match-copy"><div className="section-kicker">ГЛАВНОЕ ОТЛИЧИЕ</div><h2>Ваш клиент.<br /><span>Его тендер.</span><br />Ваш следующий шаг.</h2><p>Добавьте клиентскую базу — и сервис сравнит её с заказчиками найденных закупок. Совпадения появятся в отдельном списке вместе с доступными контактами и сведениями о тендере.</p><ul><li>Точное совпадение по ИНН</li><li>Дополнительная проверка по названию компании</li><li>Контактные данные и ответственный менеджер, если они есть в базе</li></ul></div>
        <div className="match-visual"><div className="match-card card-client"><span className="mini-label">ВАША КЛИЕНТСКАЯ БАЗА</span><div className="company-avatar">С</div><strong>ООО «Север»</strong><small>Ваш действующий клиент</small><span className="inn">ИНН ···· 4821</span></div><div className="match-connector"><span>Совпадение по ИНН</span><b>↔</b></div><div className="match-card card-tender"><span className="mini-label">НАЙДЕННАЯ ЗАКУПКА</span><div className="tender-tag">Новый тендер</div><strong>Поставка оборудования</strong><small>Заказчик: ООО «Север»</small><div className="tender-meta"><span>Цена</span><b>2 450 000 ₽</b></div><div className="tender-meta"><span>Статус</span><b className="status-new">Новый</b></div></div><span className="match-example">Пример сопоставления</span><div className="match-stamp">НАЙДЕНО<br /><strong>СОВПАДЕНИЕ</strong></div></div>
      </section>

      <section className="workflow-section section-pad"><div className="section-kicker">ПОНЯТНЫЙ ПОРЯДОК РАБОТЫ</div><h2>От поиска до нового<br /><span>повода для разговора.</span></h2><div className="workflow-grid"><article><b>01</b><h3>Настройте поиск</h3><p>Выберите отрасль, площадки, ключевые слова и период публикации.</p></article><article><b>02</b><h3>Добавьте клиентов</h3><p>Загрузите таблицу или внесите компании вручную. Для точности укажите ИНН.</p></article><article><b>03</b><h3>Изучите совпадения</h3><p>Посмотрите, кто из ваших клиентов объявил закупку, и откройте её карточку.</p></article><article><b>04</b><h3>Возьмите в работу</h3><p>Добавьте заметку, отметьте избранное и выберите статус закупки.</p></article></div></section>

      <section className="sources-section section-pad"><div className="sources-copy"><div className="section-kicker">ИСТОЧНИКИ ЗАКУПОК</div><h2>Несколько площадок.<br /><span>Один рабочий список.</span></h2><p>Сервис объединяет результаты поиска с подключённых электронных площадок. Сейчас поиск доступен по пяти источникам. Среди них — Российский аукционный дом с закупками по 44-ФЗ и 223-ФЗ. Перечень и доступность площадок могут меняться.</p></div><div className="source-list">{sources.map((s, i) => <div className="source-row" key={s}><span className="source-index">0{i+1}</span><strong>{s}</strong><span className="source-status"><i /> Поиск доступен</span></div>)}</div></section>

      <section className="industries-section section-pad"><div className="section-kicker">ПОИСК ПО ВАШЕЙ СФЕРЕ</div><div className="industries-head"><h2>21 направление.<br /><span>Ваши ключевые слова.</span></h2><p>Выберите отрасль — сервис предложит стартовый набор поисковых фраз. Его можно изменить и дополнить под товары или услуги вашей компании.</p></div><div className="industry-cloud">{industries.map((x, i) => <span key={x} className={i === 0 || i === 3 || i === 8 ? "industry-highlight" : ""}>{x}</span>)}</div></section>

      <section className="audience-section section-pad" id="for-whom"><div className="section-kicker">ДЛЯ КОМАНДЫ И РУКОВОДИТЕЛЯ</div><h2>Полезен каждому,<br /><span>кто работает с клиентами и закупками.</span></h2><div className="audience-grid"><article><span>01 / ПРОДАЖИ</span><h3>Отделу продаж</h3><p>Получайте новые поводы связаться с действующими клиентами и обсуждать их актуальные закупки.</p></article><article><span>02 / ЗАКУПКИ</span><h3>Тендерному специалисту</h3><p>Собирайте тендеры из нескольких источников, отбирайте актуальные закупки и выгружайте рабочий список.</p></article><article><span>03 / УПРАВЛЕНИЕ</span><h3>Руководителю бизнеса</h3><p>Следите за спросом в своей отрасли и видьте закупочную активность компаний из клиентской базы.</p></article></div></section>

      <section className="integrations-section section-pad"><div className="integration-copy"><div className="section-kicker">ВАША КЛИЕНТСКАЯ БАЗА</div><h2>Работайте с теми<br /><span>данными, которые уже есть.</span></h2><p>Клиентов можно добавить вручную, загрузить из таблицы или использовать предусмотренные подключения к вашим рабочим системам.</p><p className="integration-note">Подключения к Битрикс24, amoCRM и 1С предусмотрены в сервисе; их работу с реальными аккаунтами необходимо проверить перед полноценным запуском.</p></div><div className="integration-stack"><div className="integration-item"><span className="integration-symbol bitrix">Б</span><strong>Битрикс24</strong><span>Клиенты и реквизиты</span><b>↗</b></div><div className="integration-item"><span className="integration-symbol amo">а</span><strong>amoCRM</strong><span>Компании и контакты</span><b>↗</b></div><div className="integration-item"><span className="integration-symbol one">1С</span><strong>1С</strong><span>Справочник контрагентов</span><b>↗</b></div><div className="integration-item"><span className="integration-symbol file">▤</span><strong>Таблица Excel или CSV</strong><span>Загрузка клиентской базы</span><b>↗</b></div></div></section>

      <section className="faq-section section-pad" id="questions"><div className="section-kicker">ЧАСТЫЕ ВОПРОСЫ</div><div className="faq-layout"><h2>Коротко<br /><span>о главном.</span></h2><div className="faq-list">{[
        ["Что делает сервис?", "Он помогает искать тендеры на подключённых электронных площадках, сохранять закупки в личном списке и находить среди заказчиков компании из вашей клиентской базы."],
        ["Как находятся совпадения с клиентами?", "В первую очередь по ИНН. Если ИНН отсутствует хотя бы у одной стороны, сервис может сравнить названия компаний. Такие совпадения нужно проверить вручную."],
        ["Можно ли загрузить свою базу клиентов?", "Да. Клиентов можно добавить вручную или загрузить таблицей Excel либо CSV. Также предусмотрены подключения к Битрикс24, amoCRM и 1С."],
        ["По каким площадкам доступен поиск?", "На дату описания поиск работает по пяти источникам: B2B-Center, TenderGuru, Onlinecontract, Российский аукционный дом и ЭТП МОЛЛ. Доступность зависит от работы самих площадок."],
        ["Сервис сам подаёт заявку на участие в тендере?", "Нет. Сервис помогает находить и обрабатывать закупки, но не подаёт заявки и не участвует в торгах. Решение об участии и подача документов остаются за вашей компанией."],
        ["Все ли подключения уже проверены?", "Нет. Поиск по пяти площадкам предусмотрен в текущей версии. Подключения клиентских баз к реальным аккаунтам Битрикс24, amoCRM и 1С требуют приёмочной проверки."],
      ].map((item, i) => <article className={`faq-item ${faqOpen === i ? "faq-active" : ""}`} key={item[0]}><button type="button" onClick={() => setFaqOpen(faqOpen === i ? null : i)} aria-expanded={faqOpen === i}><span>{item[0]}</span><b>{faqOpen === i ? "−" : "+"}</b></button>{faqOpen === i && <p>{item[1]}</p>}</article>)}</div></div></section>

      <ClientOnly fallback={<div className="conveyor-placeholder" />}><Suspense fallback={<div className="conveyor-placeholder" />}><ConveyorBelt /></Suspense></ClientOnly>

      <section className="final-cta section-pad"><div className="cta-orbit orbit-one"/><div className="cta-orbit orbit-two"/><div className="section-kicker">НАЧНИТЕ СВОЙ РАБОЧИЙ ДЕНЬ ПО-НОВОМУ</div><h2>С кем работаем сегодня?</h2><p>Найдите закупки своих клиентов и не упускайте новые возможности для бизнеса.</p><a href="#top" className="cta-button">Перейти к началу <span>↑</span></a></section>

      <footer className="footer"><a className="logo footer-logo" href="#top"><span className="logo-mark"><i/><i/><i/></span><span>клиент<span className="logo-accent">ендер</span></span></a><p>Поиск тендеров и совпадений с клиентской базой.</p><span>© 2026 Клиентендер</span></footer>
    </main>
  );
}
