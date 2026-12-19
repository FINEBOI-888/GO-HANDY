# Go Handy — GitHub Copilot instructions

## Product and stack
Go Handy is a Nigeria-first home-services marketplace. The mobile/web client uses Expo, React Native, Expo Router and TypeScript. Supabase provides Auth, Postgres, RLS, Storage and Realtime. The server is an Express/TypeScript API with server-only OpenAI and Supabase credentials. The product uses NGN and is launching market-first in Port Harcourt.

## Before changing code
1. Inspect the current branch, working tree and relevant files before editing.
2. Read the root README, the relevant package scripts, and any related Supabase migrations.
3. Identify the smallest reproducible failure and explain the root cause before changing files.
4. Preserve existing user work. Never use destructive reset/clean commands, force-push, overwrite unrelated changes, or commit secrets.
5. Never assume that a file, dependency, route, environment variable, migration or integration exists. Inspect it first.

## Engineering rules
- Use strict TypeScript types; do not silence errors with `any`, `@ts-ignore`, blanket casts, or disabled checks unless there is a documented, unavoidable boundary.
- Follow existing Expo Router and React Native patterns. Keep web and native behavior compatible.
- Treat Supabase Row Level Security and grants as security boundaries. Never rely on hidden buttons or route guards alone.
- Never expose Supabase service-role keys, OpenAI keys, payment secrets, private provider documents, customer addresses, or booking data in client code or logs.
- Database changes require a reviewed SQL migration in `supabase/migrations/`. Do not make undocumented production schema changes.
- Keep authentication and authorization server-side for privileged actions. Validate ownership and roles on every sensitive endpoint.
- Do not invent marketplace data, test credentials, successful payments, bookings, deployments, or approvals.
- Do not weaken CI by skipping tests, marking failing steps as continue-on-error, or returning success on errors.
- Avoid dependency upgrades unless they solve a confirmed issue. Prefer compatible, minimal, pinned changes.

## Validation
Inspect available scripts first. Where present, run:
- root Expo compatibility check: `npx expo install --check`
- root TypeScript check: `npm run typecheck`
- API TypeScript check: `cd server && npm run typecheck`
- production dependency audit for each package: `npm audit --omit=dev`
- relevant unit, integration, end-to-end and build checks.

Report each check as PASS, FAIL, or NOT RUN. Never describe an unrun check as passed. Include the exact failing command and concise error when a check fails.

## Branch and release discipline
- Work on the branch assigned to the task or create a dedicated feature branch.
- Keep changes scoped and reviewable. Add tests with bug fixes.
- Open a pull request with summary, root cause, test results and deployment risks.
- Do not merge pull requests, change the default branch, modify production secrets, or deploy to production without explicit owner approval.
- Keep Cloudflare preview and production deployment settings distinct. Confirm Wrangler configuration and Worker name before proposing a deployment.
- Never declare “zero errors” until all required checks on the exact current commit have completed successfully.
