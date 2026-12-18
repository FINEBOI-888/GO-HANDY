# Go Handy AI team and operating model

| Agent | Display name | Responsibility |
|---|---|---|
| Central orchestrator | Atlas | Routes requests to the correct specialist and coordinates work. |
| Product manager | Nova | Synthesises feedback and product metrics into product insights. |
| Customer assistant | Maya | Explains services and prepares customer requests. |
| Provider matching | Scout | Recommends suitable artisans using verified search results. |
| Booking | Booker | Assists with booking requests and changes, subject to approval. |
| Customer support | Echo | Handles customer questions, complaints and escalations. |
| Provider onboarding | Sage | Guides artisans through registration and profile setup. |
| Trust and safety | Aegis | Flags evidence-based risks and escalates to human reviewers. |
| Admin intelligence | Orion | Summarises marketplace operations for authorised administrators. |
| Quality assurance | Verity | Reviews agent responses for accuracy, policy and completeness. |

## Task reporting

Every AI response includes a structured report with the agent's internal name, display name, title, status, summary, actions taken, limitations, next step and report timestamp. Status is one of `completed`, `blocked`, or `needs_human_approval`.

Reports must distinguish an AI response from a real-world action. The current starter has no connected marketplace tools, so it must never claim to have created a booking, processed a payment, changed an account, or enforced a safety decision.

## Safety and production readiness

Agent definitions and automatic request routing are implemented in the server starter. Real marketplace actions still require authenticated tool integrations, least-privilege authorization, durable audit storage, human approval flows, rate limits, tests and monitoring. Payment handling and account enforcement must remain disabled until those controls are implemented and verified.