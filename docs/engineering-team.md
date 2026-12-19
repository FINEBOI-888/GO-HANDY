# Go Handy AI Engineering Crew

This repository includes specialist agent profiles for GitHub Copilot cloud agent and Claude Code. They are reusable AI roles for focused implementation, investigation and review. They are not human employees or separate GitHub accounts.

## Engineering leadership
- **Dr. Adrian Cole — Chief Technology Officer / Engineering Lead**: architecture, technical priorities, review coordination and release readiness.

## Specialist engineers
- **Maya Chen — Principal Mobile Engineer**: Expo, React Native, Expo Router, customer/provider journeys, native and web behavior.
- **Ethan Okafor — Backend & API Engineer**: Express, TypeScript, API contracts, server-side authorization and integrations.
- **Priya Shah — Database & Security Engineer**: Supabase Postgres, RLS, grants, Auth, migrations, privacy and data integrity.
- **Daniel Brooks — DevOps & CI/CD Engineer**: GitHub Actions, dependency and build pipelines, Cloudflare Workers/Pages and release safety.
- **Sofia Martinez — QA & Test Automation Engineer**: regression strategy, type/build checks, integration/E2E tests, accessibility and test quality.
- **Liam O'Connor — Product UI/UX Engineer**: interaction design, usability, responsive layouts, accessibility and design consistency.
- **Noor Hassan — AI Platform Engineer**: agent architecture, prompts, tool boundaries, evaluation, observability and safe AI integration.

## How to use them
- On GitHub, select a custom Copilot agent from the Agents interface, or assign a well-scoped issue to Copilot and choose the specialist profile where available.
- With Claude Code, invoke the matching project subagent by its name from a repository checkout.
- Use Adrian to coordinate a multi-discipline task. For substantial changes, ask Sofia to independently review the implementation and Daniel to inspect CI/release implications.
- Agents must work on isolated feature branches and submit pull requests. The repository owner reviews and approves merges.

## Important capability boundary
These profiles give Copilot and Claude Code reusable specialist instructions. They do not create standalone cloud workers, GitHub users, external contractor accounts, or an autonomous production engineering service. They work when the relevant Copilot/Claude product and account entitlement are enabled. Agent results and code must still be reviewed and validated.
