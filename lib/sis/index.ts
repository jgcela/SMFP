// Picks the data source of a school (schools.sis_source) and builds it.
//   none      -> the school has no data source (families come from sign-ups or the FACTS file)
//   mock      -> made-up data; ONLY for a school marked as demo (schools.is_demo)
//   oneroster -> a OneRoster 1.2 server (settings in schools.sis_config, secrets in env)
//   facts     -> FACTS (not available yet)
import type { RosterSource } from "./adapter";
import { FactsAdapter } from "./facts-adapter";
import { MockAdapter, type MockConfig } from "./mock";
import { OneRosterAdapter, type OneRosterConfig } from "./oneroster-adapter";

export type SourceSetting = "none" | "mock" | "oneroster" | "facts";
export type SchoolSource = { slug: string; name: string; isDemo: boolean; source: SourceSetting; config: Record<string, unknown> };

export const SOURCE_LABEL: Record<SourceSetting, string> = {
  none: "None", mock: "Demo data (made up)", oneroster: "OneRoster server", facts: "FACTS",
};

const envKey = (slug: string, what: string) => `SIS_${slug.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_${what}`;

export function sourceFor(s: SchoolSource, env: Record<string, string | undefined> = process.env): RosterSource | null {
  switch (s.source) {
    case "mock":
      // Made-up people must never be mixed with a real school's families.
      if (!s.isDemo) throw new Error("Demo data can only be used by a demo school.");
      return new MockAdapter({ ...(s.config as MockConfig), schoolName: s.name });
    case "oneroster":
      return new OneRosterAdapter({
        ...(s.config as unknown as OneRosterConfig),
        clientId: env[envKey(s.slug, "CLIENT_ID")], clientSecret: env[envKey(s.slug, "CLIENT_SECRET")],
      });
    case "facts":
      return new FactsAdapter();
    default:
      return null;
  }
}
