# Local Supabase development

This project uses a local Supabase stack for development and security testing. The local stack is separate from the hosted Go Handy project.

## Prerequisites

- Docker Desktop (or another Docker-compatible runtime) running.
- Supabase CLI installed and available as `supabase`.
- Node.js version supported by the repository.

## Start a clean local database

From the repository root:

```bash
supabase --version
supabase start
supabase status
supabase db reset
```

`supabase db reset` recreates only the local database, applies the repository migrations in order, and runs `supabase/seed.sql` if one is configured. Do not run `supabase db push`, `supabase link`, or any command with `--remote` as part of local setup.

## Configure the API locally

Use the local API URL and keys printed by `supabase status`. Set the server environment in `server/.env` (which must remain untracked):

```dotenv
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_SERVICE_ROLE_KEY=<local-secret-key-from-supabase-status>
```

Never put the local secret/service-role key in the Expo app, a committed `.env` file, screenshots, or public logs. The mobile app should use the local publishable/anon key, not the service-role key.

## Isolation rules

- Do not link the CLI to the hosted Go Handy project for local testing.
- Do not run remote database commands during local setup.
- Do not copy production users, bookings, phone numbers, documents, or other personal data into local development.
- Create disposable customer, provider, and administrator users only in local Auth, using the local Auth admin API or local Studio.
- Keep any test passwords and generated keys out of Git.
- Stop the local stack with `supabase stop` when it is not needed. This preserves local data; `supabase db reset` deletes and recreates the local database.

## Current scope and verification

The repository currently contains the application migrations. The local stack has not yet been started or reset from this environment, so migration compatibility and live Auth/RLS integration tests must be marked unverified until the commands above have been run successfully.

Official guide: https://supabase.com/docs/guides/local-development/cli-workflows
