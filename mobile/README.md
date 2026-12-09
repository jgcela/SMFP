# FAMITENLY phone app (Expo)

One app for every school (name provisional). The family types the school's code,
signs in with the same account as the school's website, and sees the school's
content in its own colours. It talks only to the API in `docs/app-api.md`.

- `src/app/`: screens (Expo Router). `src/lib/`: API, session, theme. `src/ui/`: building blocks.
- Server address: `EXPO_PUBLIC_API_URL` (default `https://smfp.vercel.app`).
- Builds: `.github/workflows/app-build.yml` (EAS Build, needs the `EXPO_TOKEN` secret).
- Checks: `npx tsc --noEmit`.
