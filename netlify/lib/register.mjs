// Joe's Register: Buyers (people wanting to buy a horse) and Clients (people he teaches).
// Each person is one record in Netlify Blobs, with a dated activity timeline.
export const KINDS = { buyer: "buyers", client: "clients" };
export async function regStore(kind) {
  const { getStore } = await import("@netlify/blobs");
  return getStore({ name: KINDS[kind] || "buyers", consistency: "strong" });
}
export const adminOk = (req) => {
  const pw = process.env.ADMIN_PASSWORD || process.env.VOUCHER_ADMIN_PASSWORD;
  return !!pw && req.headers.get("x-admin-password") === pw;
};
export const newId = (p = "r") => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, n);
const num = (x) => { const n = Number(String(x == null ? "" : x).replace(/[^0-9.]/g, "")); return isFinite(n) && n > 0 ? n : null; };
const on = (x) => x === true || x === 1 || x === "1" || x === "on" || x === "true";
const date = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(String(x || "")) ? String(x) : "");

export const STATUSES = {
  buyer: ["New", "Contacted", "Viewing booked", "Offer made", "Bought", "Gone cold"],
  client: ["Active", "Occasional", "Lapsed", "Prospect"],
};
export const LOG_TYPES = ["Note", "Call", "WhatsApp", "Email", "Viewing", "Offer", "Lesson", "Clinic", "Competition"];

const common = (b, kind) => ({
  name: clean(b.name, 80), phone: clean(b.phone, 40), email: clean(b.email, 120), location: clean(b.location, 80),
  source: clean(b.source, 40), status: STATUSES[kind].includes(b.status) ? b.status : STATUSES[kind][0],
  level: clean(b.level, 60), nextOn: date(b.nextOn), nextWhat: clean(b.nextWhat, 120), notes: clean(b.notes, 800),
});

export function cleanRecord(b, kind) {
  if (kind === "client") return {
    ...common(b, kind),
    horse: clean(b.horse, 120), services: clean(b.services, 120), often: clean(b.often, 40),
    goals: clean(b.goals, 300), birthday: clean(b.birthday, 20),
    // Livery package
    livOn: on(b.livOn), livPkg: clean(b.livPkg, 60), livPrice: num(b.livPrice), livPer: clean(b.livPer, 20),
    livSince: date(b.livSince), livExtras: clean(b.livExtras, 400),
    // Training package and lesson rate
    trOn: on(b.trOn), trPkg: clean(b.trPkg, 60), trPrice: num(b.trPrice), trPer: clean(b.trPer, 20),
    trLessons: clean(b.trLessons, 40), trRate: num(b.trRate), trLength: clean(b.trLength, 20), trNotes: clean(b.trNotes, 400),
  };
  return {
    ...common(b, kind),
    type: clean(b.type, 60), breed: clean(b.breed, 80), sex: clean(b.sex, 30),
    ageMin: num(b.ageMin), ageMax: num(b.ageMax), heightMin: num(b.heightMin), heightMax: num(b.heightMax),
    budgetMin: num(b.budgetMin), budgetMax: num(b.budgetMax), when: clean(b.when, 40), rider: clean(b.rider, 120),
    horses: Array.isArray(b.horses) ? b.horses.slice(0, 20).map((h) => ({ slug: clean(h.slug, 60), name: clean(h.name, 80), note: clean(h.note, 120) })).filter((h) => h.slug || h.name) : [],
  };
}

// Spreadsheet export (CSV opens straight in Excel or Numbers)
const ukDate = (t) => (t ? new Date(t).toLocaleDateString("en-GB", { timeZone: "Europe/London" }) : "");
const ukIso = (s) => (s ? s.split("-").reverse().join("/") : "");
const lastContact = (p) => (p.log || []).reduce((a, l) => (l.d > a ? l.d : a), p.created || 0);
const activity = (p) => (p.log || []).slice().sort((a, b) => b.d - a.d).map((l) => `${ukDate(l.d)} ${l.t}: ${l.p}`).join("\n");
// Excel drops the leading 0 from a phone number written as digits only, so keep it as text
const phoneCell = (p) => (/^\+?\d+$/.test(p.phone || "") ? `="${p.phone}"` : p.phone || "");
const yes = (v) => (v ? "Yes" : "");
const COLS = {
  buyer: [
    ["Name", "name"], ["Phone", phoneCell], ["Email", "email"], ["Location", "location"], ["Found us via", "source"], ["Status", "status"],
    ["Looking for", "type"], ["Breed", "breed"], ["Sex", "sex"], ["Age from", "ageMin"], ["Age to", "ageMax"], ["Height from", "heightMin"], ["Height to", "heightMax"],
    ["Level", "level"], ["Budget from £", "budgetMin"], ["Budget to £", "budgetMax"], ["Buying", "when"], ["Rider", "rider"], ["Must haves", "notes"],
    ["Horses interested", (p) => (p.horses || []).map((h) => h.name + (h.note ? ` (${h.note})` : "")).join("; ")],
    ["Next follow-up", (p) => ukIso(p.nextOn)], ["Follow-up about", "nextWhat"],
    ["Added", (p) => ukDate(p.created)], ["Last contact", (p) => ukDate(lastContact(p))], ["Activity (newest first)", activity],
  ],
  client: [
    ["Name", "name"], ["Phone", phoneCell], ["Email", "email"], ["Location", "location"], ["Found us via", "source"], ["Status", "status"],
    ["Horse(s)", "horse"], ["Trains with Joe", "services"], ["How often", "often"], ["Level", "level"], ["Goals", "goals"], ["Birthday", "birthday"], ["Notes", "notes"],
    ["On livery", (p) => yes(p.livOn)], ["Livery package", "livPkg"], ["Livery price £", "livPrice"], ["Livery charged", "livPer"], ["Livery started", (p) => ukIso(p.livSince)], ["Livery extras", "livExtras"],
    ["Training package", (p) => (p.trOn ? p.trPkg : "")], ["Lessons included", "trLessons"], ["Package price £", "trPrice"], ["Package charged", "trPer"],
    ["Lesson rate £", "trRate"], ["Lesson length", "trLength"], ["Training notes", "trNotes"],
    ["Next check-in", (p) => ukIso(p.nextOn)], ["Check-in about", "nextWhat"],
    ["Added", (p) => ukDate(p.created)], ["Last contact", (p) => ukDate(lastContact(p))], ["Activity (newest first)", activity],
  ],
};
const cell = (v) => { const s = v == null ? "" : String(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export function toCSV(kind, people) {
  const cols = COLS[kind];
  const rows = people.slice().sort((a, b) => String(a.name).localeCompare(String(b.name)))
    .map((p) => cols.map(([, k]) => cell(typeof k === "function" ? k(p) : p[k])).join(","));
  return "﻿" + [cols.map(([h]) => cell(h)).join(","), ...rows].join("\r\n");
}
export async function allPeople(kind) {
  const store = await regStore(kind);
  const { blobs } = await store.list();
  return (await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })))).filter(Boolean);
}
