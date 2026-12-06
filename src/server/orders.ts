import type { Order, OrderStatusHistoryEntry, OrderItemSnapshot } from '../shared/types';
import { dbError, supabase } from './supabase';

export interface OrderRow {
  id: string;
  token: string;
  order_code: string;
  idempotency_key: string;
  customer_name: string;
  customer_phone: string;
  masked_phone: string;
  method: Order['method'];
  table_number: string | null;
  payment_method: Order['paymentMethod'];
  status: Order['status'];
  payment_status: Order['paymentStatus'];
  items: OrderItemSnapshot[];
  subtotal_menu: number;
  subtotal_addon: number;
  service_fee: number;
  tax_rate: number | string;
  tax: number;
  total: number;
  estimated_minutes: number | null;
  cancel_reason: string | null;
  complaint_tag: string | null;
  qris_expires_at: string | null;
  qris_ref: string | null;
  payment_provider: Order['paymentProvider'] | null;
  midtrans_order_id: string | null;
  midtrans_transaction_id: string | null;
  qris_image_url: string | null;
  payment_attempt: number;
  payment_raw_status: string | null;
  history: OrderStatusHistoryEntry[];
  created_at: string;
  updated_at: string;
}

function iso(value: string): string {
  return new Date(value).toISOString();
}

export function orderFromRow(row: OrderRow): Order {
  return {
    id: row.id,
    token: row.token,
    orderCode: row.order_code,
    idempotencyKey: row.idempotency_key,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    maskedPhone: row.masked_phone,
    method: row.method,
    tableNumber: row.table_number ?? undefined,
    paymentMethod: row.payment_method,
    status: row.status,
    paymentStatus: row.payment_status,
    items: row.items,
    subtotalMenu: Number(row.subtotal_menu),
    subtotalAddon: Number(row.subtotal_addon),
    serviceFee: Number(row.service_fee),
    taxRate: Number(row.tax_rate),
    tax: Number(row.tax),
    total: Number(row.total),
    estimatedMinutes: row.estimated_minutes ?? undefined,
    cancelReason: row.cancel_reason ?? undefined,
    complaintTag: row.complaint_tag ?? undefined,
    qrisExpiresAt: row.qris_expires_at ? iso(row.qris_expires_at) : undefined,
    qrisRef: row.qris_ref ?? undefined,
    paymentProvider: row.payment_provider ?? undefined,
    midtransOrderId: row.midtrans_order_id ?? undefined,
    midtransTransactionId: row.midtrans_transaction_id ?? undefined,
    qrisImageUrl: row.qris_image_url ?? undefined,
    paymentAttempt: row.payment_attempt ?? 1,
    paymentRawStatus: row.payment_raw_status ?? undefined,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
    history: row.history || [],
  };
}

export function orderToRow(order: Order): OrderRow {
  return {
    id: order.id,
    token: order.token,
    order_code: order.orderCode,
    idempotency_key: order.idempotencyKey,
    customer_name: order.customerName,
    customer_phone: order.customerPhone,
    masked_phone: order.maskedPhone,
    method: order.method,
    table_number: order.tableNumber ?? null,
    payment_method: order.paymentMethod,
    status: order.status,
    payment_status: order.paymentStatus,
    items: order.items,
    subtotal_menu: order.subtotalMenu,
    subtotal_addon: order.subtotalAddon,
    service_fee: order.serviceFee,
    tax_rate: order.taxRate,
    tax: order.tax,
    total: order.total,
    estimated_minutes: order.estimatedMinutes ?? null,
    cancel_reason: order.cancelReason ?? null,
    complaint_tag: order.complaintTag ?? null,
    qris_expires_at: order.qrisExpiresAt ?? null,
    qris_ref: order.qrisRef ?? null,
    payment_provider: order.paymentProvider ?? null,
    midtrans_order_id: order.midtransOrderId ?? null,
    midtrans_transaction_id: order.midtransTransactionId ?? null,
    qris_image_url: order.qrisImageUrl ?? null,
    payment_attempt: order.paymentAttempt ?? 1,
    payment_raw_status: order.paymentRawStatus ?? null,
    history: order.history,
    created_at: order.createdAt,
    updated_at: order.updatedAt,
  };
}

const COLUMNS =
  'id,token,order_code,idempotency_key,customer_name,customer_phone,masked_phone,method,table_number,payment_method,status,payment_status,items,subtotal_menu,subtotal_addon,service_fee,tax_rate,tax,total,estimated_minutes,cancel_reason,complaint_tag,qris_expires_at,qris_ref,payment_provider,midtrans_order_id,midtrans_transaction_id,qris_image_url,payment_attempt,payment_raw_status,history,created_at,updated_at';

