// What an approved family can send or change on "My family", shared by the
// website (app/family/my-actions.ts) and the phone apps (/api/app/v1/family/...).
// Each function only touches rows of the family it is given. Which children an
// adult may act for is decided only by lib/student-access.ts.
import { checkPhone } from "./contact";
import { db } from "./db";
import type { Family } from "./family";
import { ABSENCE_REASONS, checkDate, checkRange, REQUEST_TYPES } from "./my-family";
import { childForAdult } from "./student-access";

export type MyResult = { ok?: string; error?: string; field?: string };

const clean = (v: unknown, max: number) => String(v ?? "").trim().replace(/[ \t]+/g, " ").slice(0, max);

export type DetailsInput = { parentNames?: unknown; phone?: unknown; contact2Name?: unknown; contact2Phone?: unknown; contact2Relation?: unknown };

export async function saveDetailsFor(f: Family, input: DetailsInput): Promise<MyResult> {
  const parents = clean(input.parentNames, 200);
  const phone = clean(input.phone, 40);
  const c2name = clean(input.contact2Name, 100);
  const c2phone = clean(input.contact2Phone, 40);
  const c2rel = clean(input.contact2Relation, 60);
  if (!parents) return { error: "Write the parents' names.", field: "parent_names" };
  const p = checkPhone(phone);
  if (p) return { error: p, field: "phone" };
  if (c2name || c2phone || c2rel) {
    if (!c2name) return { error: "Write the name of the second adult, or leave the three fields empty.", field: "contact2_name" };
    const p2 = checkPhone(c2phone);
    if (p2) return { error: `Second adult: ${p2}`, field: "contact2_phone" };
  }
  await db()`
    update families set parent_names = ${parents}, phone = ${phone},
      contact2_name = ${c2name}, contact2_phone = ${c2phone}, contact2_relation = ${c2rel}
    where id = ${f.id}`;
  return { ok: "Family details saved." };
}

export type AbsenceInput = { childId?: unknown; dateFrom?: unknown; dateTo?: unknown; reason?: unknown; note?: unknown };

export async function sendAbsenceFor(f: Family, input: AbsenceInput): Promise<MyResult> {
  const childId = Number(input.childId || 0);
  const from = String(input.dateFrom ?? "");
  const to = String(input.dateTo || from);
  const reason = String(input.reason ?? "");
  const note = clean(input.note, 1000);
  const child = Number.isInteger(childId) && childId > 0
    ? await childForAdult(db(), { familyId: f.id, userId: f.userId, schoolId: f.schoolId }, childId) : null;
  if (!child) return { error: "Choose which child will be absent.", field: "child_id" };
  const e = checkRange(from, to);
  if (e) return { error: e, field: "date_from" };
  if (!Object.hasOwn(ABSENCE_REASONS, reason)) return { error: "Choose the reason.", field: "reason" };
  if (reason === "other" && !note) return { error: "Add a short note to explain the reason.", field: "note" };
  await db()`
    insert into family_submissions (school_id, year_id, family_id, child_id, child_name, kind, category, date_from, date_to, message)
    values (${f.schoolId}, (select id from school_years where school_id = ${f.schoolId} and status = 'active'), ${f.id}, ${childId}, ${child.name}, 'absence', ${reason}, ${from}, ${to}, ${note})`;
  return { ok: `Absence sent for ${child.name}. The school will see it in its list.` };
}

export type RequestInput = { type?: unknown; date?: unknown; childId?: unknown; message?: unknown };

export async function sendRequestFor(f: Family, input: RequestInput): Promise<MyResult> {
  const type = String(input.type ?? "");
  const date = String(input.date ?? "");
  const childId = Number(input.childId || 0);
  const message = clean(input.message, 1000);
  if (!Object.hasOwn(REQUEST_TYPES, type)) return { error: "Choose the type of request.", field: "type" };
  const e = checkDate(date, "the date");
  if (e) return { error: e, field: "date" };
  if (!message) return { error: "Write the message for the school.", field: "message" };
  let childName = "";
  if (childId) {
    const c = Number.isInteger(childId) && childId > 0
      ? await childForAdult(db(), { familyId: f.id, userId: f.userId, schoolId: f.schoolId }, childId) : null;
    if (!c) return { error: "Choose a child from your list, or “Whole family”.", field: "child_id" };
    childName = c.name;
  }
  await db()`
    insert into family_submissions (school_id, year_id, family_id, child_id, child_name, kind, category, date_from, date_to, message)
    values (${f.schoolId}, (select id from school_years where school_id = ${f.schoolId} and status = 'active'), ${f.id}, ${childId || null}, ${childName}, 'request', ${type}, ${date}, ${date}, ${message})`;
  return { ok: "Request sent. You can follow its status below." };
}
