# Cloudflare Pages preview

This project is an Expo Router application. The web build is exported as static files to `dist/`.

## Cloudflare Pages Git build settings

- Repository: `FINEBOI-888/GO-HANDY`
- Branch for the initial test deployment: `deploy/cloudflare-pages`
- Root directory: `/` (repository root)
- Framework preset: `None` / `No framework`
- Build command: `npm run build:web`
- Build output directory: `dist`
- Build system: current default Pages build image

Add these build environment variables in the Pages project settings if using Supabase features in the web app:

- `EXPO_PUBLIC_SUPABASE_URL`: the Go Handy Supabase project URL
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`: the Supabase publishable/anon key (public client key only)

Never add the Supabase service-role key or the OpenAI API key to Expo/Pages public environment variables.

## Important scope

This Pages project is a web preview of the Expo frontend. It does not deploy the Express server. The AI request API needs a separate server runtime and server-side secrets. Supabase already hosts the secured report-reading Edge Function.

Do not use Cloudflare Workers Builds defaults (`npx wrangler deploy` and `npx wrangler preview`) for this Pages project. Those are Worker build commands, not Pages' static-site build configuration.

The isolated `deploy/cloudflare-pages` branch is for this test deployment. Do not switch the production app's primary GitHub branch or merge into `main` until the web export and browser QA pass.
