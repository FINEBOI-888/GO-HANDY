# Go Handy API

The Go Handy Express API powers authenticated AI staff task execution. It must run as a private server-side service; never put its service-role key or OpenAI API key in the Expo app.

## Required environment

Copy `.env.example` to `.env` in this directory and set:

- `PORT`: hosting-provider port (defaults to 4000).
- `OPENAI_API_KEY`: server-only OpenAI API key.
- `OPENAI_MODEL`: model enabled for the account and compatible with the Responses API.
- `SUPABASE_URL`: Go Handy Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: server-only Supabase service-role key. Never expose it to the client or commit it.
- `CORS_ALLOWED_ORIGINS`: comma-separated exact browser origins. Keep this restricted to deployed Go Handy app origins; do not use a wildcard in production.

## Build and run

From this directory:

```sh
npm ci
npm run build
npm start
```

Configure the host to run `npm run build` during build, `npm start` at runtime, and `/health` as its health-check path.

## API endpoints

- `GET /health`: process health check; does not expose secrets.
- `GET /agents`: agent role catalogue.
- `GET /admin/agent-tasks`: admin-only task queue.
- `GET /admin/agent-reports`: admin-only reports.
- `POST /admin/agent-tasks`: admin-only task creation.
- `POST /admin/agent-tasks/:id/run`: admin-only task execution.
- `POST /ai/message`: authenticated AI assistance.

Admin endpoints validate the Supabase access token and check the user's current `profiles.role = 'admin'` value server-side. The service-role key stays on the server.

## Current capability boundary

Agent runs generate and save AI reports. The agents do not currently have connected tools to execute live marketplace operations. Booking changes, refunds, payments, provider approval, account enforcement, and other sensitive actions continue through existing authorised workflows and human review.

## Frontend configuration

Set `EXPO_PUBLIC_API_URL` in the Expo app environment to the HTTPS base URL assigned to this API host, without a trailing slash. Add that exact app origin to `CORS_ALLOWED_ORIGINS` for web builds. Native mobile clients do not enforce browser CORS, but must still use HTTPS and authenticated requests.
