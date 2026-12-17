"use server";
// "Sync now" for a school that reads its families from a data source (lib/sis).
// Only staff of this school, only this school's rows.
import { revalidatePath } from "next/cache";
import { db } from "../../../lib/db";
import { requireStaff } from "../../../lib/staff";
import { describeSync, recordSyncError, syncSchool } from "../../../lib/sis/sync";

export type SyncResult = { ok?: string; error?: string };

export async function syncFromSource(): Promise<SyncResult> {
  let staff;
  try { staff = await requireStaff(); } catch (e) { return { error: e instanceof Error ? e.message : "Sign in again." }; }
  const by = staff.name || staff.email;
  try {
    const s = await syncSchool(db(), staff.schoolId, by);
    revalidatePath("/admin/families");
    return { ok: `Synced: ${describeSync(s)}` };
  } catch (e) {
    const [row] = await db()<{ sis_source: string }[]>`select sis_source from schools where id = ${staff.schoolId}`;
    const msg = await recordSyncError(db(), staff.schoolId, row?.sis_source ?? "", by, e);
    console.error(`[sis] sync of school ${staff.schoolId}: ${msg}`);
    return { error: `The sync did not finish: ${msg}` };
  }
}
