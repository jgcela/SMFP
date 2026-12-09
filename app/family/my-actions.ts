"use server";
// What an approved family can do on "My family". Every action reads the family
// from the session (currentFamily) and only touches rows of that family.
// Children are added by the school, not here. The rules live in
// lib/family-submissions.ts, shared with the phone apps.
import { revalidatePath } from "next/cache";
import { currentFamily, type Family } from "../../lib/family";
import { saveDetailsFor, sendAbsenceFor, sendRequestFor, type MyResult } from "../../lib/family-submissions";

export type { MyResult };

async function family(): Promise<Family> {
  const f = await currentFamily();
  if (!f) throw new Error("Your session has ended or your account is not active. Sign in again.");
  return f;
}
const fail = (e: unknown): MyResult => ({ error: e instanceof Error ? e.message : "Something went wrong. Try again." });
const done = (r: MyResult) => {
  if (r.ok) revalidatePath("/family");
  return r;
};

export async function saveFamilyDetails(fd: FormData): Promise<MyResult> {
  try {
    return done(await saveDetailsFor(await family(), {
      parentNames: fd.get("parent_names"), phone: fd.get("phone"),
      contact2Name: fd.get("contact2_name"), contact2Phone: fd.get("contact2_phone"), contact2Relation: fd.get("contact2_relation"),
    }));
  } catch (e) { return fail(e); }
}

export async function reportAbsence(fd: FormData): Promise<MyResult> {
  try {
    return done(await sendAbsenceFor(await family(), {
      childId: fd.get("child_id"), dateFrom: fd.get("date_from"), dateTo: fd.get("date_to"), reason: fd.get("reason"), note: fd.get("note"),
    }));
  } catch (e) { return fail(e); }
}

export async function makeRequest(fd: FormData): Promise<MyResult> {
  try {
    return done(await sendRequestFor(await family(), {
      type: fd.get("type"), date: fd.get("date"), childId: fd.get("child_id"), message: fd.get("message"),
    }));
  } catch (e) { return fail(e); }
}
