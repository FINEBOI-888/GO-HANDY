import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { supabaseAdmin, verifyUser } from './lib/supabase.js';

type PaystackData<T> = { status: boolean; message?: string; data: T };
type Tx = { id: number; status: string; reference: string; amount: number; currency: string };
type RawRequest = Request & { rawBody?: Buffer };
const router = Router();
const BPS = 1500;
const partnerSharePercent = 85;

function secret() {
  const value = process.env.PAYSTACK_SECRET_KEY;
  if (!value || process.env.PAYSTACK_MODE !== 'test' || !value.startsWith('sk_test_')) throw new Error('Payments are locked to Paystack test mode. Configure a test secret and PAYSTACK_MODE=test.');
  return value;
}
async function requestPaystack<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch('https://api.paystack.co' + path, { ...init, headers: { Authorization: 'Bearer ' + secret(), 'Content-Type': 'application/json', ...(init.headers || {}) } });
  const body = await response.json() as PaystackData<T>;
  if (!response.ok || !body.status) throw new Error(body.message || 'Paystack request failed');
  return body.data;
}
async function userFor(req: Request, res: Response) {
  const token = (req.header('authorization') || '').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) { res.status(401).json({ error: 'Sign in is required.' }); return null; }
  const user = await verifyUser(token);
  if (!user) { res.status(401).json({ error: 'Session invalid or expired.' }); return null; }
  return user;
}
function shares(amount: number) { const fee = Math.round(amount * BPS / 10000); return { commission_kobo: fee, partner_net_kobo: amount - fee }; }

