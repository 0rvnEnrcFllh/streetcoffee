import crypto from 'node:crypto';

const BASE_URL =
  process.env.MIDTRANS_IS_PRODUCTION === 'true'
    ? 'https://api.midtrans.com'
    : 'https://api.sandbox.midtrans.com';

function serverKey(): string {
  const key = process.env.MIDTRANS_SERVER_KEY;
  if (!key) throw new Error('MIDTRANS_SERVER_KEY belum diisi di .env');
  return key;
}

function authHeader(): string {
  return `Basic ${Buffer.from(`${serverKey()}:`).toString('base64')}`;
}

export interface MidtransAction {
  name: string;
  method?: string;
  url: string;
}

export interface MidtransTransaction {
  status_code: string;
  status_message: string;
  transaction_id?: string;
  order_id?: string;
  gross_amount?: string;
  payment_type?: string;
  transaction_status?: string;
  fraud_status?: string;
  expiry_time?: string;
  actions?: MidtransAction[];
}

async function call(path: string, init: RequestInit = {}): Promise<MidtransTransaction> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: authHeader(),
      ...(init.headers || {}),
    },
  });
  const body = (await res.json().catch(() => ({}))) as MidtransTransaction;
  if (!res.ok) {
    throw new Error(
      `Midtrans ${res.status}: ${body.status_message || 'request gagal'} (${body.status_code || '-'})`
    );
  }
  return body;
}

/** Midtrans expiry_time is WIB (UTC+7), without timezone suffix. */
export function parseMidtransExpiry(value?: string): string | null {
  if (!value) return null;
  const parsed = new Date(`${value.replace(' ', 'T')}+07:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export interface QrisCharge {
  transactionId: string;
  qrisImageUrl: string;
  expiresAt: string | null;
  rawStatus: string;
  midtransOrderId: string;
}

export async function createQrisCharge(input: {
  midtransOrderId: string;
  grossAmount: number;
  customerName: string;
  phone: string;
  expiryMinutes: number;
}): Promise<QrisCharge> {
  const body = await call('/v2/charge', {
    method: 'POST',
    body: JSON.stringify({
      payment_type: 'qris',
      transaction_details: {
        order_id: input.midtransOrderId,
        gross_amount: input.grossAmount,
      },
      expiry: { unit: 'minutes', duration: input.expiryMinutes },
      customer_details: {
        first_name: input.customerName,
        phone: input.phone,
      },
    }),
  });

  const qrisImageUrl = body.actions?.find((a) => a.name === 'generate-qr-code')?.url;
  if (!qrisImageUrl) {
    throw new Error(
      `Midtrans tidak mengembalikan QR: ${body.status_message || 'response tanpa action generate-qr-code'}`
    );
  }

  return {
    transactionId: body.transaction_id || '',
    qrisImageUrl,
    expiresAt: parseMidtransExpiry(body.expiry_time),
    rawStatus: body.transaction_status || 'pending',
    midtransOrderId: body.order_id || input.midtransOrderId,
  };
}

export function getTransactionStatus(midtransOrderId: string): Promise<MidtransTransaction> {
  return call(`/v2/${encodeURIComponent(midtransOrderId)}/status`);
}

export function expireTransaction(midtransOrderId: string): Promise<MidtransTransaction> {
  return call(`/v2/${encodeURIComponent(midtransOrderId)}/expire`, { method: 'POST' });
}

export function verifySignature(input: {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
}): boolean {
  const expected = crypto
    .createHash('sha512')
    .update(`${input.order_id}${input.status_code}${input.gross_amount}${serverKey()}`)
    .digest('hex');
  const given = String(input.signature_key || '');
  if (given.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

export function isMidtransConfigured(): boolean {
  return Boolean(process.env.MIDTRANS_SERVER_KEY);
}
