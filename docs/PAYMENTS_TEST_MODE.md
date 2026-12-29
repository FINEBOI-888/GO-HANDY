# Go Handy payment integration (test mode)

## Commercial rules
- Service labour: customer pays Go Handy after approving the artisan's quote. Go Handy records 15%; the artisan share is 85%.
- The first assessment period remains free; no assessment fee is charged here.
- Service payout is created as held only after the customer confirms completion. A booking dispute blocks a held payout.
- Materials: the customer pays through the marketplace checkout for one vendor per order. The vendor subaccount receives the vendor share and Go Handy receives the 15% platform charge.
- Service and materials are separate order/payment types and separate records.

## Required environment
Configure the API server only:
- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY
- PAYSTACK_MODE=test
- PAYSTACK_SECRET_KEY=sk_test_...
- PORT (optional)
- CORS_ALLOWED_ORIGINS

Never put the Paystack secret or Supabase service-role key in Expo public environment variables or the mobile app bundle. Do not use live keys in this feature branch.

## Routes
- POST /payments/service/initialize { bookingId }
- POST /payments/materials/initialize { vendorId, items: [{ productId, quantity }] }
- POST /payments/verify/:reference
- POST /payments/service/payout-account { bankCode, accountNumber }
- POST /payments/service/:bookingId/confirm-completion
- POST /payments/webhook (configure this URL in the Paystack test dashboard)

The API captures the raw request body and verifies the x-paystack-signature header using HMAC SHA-512 before processing events. Payment verification is server-side and checks reference, NGN currency, amount and success status.

## Important setup and operational limits
1. Apply supabase/migrations/0003_dual_stream_payments.sql to a staging Supabase project after reviewing it against the existing schema. Do not apply directly to production.
2. Register each marketplace vendor as a Paystack subaccount and store its subaccount code in marketplace_vendors.paystack_subaccount_code. Vendor orders are single-vendor; multi-vendor baskets must be split into separate orders/transactions.
3. Confirm the Paystack split settings, fees and settlement behavior in the merchant test account. The vendor receives the 85% share less provider fees where applicable; Go Handy's platform charge is 15% of the materials subtotal.
4. Artisan transfers require a verified recipient and sufficient available Paystack balance. A transfer request being accepted is not the same as bank settlement.
5. This initial version records service payout holds and initiates a transfer only after completion and account registration. Reconcile ambiguous network timeouts against Paystack transfer status before retrying. Do not automatically retry a transfer with a new reference.
6. Refunds, partial refunds, chargeback case management, transfer reconciliation jobs, vendor onboarding/subaccount provisioning, customer-facing checkout UI, admin reconciliation UI and end-to-end tests remain follow-up work.
7. Paystack product eligibility, Nigerian regulatory requirements and the legal treatment of marketplace funds must be reviewed before live launch. Test-mode code is not authorization to hold or distribute live customer funds.

## Test checklist
- Test a paid quote with the exact NGN amount and verify that the booking only moves to in_progress after server-side verification.
- Verify wrong customer, wrong reference, wrong amount, wrong currency and unsuccessful transactions are rejected.
- Replay charge.success and confirm duplicate events do not create duplicate payment rows.
- Verify one vendor's product cannot be ordered through another vendor's subaccount.
- Verify materials order split and commission ledger amounts for a sample order.
- Confirm completion creates one held payout record; disputed bookings must not release it.
- Verify Paystack transfer success/failure/reversal webhooks update the existing payout.
- Test insufficient balance, missing payout recipient and provider timeout handling.
