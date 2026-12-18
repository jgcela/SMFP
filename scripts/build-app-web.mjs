// Builds the web version of the phone app (mobile/) into public/app, so families
// can try it at /app in any browser (also on an iPhone before the App Store).
// Runs before each build (npm "prebuild"), before list-public.mjs. The app calls
// the API of the same site, so no address is needed.
import { execSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";

const mobile = path.join(process.cwd(), "mobile");
const out = path.join(process.cwd(), "public", "app");
if (!existsSync(path.join(mobile, "package.json"))) {
  console.log("build-app-web: no mobile/ folder, skipped");
  process.exit(0);
}
rmSync(out, { recursive: true, force: true });
const env = { ...process.env, EXPO_OFFLINE: "1", CI: "1", NODE_ENV: "production" };
delete env.EXPO_PUBLIC_API_URL;
execSync("npm ci --no-audit --no-fund --include=dev", { cwd: mobile, stdio: "inherit", env });
execSync(`npx expo export -p web --output-dir "${out}"`, { cwd: mobile, stdio: "inherit", env });
console.log("build-app-web: public/app ready");
