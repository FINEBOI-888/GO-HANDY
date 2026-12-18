# Go Handy — Cloudflare Workers Builds preview

This Expo Router application exports a static web build to `dist/`. Cloudflare Workers Builds deploys that folder as static assets using the root `wrangler.jsonc` file.

## Workers Builds settings

- Git repository: `FINEBOI-888/GO-HANDY`
- Production branch for the initial test: `deploy/cloudflare-pages`
- Root directory: `/` (repository root)
- Build command: `npm run build:web`
- Deploy command: `npx wrangler deploy`
- Preview command: `npx wrangler preview`
- Enable preview builds: yes, for testing non-production branches
- Cloudflare Access protection: off for a public test preview

The `wrangler.jsonc` file points Workers to `./dist/` and enables single-page-application fallback routing for Expo Router paths.

## Build variables

Set these under the Worker's build variables and secrets so Expo can include the public Supabase client configuration in the web bundle:

- `EXPO_PUBLIC_SUPABASE_URL`: the Go Handy Supabase project URL
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`: the Supabase publishable/anon client key (public client key only)

These are build-time values. Never add the Supabase service-role key or the OpenAI API key to `EXPO_PUBLIC_*` values or the browser bundle.

## First build after setup

After changing and saving the production branch or build configuration in Cloudflare, push a new commit to `deploy/cloudflare-pages` to trigger the first build with those settings. Cloudflare applies saved build settings to the next build.

## Important scope

This deployment is a web preview of the Expo frontend. It does not deploy the Express server. The AI request API needs a separate server runtime and server-side secrets. The secured agent-report reading Edge Function remains hosted by Supabase.

The isolated `deploy/cloudflare-pages` branch is for this test deployment. Do not change the production app's primary GitHub branch or merge into `main` until the web build and browser QA pass.