async function verifyAndApply(reference: string, tx: Tx) {
  const { data: p, error } = await supabaseAdmin.from('payments').select('*').eq('provider_reference', reference).maybeSingle();
  if (error) throw error; if (!p) throw new Error('Unknown payment reference');
  if (tx.status !== 'success' || tx.reference !== reference || tx.amount !== p.amount_kobo || tx.currency !== 'NGN') throw new Error('Verified transaction does not match the expected payment');
  if (p.status !== 'paid') {
  const { error: updateError } = await supabaseAdmin.from('payments').update({ status: 'paid', provider_transaction_id: String(tx.id), provider_payload: tx, paid_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', p.id).neq('status', 'paid');
  if (updateError) throw updateError;
  }
  if (p.payment_kind === 'materials' && p.order_id) { const result = await supabaseAdmin.from('marketplace_orders').update({ status: 'paid', updated_at: new Date().toISOString() }).eq('id', p.order_id); if (result.error) throw result.error; }
  if (p.payment_kind === 'service' && p.booking_id) { const result = await supabaseAdmin.from('bookings').update({ status: 'in_progress', updated_at: new Date().toISOString() }).eq('id', p.booking_id).eq('status', 'accepted'); if (result.error) throw result.error; }
  return p;
}

router.post('/service/initialize', async (req, res) => {
  try { const user = await userFor(req, res); if (!user) return;
    const input = z.object({ bookingId: z.string().uuid() }).safeParse(req.body); if (!input.success) return res.status(400).json({ error: 'A valid booking ID is required.' });
    const { data: booking, error } = await supabaseAdmin.from('bookings').select('id,customer_id,provider_id,status,quote_amount_ngn,quote_approved_at').eq('id', input.data.bookingId).eq('customer_id', user.id).maybeSingle();
    if (error) throw error; if (!booking || !booking.provider_id || !booking.quote_approved_at || !['accepted','in_progress'].includes(booking.status) || Number(booking.quote_amount_ngn) <= 0) return res.status(409).json({ error: 'Only your assigned booking with an approved quotation can be paid.' });
    const existing = await supabaseAdmin.from('payments').select('status,provider_reference,authorization_url').eq('booking_id', booking.id).eq('payment_kind', 'service').maybeSingle(); if (existing.error) throw existing.error;
    if (existing.data?.status === 'paid') return res.status(409).json({ error: 'This booking is already paid.' });
    if (existing.data?.status === 'pending' && existing.data.authorization_url) return res.json({ reference: existing.data.provider_reference, authorizationUrl: existing.data.authorization_url });
    const amount = Math.round(Number(booking.quote_amount_ngn) * 100); const amounts = shares(amount); const reference = 'ghs_' + crypto.randomUUID().replaceAll('-', '');
    const insert = await supabaseAdmin.from('payments').insert({ customer_id: user.id, payment_kind: 'service', booking_id: booking.id, amount_kobo: amount, commission_bps: BPS, ...amounts, provider_reference: reference, status: 'initializing' }); if (insert.error) throw insert.error;
    const tx = await requestPaystack<{authorization_url:string;access_code:string}>('/transaction/initialize', { method: 'POST', body: JSON.stringify({ email: user.email, amount, currency: 'NGN', reference, metadata: { payment_kind: 'service', booking_id: booking.id, customer_id: user.id } }) });
    const update = await supabaseAdmin.from('payments').update({ status: 'pending', authorization_url: tx.authorization_url, access_code: tx.access_code, updated_at: new Date().toISOString() }).eq('provider_reference', reference); if (update.error) throw update.error;
    return res.status(201).json({ reference, authorizationUrl: tx.authorization_url, accessCode: tx.access_code });
  } catch (e) { return res.status(400).json({ error: e instanceof Error ? e.message : 'Service payment initialization failed.' }); }
});

router.post('/materials/initialize', async (req, res) => {
  try { const user = await userFor(req, res); if (!user) return;
    const input = z.object({ vendorId: z.string().uuid(), items: z.array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(100) })).min(1).max(50) }).safeParse(req.body); if (!input.success) return res.status(400).json({ error: 'Vendor and valid product quantities are required.' });
    const { data: vendor, error: vendorError } = await supabaseAdmin.from('marketplace_vendors').select('id,paystack_subaccount_code').eq('id', input.data.vendorId).eq('is_active', true).maybeSingle(); if (vendorError) throw vendorError;
    if (!vendor?.paystack_subaccount_code) return res.status(409).json({ error: 'Vendor is not configured for split settlement.' });
    const ids = [...new Set(input.data.items.map(i => i.productId))]; const { data: products, error: productError } = await supabaseAdmin.from('marketplace_products').select('id,vendor_id,name,price_kobo').in('id', ids).eq('vendor_id', vendor.id).eq('is_active', true); if (productError) throw productError;
    if (!products || products.length !== ids.length) return res.status(400).json({ error: 'Unavailable product or product belongs to another vendor.' });
    const quantities = new Map(input.data.items.map(i => [i.productId, i.quantity])); const lines = products.map(p => ({ product_id: p.id, product_name: p.name, quantity: quantities.get(p.id) || 0, unit_price_kobo: Number(p.price_kobo), line_total_kobo: Number(p.price_kobo) * (quantities.get(p.id) || 0) }));
    const amount = lines.reduce((sum, line) => sum + line.line_total_kobo, 0); if (!Number.isSafeInteger(amount) || amount <= 0) return res.status(400).json({ error: 'Invalid order total.' }); const amounts = shares(amount);
    const { data: order, error: orderError } = await supabaseAdmin.from('marketplace_orders').insert({ customer_id: user.id, vendor_id: vendor.id, subtotal_kobo: amount, commission_bps: BPS, commission_kobo: amounts.commission_kobo, vendor_net_kobo: amounts.partner_net_kobo }).select('id').single(); if (orderError) throw orderError;
    const lineResult = await supabaseAdmin.from('marketplace_order_items').insert(lines.map(line => ({ ...line, order_id: order.id }))); if (lineResult.error) throw lineResult.error;
    const reference = 'ghm_' + crypto.randomUUID().replaceAll('-', ''); const paymentResult = await supabaseAdmin.from('payments').insert({ customer_id: user.id, payment_kind: 'materials', order_id: order.id, amount_kobo: amount, commission_bps: BPS, ...amounts, provider_reference: reference, status: 'initializing' }); if (paymentResult.error) throw paymentResult.error;
    const tx = await requestPaystack<{authorization_url:string;access_code:string}>('/transaction/initialize', { method: 'POST', body: JSON.stringify({ email: user.email, amount, currency: 'NGN', reference, subaccount: vendor.paystack_subaccount_code, transaction_charge: amounts.commission_kobo, bearer: 'account', metadata: { payment_kind: 'materials', order_id: order.id, vendor_id: vendor.id, customer_id: user.id } }) });
    const update = await supabaseAdmin.from('payments').update({ status: 'pending', authorization_url: tx.authorization_url, access_code: tx.access_code, updated_at: new Date().toISOString() }).eq('provider_reference', reference); if (update.error) throw update.error;
    return res.status(201).json({ orderId: order.id, reference, authorizationUrl: tx.authorization_url, accessCode: tx.access_code, commissionRate: '15%' });
  } catch (e) { return res.status(400).json({ error: e instanceof Error ? e.message : 'Materials payment initialization failed.' }); }
});