export async function getOrderByToken(token: string): Promise<Order | null> {
  const { data, error } = await supabase
    .from('orders')
    .select(COLUMNS)
    .eq('token', token)
    .maybeSingle();
  if (error) throw dbError('Baca order gagal', error);
  return data ? orderFromRow(data as OrderRow) : null;
}

export async function getOrderById(id: string): Promise<Order | null> {
  const { data, error } = await supabase
    .from('orders')
    .select(COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) throw dbError('Baca order gagal', error);
  return data ? orderFromRow(data as OrderRow) : null;
}

export async function getOrderByIdempotencyKey(key: string): Promise<Order | null> {
  const { data, error } = await supabase
    .from('orders')
    .select(COLUMNS)
    .eq('idempotency_key', key)
    .maybeSingle();
  if (error) throw dbError('Baca order gagal', error);
  return data ? orderFromRow(data as OrderRow) : null;
}

export async function insertOrder(order: Order): Promise<void> {
  const { error } = await supabase.from('orders').insert(orderToRow(order));
  if (error) throw error;
}

export async function saveOrder(order: Order): Promise<void> {
  const { error } = await supabase
    .from('orders')
    .update(orderToRow(order))
    .eq('id', order.id);
  if (error) throw dbError('Simpan order gagal', error);
}

export async function deleteOrder(id: string): Promise<void> {
  const { error } = await supabase.from('orders').delete().eq('id', id);
  if (error) throw dbError('Hapus order gagal', error);
}

export async function listOrders(limit = 200): Promise<Order[]> {
  const { data, error } = await supabase
    .from('orders')
    .select(COLUMNS)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw dbError('Baca daftar order gagal', error);
  return (data as OrderRow[]).map(orderFromRow);
}

export async function findExpiredPending(nowIso: string): Promise<Order[]> {
  const { data, error } = await supabase
    .from('orders')
    .select(COLUMNS)
    .eq('status', 'PENDING_PAYMENT')
    .lte('qris_expires_at', nowIso)
    .limit(50);
  if (error) throw dbError('Baca order kedaluwarsa gagal', error);
  return (data as OrderRow[]).map(orderFromRow);
}

/** Returns true only for the caller that actually flipped the status. */
export async function claimExpired(order: Order): Promise<boolean> {
  const { data, error } = await supabase
    .from('orders')
    .update({
      status: 'EXPIRED',
      updated_at: order.updatedAt,
      history: order.history,
    })
    .eq('id', order.id)
    .eq('status', 'PENDING_PAYMENT')
    .select('id');
  if (error) throw dbError('Tandai order kedaluwarsa gagal', error);
  return (data?.length || 0) > 0;
}

/** Only one caller can flip a PENDING_PAYMENT order to EXPIRED/CANCELLED. */
export async function claimPendingTerminal(order: Order): Promise<boolean> {
  const { data, error } = await supabase
    .from('orders')
    .update(orderToRow(order))
    .eq('id', order.id)
    .eq('status', 'PENDING_PAYMENT')
    .select('id');
  if (error) throw dbError('Tandai order terminal gagal', error);
  return (data?.length || 0) > 0;
}

/** Only one caller can flip an order to PAID. */
export async function claimPaid(order: Order): Promise<boolean> {
  const { data, error } = await supabase
    .from('orders')
    .update(orderToRow(order))
    .eq('id', order.id)
    .neq('payment_status', 'PAID')
    .select('id');
  if (error) throw dbError('Tandai order lunas gagal', error);
  return (data?.length || 0) > 0;
}

export async function getOrderByMidtransOrderId(midtransOrderId: string): Promise<Order | null> {
  const { data, error } = await supabase
    .from('orders')
    .select(COLUMNS)
    .eq('midtrans_order_id', midtransOrderId)
    .maybeSingle();
  if (error) throw dbError('Baca order Midtrans gagal', error);
  return data ? orderFromRow(data as OrderRow) : null;
}

interface PaymentEventInput {
  midtransOrderId: string;
  transactionStatus?: string;
  statusCode?: string;
  grossAmount?: string;
  signatureValid: boolean;
  payload: unknown;
}

export async function logPaymentEvent(event: PaymentEventInput): Promise<void> {
  const { error } = await supabase.from('payment_events').insert({
    midtrans_order_id: event.midtransOrderId,
    transaction_status: event.transactionStatus ?? null,
    status_code: event.statusCode ?? null,
    gross_amount: event.grossAmount ?? null,
    signature_valid: event.signatureValid,
    payload: event.payload,
  });
  if (error) throw dbError('Simpan payment event gagal', error);
}

export async function nextOrderSeq(): Promise<number> {
  const { data, error } = await supabase.rpc('next_order_seq');
  if (error) throw dbError('Ambil nomor order gagal', error);
  return Number(data);
}
