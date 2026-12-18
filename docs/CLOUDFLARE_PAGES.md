# Go Handy — Cloudflare Workers Builds preview

This Expo Router application exports a static web build to `dist/`. Cloudflare Workers Builds deploys that folder as static assets using the root `wrangler.jsonc` file.

## Workers Builds settings

- Git repository: `FINEBOI-888/GO-HANDY`
- Production branch for the initial test: `deploy/cloudflare-pages`
- Root directory: `/` (repository root)
- Build command: `npm run build:web`
- Deploy command: `npx wrangler deploy`
- Preview command: `npx wrangler preview`

The `wrangler.jsonc` file points Workers to `./dist/` and enables single-page-application fallback routing for Expo Router paths.

## Build variables

Set these under the Worker's build variables and secrets:

- `EXPO_PUBLIC_SUPABASE_URL`: the Go Handy Supabase project URL
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`: the Supabase publishable/anon client key (public client key only)

Never add the Supabase service-role key or the OpenAI API key to `EXPO_PUBLIC_*` values or the browser bundle.

## Web static rendering

The shared Supabase client uses browser localStorage when running on web and a guarded server-side storage adapter during Expo Router static rendering. Android and iOS continue using AsyncStorage. This prevents the build-time Node renderer from accessing the browser `window` global through native AsyncStorage.

## Important scope

This deployment is a web preview of the Expo frontend. It does not deploy the Express server. The AI request API needs a separate server runtime and server-side secrets. The secured agent-report reading Edge Function remains hosted by Supabase.

The isolated `deploy/cloudflare-pages` branch is for this test deployment. Do not merge into `main` until the web build and browser QA pass.
