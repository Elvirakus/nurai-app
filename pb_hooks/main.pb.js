/// <reference path="../pb_data/types.d.ts" />

// Пациентка открыла мини-апп: вернуть её сохранённый дневник
routerAdd("POST", "/api/nurai/load", (e) => {
  const u = require(`${__hooks}/nurai_utils.js`);
  const body = e.requestInfo().body || {};
  const tg = u.verifyTg(body.initData, $os.getenv("TG_BOT_TOKEN"), 86400);
  if (!tg) return e.json(401, { error: "telegram" });
  const user = JSON.parse(tg.user || "{}");
  let rec = null;
  try { rec = $app.findFirstRecordByData("patients", "tg_id", String(user.id)) } catch (err) {}
  if (!rec) return e.json(200, { state: null, phone: "" });
  rec.set("last_seen", new Date().toISOString());
  $app.save(rec);
  return e.json(200, { state: rec.get("state"), phone: rec.get("phone") });
});

// Сохранить дневник: целиком (для приложения) и по строкам (для таблиц)
routerAdd("POST", "/api/nurai/sync", (e) => {
  const u = require(`${__hooks}/nurai_utils.js`);
  const token = $os.getenv("TG_BOT_TOKEN");
  const body = e.requestInfo().body || {};
  const tg = u.verifyTg(body.initData, token, 86400);
  if (!tg) return e.json(401, { error: "telegram" });
  const S = body.state;
  if (!S || typeof S !== "object" || !S.consent || S.sample) return e.json(400, { error: "state" });
  const user = JSON.parse(tg.user || "{}");
  const id = String(user.id);
  const p = S.profile || {};
  const data = {
    tg_id: id,
    tg_name: [user.first_name, user.last_name].filter(Boolean).join(" "),
    tg_username: user.username || "",
    fio: p.fio || "", age: Number(p.age) || 0, height: Number(p.height) || 0,
    stage: p.stage || "", concerns: (p.concerns || []).join(", "), goal: p.goal || "",
    meds: (S.meds || []).map((m) => [m.name, m.dose, m.when].filter(Boolean).join(" ")).join("; "),
    doctor_type: ({ g: "Гинеколог", e: "Эндокринолог", t: "Терапевт" })[S.docType] || "",
    consent: true, last_seen: new Date().toISOString(), state: S,
  };
  // телефон принимаем только подписанный Telegram
  if (body.contact) {
    const c = u.verifyTg(body.contact, token, 0);
    if (c && c.contact) { const ct = JSON.parse(c.contact); if (String(ct.user_id) === id && ct.phone_number) data.phone = String(ct.phone_number) }
  }
  $app.runInTransaction((tx) => {
    let isNew = false;
    try { tx.findFirstRecordByData("patients", "tg_id", id) } catch (err) { isNew = true }
    if (isNew) data.consent_at = new Date().toISOString();
    u.upsert(tx, "patients", "tg_id={:t}", { t: id }, data);
    const days = S.days || {};
    const only = Array.isArray(body.days) ? body.days : Object.keys(days);
    only.forEach((d) => { if (days[d] && /^\d{4}-\d{2}-\d{2}$/.test(d)) u.upsert(tx, "diary", "tg_id={:t} && date={:d}", { t: id, d: d }, u.dayRow(id, p.fio, d, days[d], S.meds)) });
    (S.sos || []).slice(-200).forEach((s) => u.upsert(tx, "sos", "tg_id={:t} && time={:m} && type={:y}", { t: id, m: String(s.ts), y: String(s.type) }, { tg_id: id, fio: p.fio || "", time: String(s.ts), type: String(s.type), intensity: Number(s.int) || 0 }));
  });
  return e.json(200, { ok: true });
});

// Выгрузка таблиц в Excel (CSV): /api/nurai/export/patients?key=...
routerAdd("GET", "/api/nurai/export/{table}", (e) => {
  const u = require(`${__hooks}/nurai_utils.js`);
  const key = $os.getenv("EXPORT_KEY");
  if (!key || e.request.url.query().get("key") !== key) return e.json(403, { error: "key" });
  const cols = {
    patients: [["fio","ФИО"],["tg_name","Имя в Telegram"],["tg_username","Ник"],["phone","Телефон"],["age","Возраст"],["height","Рост"],["stage","Этап"],["concerns","Что беспокоит"],["goal","Цель"],["meds","Лекарства"],["doctor_type","Врач"],["consent_at","Согласие дано"],["created","Регистрация"],["last_seen","Последний вход"],["tg_id","Telegram ID"]],
    diary: [["fio","ФИО"],["date","Дата"],["filled","День заполнен"],["mood","Настроение"],["anxiety","Тревога"],["flashes","Приливы"],["flashes_night","Ночные приливы"],["flashes_strong","Сильные приливы"],["sleep_h","Сон, ч"],["wakes","Пробуждения"],["wake_why","Что будило"],["period","Месячные"],["symptoms","Симптомы"],["meds_taken","Приняла лекарства"],["water","Вода, стаканов"],["steps","Шаги"],["move_min","Движение, мин"],["strength","Силовая"],["note","Заметка"],["tg_id","Telegram ID"]],
    sos: [["fio","ФИО"],["time","Когда"],["type","Тип"],["intensity","Сила 1–3"],["tg_id","Telegram ID"]],
  }[e.request.pathValue("table")];
  if (!cols) return e.json(404, { error: "table" });
  const name = e.request.pathValue("table");
  const rows = $app.findRecordsByFilter(name, "id != ''", name === "patients" ? "-created" : (name === "diary" ? "tg_id,-date" : "tg_id,-time"), 100000, 0);
  e.response.header().set("Content-Type", "text/csv; charset=utf-8");
  e.response.header().set("Content-Disposition", `attachment; filename="nurai-${name}.csv"`);
  return e.string(200, u.csv(rows, cols));
});
