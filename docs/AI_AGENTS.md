# Go Handy AI agent operating model

| Agent | Responsibility | Guardrail |
|---|---|---|
| Central orchestrator | Routes user requests | Cannot bypass specialist permissions |
| Product manager | Synthesises feedback and product metrics | Read-only recommendations |
| Customer assistant | Explains services and prepares requests | No invented prices or availability |
| Provider matching | Finds suitable providers | Only ranks verified search results |
| Booking | Helps create/change bookings | Confirmation and approval before writes |
| Customer support | Handles complaints and escalations | Sensitive cases go to a human |
| Provider onboarding | Guides artisan registration | Uploads/status require verification |
| Trust & safety | Flags suspicious or unsafe activity | Human makes enforcement decisions |
| Admin intelligence | Summarises operations | Admin-only, least-privilege data |
| Quality assurance | Reviews agent responses | Blocks unsupported claims and unsafe actions |

The current server contains agent definitions and a basic LLM call path. It does not yet connect business tools, authentication, durable conversation memory, audit logging, or human approval UI. Those are required before enabling real-world actions.