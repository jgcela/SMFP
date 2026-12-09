// GET /s/<code>/api/app/v1/family — "My family": the family's details, the
// children this adult may see (lib/student-access.ts), and what the family sent
// this year (absences and requests) with the school's answer. Also the choices
// the app offers in its forms.
import { activeYear, appJson, requireAppFamily } from "../../../../../lib/app-api";
import { db } from "../../../../../lib/db";
import { ABSENCE_REASONS, categoryLabel, formatRange, KIND_LABEL, REQUEST_TYPES, STATUS_LABEL, todayIn, when, type SubmissionRow } from "../../../../../lib/my-family";
import { visibleChildren } from "../../../../../lib/student-access";

export const dynamic = "force-dynamic";

export async function GET() {
  const r = await requireAppFamily();
  if (r.response) return r.response;
  const f = r.family;
  const y = await activeYear(f.schoolId);
  if (!y) return appJson({ error: { code: "not-found", message: "School not found." } }, 404);
  const tz = y.timezone || "UTC";
  const [[details], children, sent] = await Promise.all([
    db()<{ parentNames: string; phone: string; contact2Name: string; contact2Phone: string; contact2Relation: string }[]>`
      select parent_names as "parentNames", phone, contact2_name as "contact2Name", contact2_phone as "contact2Phone", contact2_relation as "contact2Relation"
      from families where id = ${f.id}`,
    visibleChildren(db(), { familyId: f.id, userId: f.userId, schoolId: f.schoolId }),
    db()<SubmissionRow[]>`
      select id, kind, category, child_name as "childName", date_from::text as "dateFrom", date_to::text as "dateTo",
        message, status, created_at::text as "createdAt", status_at::text as "statusAt"
      from family_submissions where family_id = ${f.id} and year_id = ${y.id}
      order by created_at desc, id desc limit 200`,
  ]);
  return appJson({
    family: { id: f.id, name: f.name, email: f.email, ...details },
    children: children.map(({ id, name, grade, teacher }) => ({ id, name, grade, teacher })),
    sent: sent.map((s) => ({
      id: s.id, kind: s.kind, kindLabel: KIND_LABEL[s.kind], category: s.category, categoryLabel: categoryLabel(s.kind, s.category),
      childName: s.childName, dateFrom: s.dateFrom, dateTo: s.dateTo, dates: formatRange(s.dateFrom, s.dateTo), message: s.message,
      status: s.status, statusLabel: STATUS_LABEL[s.status], sentAt: when(s.createdAt, tz), changedAt: s.statusAt ? when(s.statusAt, tz) : "",
    })),
    choices: {
      absenceReasons: Object.entries(ABSENCE_REASONS).map(([key, label]) => ({ key, label })),
      requestTypes: Object.entries(REQUEST_TYPES).map(([key, label]) => ({ key, label })),
    },
    today: todayIn(tz),
  });
}