router.post('/verify/:reference', async (req, res) => {
  try { const user = await userFor(req, res); if (!user) return; const reference = String(req.params.reference || '');
    const { data: payment, error } = await supabaseAdmin.from('payments').select('customer_id').eq('provider_reference', reference).maybeSingle(); if (error) throw error; if (!payment || payment.customer_id !== user.id) return res.status(404).json({ error: 'Payment not found.' });
    const tx = await requestPaystack<Tx>('/transaction/verify/' + encodeURIComponent(reference), { method: 'GET' }); await verifyAndApply(reference, tx); return res.json({ reference, status: 'paid' });
  } catch (e) { return res.status(400).json({ error: e instanceof Error ? e.message : 'Payment verification failed.' }); }
});

router.post('/webhook', async (req: RawRequest, res) => {
  try { const raw = req.rawBody; const signature = req.header('x-paystack-signature'); if (!raw || !signature) return res.sendStatus(401);
    const digest = crypto.createHmac('sha512', secret()).update(raw).digest('hex'); const a = Buffer.from(digest, 'hex'); const b = Buffer.from(signature, 'hex'); if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.sendStatus(401);
    const event = req.body as { event?: string; data?: Record<string, unknown> };
    const reference = String(event.data?.reference || '');
    if (event.event === 'charge.success' && reference) {
      const tx = await requestPaystack<Tx>('/transaction/verify/' + encodeURIComponent(reference), { method: 'GET' });
      await verifyAndApply(reference, tx);
    } else if (['transfer.success','transfer.failed','transfer.reversed'].includes(String(event.event)) && reference) {
      const status = event.event === 'transfer.success' ? 'success' : event.event === 'transfer.reversed' ? 'reversed' : 'failed';
      const { error } = await supabaseAdmin.from('service_payouts').update({
        status, transfer_code: String(event.data?.transfer_code || '') || null,
        failure_reason: status === 'failed' ? 'Paystack reported transfer failure' : null,
        settled_at: status === 'success' ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      }).eq('transfer_reference', reference);
      if (error) throw error;
    } else if (event.event === 'charge.dispute.create' && reference) {
      const { data: payment, error } = await supabaseAdmin.from('payments').select('booking_id').eq('provider_reference', reference).maybeSingle();
      if (error) throw error;
      if (payment?.booking_id) {
        const { error: disputeError } = await supabaseAdmin.from('bookings').update({ status: 'disputed', updated_at: new Date().toISOString() }).eq('id', payment.booking_id).in('status', ['accepted','in_progress','completed']);
        if (disputeError) throw disputeError;
      }
    }
    return res.sendStatus(200);
  } catch (e) { return res.status(500).send(e instanceof Error ? e.message : 'Webhook failed.'); }
});

