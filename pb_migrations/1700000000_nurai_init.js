/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const t = (name, extra) => Object.assign({ name, type: "text" }, extra || {});
  const patients = new Collection({
    type: "base", name: "patients",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      t("tg_id", { required: true }), t("tg_name"), t("tg_username"), t("phone"), t("fio"),
      { name: "age", type: "number" }, { name: "height", type: "number" },
      t("stage"), t("concerns"), t("goal"), t("meds"), t("doctor_type"),
      { name: "consent", type: "bool" }, { name: "consent_at", type: "date" },
      { name: "last_seen", type: "date" },
      { name: "state", type: "json", maxSize: 5000000 },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_patients_tg ON patients (tg_id)"],
  });
  app.save(patients);

  const diary = new Collection({
    type: "base", name: "diary",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      t("tg_id", { required: true }), t("fio"), t("date", { required: true }),
      { name: "filled", type: "bool" }, t("mood"), t("anxiety"),
      { name: "flashes", type: "number" }, { name: "flashes_night", type: "number" }, { name: "flashes_strong", type: "number" },
      { name: "sleep_h", type: "number" }, { name: "wakes", type: "number" }, t("wake_why"),
      t("period"), t("symptoms"), t("meds_taken"),
      { name: "water", type: "number" }, { name: "steps", type: "number" }, { name: "move_min", type: "number" },
      { name: "strength", type: "bool" }, t("note"),
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_diary_day ON diary (tg_id, date)"],
  });
  app.save(diary);

  const sos = new Collection({
    type: "base", name: "sos",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [ t("tg_id", { required: true }), t("fio"), t("time"), t("type"), { name: "intensity", type: "number" } ],
    indexes: ["CREATE UNIQUE INDEX idx_sos ON sos (tg_id, time, type)"],
  });
  app.save(sos);
}, (app) => {
  ["sos", "diary", "patients"].forEach((n) => { try { app.delete(app.findCollectionByNameOrId(n)) } catch (e) {} });
});
