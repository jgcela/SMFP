// GET /api/app/v1/version — the oldest app version that still works with this
// server. Older apps ask the family to update from the store. Not tied to a
// school, so the app can ask before a school is chosen. Set APP_MIN_VERSION
// (for example "1.2.0") when a change of the API needs a new app.
import { appJson } from "../../../../../lib/app-api";

export const dynamic = "force-dynamic";

const VERSION = /^\d+\.\d+\.\d+$/;

export async function GET() {
  const min = process.env.APP_MIN_VERSION?.trim() ?? "";
  return appJson({ api: 1, minVersion: VERSION.test(min) ? min : "1.0.0" });
}
