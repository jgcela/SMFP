// Who sees each event and document: the place for the grade filter.
//
// Planned (not built yet): each family sees whole-school events and documents plus
// those for the grades of its own children (a family with nobody in preschool does
// not see preschool events). What is needed first:
//  - an audience on events and documents ("all", or a list of grades), chosen in the
//    staff panel or taken from FACTS (CalendarEvent has AudienceClass / GradeLevels);
//  - the grades of the signed-in family's children (child_years.grade, from FACTS);
//  - a "Whole school" switch so a family can still see everything.
// Anything without an audience stays "all", so nothing is ever hidden by mistake.
import type { PortalData } from "./portal";

export type Audience = "all" | string[];

/** The portal's data as a family should see it. Today: everything, for everyone. */
export function forFamily(data: PortalData, _grades: string[] | null = null): PortalData {
  return data;
}
