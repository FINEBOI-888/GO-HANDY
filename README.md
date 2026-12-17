# Go Handy

A Nigeria-first services marketplace starter connecting customers with trusted artisans and service professionals.

## Project status

This repository contains an early-stage Expo/React Native frontend, an Express/TypeScript backend scaffold, Supabase schema migration, and product/AI-agent documentation. It is a starter foundation, not a production-ready marketplace. Authentication, live bookings, payments, provider verification, notifications, and operational AI workflows still require implementation and configuration.

## Structure

- `app/` — Expo Router customer/provider starter screens
- `src/` — shared domain and Supabase helpers
- `server/` — Express API and AI-agent scaffolding
- `supabase/migrations/` — initial database schema and row-level security policies
- `docs/` — product scope and AI-agent design notes

## Local setup

1. Install Node.js (LTS) and dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set the Supabase URL and anon key.
3. Start the app with `npm run start` (or `npm run web` for the web target).
4. For the API, enter `server/`, install dependencies, copy `server/.env.example` to `server/.env`, configure the required values, then run `npm run dev`.
5. Apply the SQL migration in `supabase/migrations/0001_initial_schema.sql` to a Supabase project before using database features.

Never commit real API keys, passwords, service-role keys, or payment credentials. The included `.env.example` files contain placeholders only.

## Nigeria-first product direction

The interface is intended for Nigerian customers and service providers, with NGN currency and locally configurable service areas. Payment gateway integration (for example, Paystack or Flutterwave) is not activated in this starter.

## AI agents

The backend includes an initial agent registry and orchestrator structure. Configure a server-side OpenAI API key only in the backend environment. Do not expose it in the mobile app.
