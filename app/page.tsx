import { PortalPage, portalMetadata } from "./portal-page";

// Built for each visit: the school comes from the address (/s/<code>/, proxy.ts).
export const dynamic = "force-dynamic";

export const generateMetadata = () => portalMetadata("home");

export default function Home() {
  return <PortalPage view="home" />;
}
