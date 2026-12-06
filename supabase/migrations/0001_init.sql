-- StreetCoffee Phase 1: durable catalog + orders in Supabase.
-- Run in Supabase SQL Editor (or `supabase db push`).

create table if not exists products (
  id text primary key,
  data jsonb not null,
  stock int not null default 0,
  is_sold_out boolean not null default false,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists toppings (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists outlet_settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create sequence if not exists order_seq start 143;

create table if not exists orders (
  id text primary key,
  token text not null unique,
  order_code text not null unique,
  idempotency_key text not null unique,
  customer_name text not null,
  customer_phone text not null,
  masked_phone text not null,
  method text not null,
  table_number text,
  payment_method text not null,
  status text not null,
  payment_status text not null,
  items jsonb not null,
  subtotal_menu bigint not null,
  subtotal_addon bigint not null,
  service_fee bigint not null,
  tax_rate numeric not null,
  tax bigint not null,
  total bigint not null,
  estimated_minutes int,
  cancel_reason text,
  complaint_tag text,
  qris_expires_at timestamptz,
  qris_ref text,
  payment_provider text,
  midtrans_order_id text unique,
  midtrans_transaction_id text,
  qris_image_url text,
  payment_attempt int not null default 1,
  payment_raw_status text,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_status_idx on orders (status);
create index if not exists orders_created_idx on orders (created_at desc);

create table if not exists payment_events (
  id bigserial primary key,
  midtrans_order_id text not null,
  transaction_status text,
  status_code text,
  gross_amount text,
  signature_valid boolean not null,
  payload jsonb not null,
  received_at timestamptz not null default now()
);

create or replace function next_order_seq()
returns bigint language sql as $$
  select nextval('order_seq');
$$;

create or replace function reserve_stock(p_items jsonb)
returns void language plpgsql as $$
declare
  it jsonb;
  qty int;
begin
  for it in select * from jsonb_array_elements(p_items) loop
    qty := (it->>'qty')::int;
    update products
       set stock = stock - qty,
           is_sold_out = case when stock - qty <= 0 then true else is_sold_out end,
           updated_at = now()
     where id = it->>'productId'
       and is_sold_out = false
       and stock >= qty;
    if not found then
      raise exception 'STOCK_UNAVAILABLE:%', it->>'productId';
    end if;
  end loop;
end $$;

create or replace function release_stock(p_items jsonb)
returns void language plpgsql as $$
declare
  it jsonb;
begin
  for it in select * from jsonb_array_elements(p_items) loop
    update products
       set stock = stock + (it->>'qty')::int,
           is_sold_out = false,
           updated_at = now()
     where id = it->>'productId';
  end loop;
end $$;

alter table products enable row level security;
alter table toppings enable row level security;
alter table outlet_settings enable row level security;
alter table orders enable row level security;
alter table payment_events enable row level security;

-- No policies on purpose: only the service role (server) may touch these tables.
grant all on table products, toppings, outlet_settings, orders, payment_events to service_role;
grant usage, select on sequence order_seq to service_role;
grant usage, select on sequence payment_events_id_seq to service_role;
