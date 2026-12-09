// ---------- helpers for Nurai (loaded with require inside handlers) ----------
function utf8(str) {
  const out = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) { c = 0x10000 + ((c - 0xd800) << 10) + (str.charCodeAt(++i) - 0xdc00); }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}
const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function sha256(bytes) {
  const h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const l = bytes.length, m = bytes.slice(); m.push(0x80);
  while (m.length % 64 !== 56) m.push(0);
  const bits = l * 8;
  for (let i = 7; i >= 0; i--) m.push(i >= 4 ? 0 : (bits >>> (8 * i)) & 255);
  const w = new Array(64);
  for (let o = 0; o < m.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = (m[o+4*i] << 24) | (m[o+4*i+1] << 16) | (m[o+4*i+2] << 8) | m[o+4*i+3];
    for (let i = 16; i < 64; i++) {
      const a = w[i-15], b = w[i-2];
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
      w[i] = (w[i-16] + s0 + w[i-7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const t1 = (hh + S1 + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0]=(h[0]+a)|0; h[1]=(h[1]+b)|0; h[2]=(h[2]+c)|0; h[3]=(h[3]+d)|0; h[4]=(h[4]+e)|0; h[5]=(h[5]+f)|0; h[6]=(h[6]+g)|0; h[7]=(h[7]+hh)|0;
  }
  const out = [];
  h.forEach((v) => out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255));
  return out;
}
function hmac(key, msg) {
  if (key.length > 64) key = sha256(key);
  const k = key.slice(); while (k.length < 64) k.push(0);
  const ip = k.map((x) => x ^ 0x36), op = k.map((x) => x ^ 0x5c);
  return sha256(op.concat(sha256(ip.concat(msg))));
}
const hex = (b) => b.map((x) => (x < 16 ? "0" : "") + x.toString(16)).join("");

// Checks Telegram-signed data (initData or requestContact response). Returns params object or null.
function verifyTg(raw, token, maxAgeSec) {
  if (!raw || !token) return null;
  const pairs = String(raw).split("&").map((p) => { const i = p.indexOf("="); return [decodeURIComponent(p.slice(0, i)), decodeURIComponent(p.slice(i + 1).replace(/\+/g, " "))]; });
  const obj = {}; pairs.forEach(([k, v]) => (obj[k] = v));
  const hash = obj.hash; if (!hash) return null;
  const dcs = pairs.filter(([k]) => k !== "hash").map(([k, v]) => k + "=" + v).sort().join("\n");
  const secret = hmac(utf8("WebAppData"), utf8(token));
  if (hex(hmac(secret, utf8(dcs))) !== hash) return null;
  if (maxAgeSec && Date.now() / 1000 - Number(obj.auth_date || 0) > maxAgeSec) return null;
  return obj;
}

const MOODS = ["", "Тяжело", "Грустно", "Нормально", "Хорошо", "Отлично"];
const ANX = ["Нет", "Лёгкая", "Заметная", "Сильная", "Очень сильная"];
const FLOW = { none: "Нет", spot: "Мажущие", light: "Слабые", mid: "Средние", heavy: "Обильные" };

function dayRow(tgId, fio, date, d, meds) {
  const fl = Array.isArray(d.flashes) ? d.flashes : [];
  const taken = (meds || []).filter((m) => d.meds && d.meds[m.id]).map((m) => m.name);
  return {
    tg_id: tgId, fio: fio || "", date: date, filled: !!d.saved,
    mood: MOODS[d.mood] || "", anxiety: d.anx >= 0 ? ANX[d.anx] || "" : "",
    flashes: fl.length, flashes_night: fl.filter((f) => f.night).length, flashes_strong: fl.filter((f) => f.i >= 3).length,
    sleep_h: Number(d.sleepH) || 0, wakes: Number(d.wakes) || 0, wake_why: (d.wakeWhy || []).join(", "),
    period: FLOW[d.flow] || "", symptoms: (d.symptoms || []).join(", "), meds_taken: taken.join(", "),
    water: Number(d.water) || 0, steps: Number(d.steps) || 0, move_min: Number(d.moveMin) || 0,
    strength: !!d.strength, note: String(d.note || "").slice(0, 2000),
  };
}

function upsert(app, coll, filter, params, data) {
  let rec;
  try { rec = app.findFirstRecordByFilter(coll, filter, params) } catch (e) { rec = new Record(app.findCollectionByNameOrId(coll)) }
  let changed = rec.isNew();
  Object.keys(data).forEach((k) => { const cur = rec.get(k); if (changed || String(cur) !== String(data[k])) { rec.set(k, data[k]); changed = true } });
  if (changed) app.save(rec);
  return rec;
}

const STAGES = { pre: "Пременопауза", early: "Ранняя перименопауза", late: "Поздняя перименопауза", meno: "Менопауза", post: "Постменопауза" };
const SOS = { flash: "Прилив", night: "Ночная потливость", anx: "Паника, тревога", sleep: "Бессонница", heart: "Сердцебиение", heavy: "Обильное кровотечение", pmb: "Кровь после менопаузы" };
function nice(key, v) {
  if (v === true) return "Да"; if (v === false) return "Нет";
  if (key === "stage") return STAGES[v] || v;
  if (key === "type") return SOS[v] || v;
  if (["consent_at", "created", "last_seen"].indexOf(key) >= 0 && v) {
    const d = new Date(String(v).replace(" ", "T")); if (isNaN(d)) return v;
    const t = new Date(d.getTime() + 5 * 3600 * 1000).toISOString(); return t.slice(0, 10) + " " + t.slice(11, 16);
  }
  return v;
}
function csv(rows, cols) {
  const q = (v) => { v = v === null || v === undefined ? "" : String(v); return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v };
  return "﻿" + [cols.map((c) => q(c[1])).join(";")].concat(rows.map((r) => cols.map((c) => q(nice(c[0], r.get(c[0])))).join(";"))).join("\r\n");
}

module.exports = { verifyTg, dayRow, upsert, csv, sha256, hmac, utf8, hex };
