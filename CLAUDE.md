# Go Handy engineering rules

Go Handy is a Nigeria-first home-services marketplace built with Expo / React Native / Expo Router / TypeScript, Supabase Auth and Postgres with RLS, and an Express / TypeScript API. Read the root README and current package scripts before starting. Inspect the working tree and preserve all existing user changes.

## Safety and quality
- Work on the task branch. Never reset, clean, force-push, or overwrite unrelated work.
- Reproduce failures and find the root cause before editing.
- Use strict types; do not hide failures with `any`, ignored TypeScript errors, disabled lint/test steps, or `continue-on-error`.
- Treat RLS, database grants, server-side role checks, and ownership predicates as security boundaries. Hiding UI is not authorization.
- Never expose service-role keys, OpenAI keys, payment credentials, customer addresses, private provider documents, or booking details in client code or logs.
- Commit reviewed database changes as SQL migrations. Do not make undocumented production database changes.
- Do not invent data, booking/payment results, deployment success, or configuration.
- Keep changes small, testable, and compatible with both native and web targets.

## Validation
Inspect scripts first. Run the relevant Expo compatibility, root TypeScript, server TypeScript, dependency audit, and targeted tests/builds. Report PASS / FAIL / NOT RUN accurately; never claim unrun tests passed. Include useful failure excerpts.

## Git and release discipline
Create or use a dedicated feature branch, add tests, and open a reviewable pull request. Do not merge, change the default branch, touch production secrets, or deploy to production without explicit owner approval. Confirm Cloudflare build configuration and Wrangler Worker name before suggesting deployment. “Zero errors” means every required check on the exact current commit is green.
