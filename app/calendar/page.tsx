import { PortalPage, portalMetadata } from "../portal-page";

// The school's calendar as its own page of the family portal (same data as the home page).
export const dynamic = "force-dynamic";

export const generateMetadata = () => portalMetadata("calendar");

export default function Page() {
  return <PortalPage view="calendar" />;
}