router.post('/service/payout-account', async (req,res) => {
  try {
    const user=await userFor(req,res); if(!user) return;
    const input=z.object({bankCode:z.string().trim().min(2).max(20),accountNumber:z.string().regex(/^\\d{10}$/)}).safeParse(req.body);
    if(!input.success) return res.status(400).json({error:'Enter a valid bank code and ten-digit account number.'});
    const {data:profile,error:profileError}=await supabaseAdmin.from('profiles').select('full_name,role,provider_status').eq('id',user.id).maybeSingle();
    if(profileError) throw profileError;
    if(!profile || profile.role!=='provider' || profile.provider_status!=='approved') return res.status(403).json({error:'Only approved artisans can register payout accounts.'});
    const recipient=await requestPaystack<{recipient_code:string;name:string;details?:{bank_name?:string}}>('/transferrecipient',{method:'POST',body:JSON.stringify({type:'nuban',name:profile.full_name || user.email || 'Go Handy artisan',account_number:input.data.accountNumber,bank_code:input.data.bankCode,currency:'NGN'})});
    const {error}=await supabaseAdmin.from('provider_payout_accounts').upsert({provider_id:user.id,paystack_recipient_code:recipient.recipient_code,verified_account_name:recipient.name,bank_name:recipient.details?.bank_name || 'Verified Nigerian bank',account_number_last4:input.data.accountNumber.slice(-4),updated_at:new Date().toISOString()});
    if(error) throw error;
    return res.status(201).json({verifiedAccountName:recipient.name,bankName:recipient.details?.bank_name || null,accountNumberLast4:input.data.accountNumber.slice(-4)});
  } catch(e) { return res.status(400).json({error:e instanceof Error?e.message:'Could not register payout account.'}); }
});
router.post('/service/:bookingId/confirm-completion', async (req, res) => {
  try {
    const user = await userFor(req, res); if (!user) return;
    const bookingId = String(req.params.bookingId || '');
    const { data: booking, error } = await supabaseAdmin.from('bookings').select('id,provider_id,status').eq('id',bookingId).eq('customer_id',user.id).maybeSingle();
    if (error) throw error;
    if (!booking || !booking.provider_id) return res.status(404).json({ error: 'Booking not found.' });
    if (booking.status === 'disputed') return res.status(409).json({ error: 'A dispute blocks payout.' });
    const { data: payment, error: paymentError } = await supabaseAdmin.from('payments').select('id,status,partner_net_kobo').eq('booking_id',bookingId).eq('payment_kind','service').maybeSingle();
    if (paymentError) throw paymentError;
    if (!payment || payment.status !== 'paid') return res.status(409).json({ error: 'A verified service payment is required.' });
    const { error: completionError } = await supabaseAdmin.rpc('confirm_booking_completion_for_customer',{p_booking_id:bookingId,p_customer_id:user.id});
    if (completionError) throw completionError;
    const { data: held, error: heldError } = await supabaseAdmin.from('service_payouts').select('provider_id,status,amount_kobo').eq('booking_id',bookingId).maybeSingle();
    if (heldError) throw heldError;
    if (!held) return res.status(409).json({error:'No payout record exists for this booking.'});
    const { data: account, error: accountError } = await supabaseAdmin.from('provider_payout_accounts').select('paystack_recipient_code').eq('provider_id',held.provider_id).maybeSingle();
    if (accountError) throw accountError;
    if (!account) return res.status(409).json({error:'Artisan must register a verified payout account before payout.'});
    const { data: payout, error: payoutError } = await supabaseAdmin.rpc('claim_service_payout_after_completion',{p_booking_id:bookingId});
    if (payoutError) throw payoutError;
    const claimed = Array.isArray(payout) ? payout[0] : null;
    if (!claimed) {
      const { data: current, error: currentError } = await supabaseAdmin.from('service_payouts').select('status,amount_kobo').eq('booking_id',bookingId).maybeSingle();
      if (currentError) throw currentError;
      return res.status(202).json({bookingStatus:'completed',payoutStatus:current?.status || 'held',payoutAmountKobo:current?.amount_kobo || payment.partner_net_kobo});
    }
    try {
      const transfer = await requestPaystack<{transfer_code?:string;status:string}>('/transfer',{method:'POST',body:JSON.stringify({source:'balance',amount:claimed.amount_kobo,recipient:account.paystack_recipient_code,reference:claimed.transfer_reference,reason:'Go Handy artisan payout for booking '+bookingId,currency:'NGN'})});
      const status = transfer.status === 'success' ? 'success' : 'pending';
      const {error:recordError}=await supabaseAdmin.rpc('record_service_payout_result',{p_booking_id:bookingId,p_status:status,p_transfer_code:transfer.transfer_code || null});
      if(recordError) throw recordError;
      return res.status(202).json({bookingStatus:'completed',payoutStatus:status,payoutAmountKobo:claimed.amount_kobo});
    } catch (transferError) {
      // A timeout may occur after Paystack accepted the transfer. Leave processing for webhook/status reconciliation; never issue a new reference automatically.
      return res.status(202).json({bookingStatus:'completed',payoutStatus:'processing',message:'Transfer outcome is being reconciled. No automatic retry was issued.'});
    }
  } catch(e) { return res.status(400).json({error:e instanceof Error?e.message:'Could not confirm completion and initiate payout.'}); }
});

export default router;