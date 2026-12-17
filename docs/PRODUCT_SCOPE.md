# Go Handy initial product scope

## Marketplace roles
- Customer: discover services, compare providers, request bookings, pay, review and raise support cases.
- Provider/artisan: create a profile, list services, define service areas and availability, respond to bookings and receive payouts.
- Admin/reviewer: verify providers, manage reports and disputes, review marketplace health.

## Nigeria-first requirements
- NGN amounts stored as numeric values with explicit currency semantics.
- Phone number onboarding should support Nigerian numbers and later international expansion.
- Location model must support states, cities/LGAs and provider-defined service areas.
- Payment gateway must be selected and configured before live transactions. Do not store card details.

## Booking lifecycle
requested → accepted → in_progress → completed
requested → declined
requested/accepted → cancelled
in_progress/completed → disputed

## Safety baseline
- Least-privilege access and database row-level security.
- Server-only secrets.
- Audit log for sensitive admin and AI actions.
- Human review for identity, fraud, safety, payment disputes and account sanctions.