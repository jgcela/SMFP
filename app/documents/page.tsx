import { PortalPage, portalMetadata } from "../portal-page";

// The school's documents as its own page of the family portal (same data as the home page).
export const dynamic = "force-dynamic";

export const generateMetadata = () => portalMetadata("documents");

export default function Page() {
  return <PortalPage view="documents" />;
}
