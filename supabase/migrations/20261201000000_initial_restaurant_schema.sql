-- ═══════════════════════════════════════════════════════════════════════════
--  Ember & Elaichi — Supabase schema
--  Run this whole file once in  Supabase Dashboard → SQL Editor → New query.
--
--  Before you order:  Authentication → Providers → enable "Anonymous sign-ins"
--  (diners get a private, anonymous session so only they can read their order).
-- ═══════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ───────────────────────────── Tables ─────────────────────────────────────

create table if not exists public.menu_items (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  description   text not null default '',
  price         numeric(10,2) not null check (price >= 0),
  category      text not null,
  is_veg        boolean not null default true,
  image_url     text,
  is_available  boolean not null default true,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now()
);

create table if not exists public.staff_roles (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  role        text not null check (role in ('admin', 'chef', 'receptionist')),
  full_name   text not null default '',
  created_at  timestamptz not null default now()
);

create sequence if not exists public.order_number_seq start with 1001;

create table if not exists public.orders (
  id              uuid primary key default gen_random_uuid(),
  order_number    bigint not null unique default nextval('public.order_number_seq'),
  customer_id     uuid default auth.uid(),            -- anonymous diner session
  customer_name   text not null,
  customer_phone  text not null,
  table_label     text,
  notes           text,
  items           jsonb not null,                      -- [{id,name,price,qty,is_veg}]
  subtotal        numeric(10,2) not null,
  tax             numeric(10,2) not null,
  total_amount    numeric(10,2) not null,
  payment_method  text not null check (payment_method in ('cash', 'online')),
  payment_status  text not null default 'pending' check (payment_status in ('pending', 'paid')),
  kitchen_status  text not null default 'new' check (kitchen_status in ('new', 'preparing', 'ready', 'collected')),
  created_at      timestamptz not null default now(),
  accepted_at     timestamptz,
  ready_at        timestamptz,
  collected_at    timestamptz,
  paid_at         timestamptz
);

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_customer_idx   on public.orders (customer_id);

-- ───────────────────────────── Helpers ────────────────────────────────────

create or replace function public.current_staff_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.staff_roles where user_id = auth.uid()
$$;

-- ─────────────────────── Order lifecycle trigger ──────────────────────────
-- 1. stamps accepted / ready / collected / paid timestamps automatically
-- 2. limits what each staff role may change when calling the API directly
--    (chef → kitchen fields, receptionist → payment fields, admin → anything)

create or replace function public.orders_before_update()
returns trigger
language plpgsql
as $$
declare
  v_role text;
begin
  if new.kitchen_status is distinct from old.kitchen_status then
    if new.kitchen_status = 'preparing' then
      new.accepted_at := coalesce(new.accepted_at, now());
    elsif new.kitchen_status = 'ready' then
      new.ready_at := now();
    elsif new.kitchen_status = 'collected' then
      new.collected_at := now();
    end if;
  end if;

  if new.payment_status = 'paid' and old.payment_status <> 'paid' then
    new.paid_at := now();
  end if;

  -- Direct API calls run as "authenticated"; security-definer RPCs and the SQL
  -- editor run as the function owner and skip this guard.
  if current_user in ('authenticated', 'anon') then
    v_role := public.current_staff_role();

    if v_role = 'admin' then
      return new;
    elsif v_role = 'chef' then
      if (to_jsonb(new) - array['kitchen_status', 'accepted_at', 'ready_at', 'collected_at'])
         is distinct from
         (to_jsonb(old) - array['kitchen_status', 'accepted_at', 'ready_at', 'collected_at']) then
        raise exception 'Chefs can only update the kitchen status';
      end if;
    elsif v_role = 'receptionist' then
      if (to_jsonb(new) - array['payment_status', 'paid_at'])
         is distinct from
         (to_jsonb(old) - array['payment_status', 'paid_at']) then
        raise exception 'Receptionists can only update the payment status';
      end if;
    else
      raise exception 'Not allowed';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists orders_before_update on public.orders;
create trigger orders_before_update
  before update on public.orders
  for each row execute function public.orders_before_update();

-- ───────────────────────────── RPC: place_order ───────────────────────────
-- Prices are always re-read from menu_items, so a diner can never tamper with
-- the total. Tax: 5% GST.

create or replace function public.place_order(
  p_customer_name   text,
  p_customer_phone  text,
  p_payment_method  text,
  p_items           jsonb,
  p_table_label     text default null,
  p_notes           text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_requested int;
  v_lines     jsonb;
  v_subtotal  numeric(10,2);
  v_tax       numeric(10,2);
  v_order     public.orders;
begin
  if auth.uid() is null then
    raise exception 'Please start a session before ordering';
  end if;
  if p_payment_method not in ('cash', 'online') then
    raise exception 'Invalid payment method';
  end if;
  if char_length(trim(coalesce(p_customer_name, ''))) < 2 then
    raise exception 'Please enter your name';
  end if;
  if char_length(regexp_replace(coalesce(p_customer_phone, ''), '\D', '', 'g')) < 7 then
    raise exception 'Please enter a valid phone number';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty';
  end if;

  select count(*) into v_requested
  from jsonb_to_recordset(p_items) as l(id uuid, qty int)
  where l.qty between 1 and 25;

  select
    jsonb_agg(
      jsonb_build_object('id', m.id, 'name', m.name, 'price', m.price, 'qty', l.qty, 'is_veg', m.is_veg)
      order by m.sort_order
    ),
    sum(m.price * l.qty)
  into v_lines, v_subtotal
  from jsonb_to_recordset(p_items) as l(id uuid, qty int)
  join public.menu_items m on m.id = l.id
  where l.qty between 1 and 25 and m.is_available;

  if v_lines is null or jsonb_array_length(v_lines) <> v_requested then
    raise exception 'Some items are no longer available';
  end if;

  v_tax := round(v_subtotal * 0.05, 2);

  insert into public.orders (
    customer_name, customer_phone, table_label, notes, items,
    subtotal, tax, total_amount, payment_method
  ) values (
    trim(p_customer_name), trim(p_customer_phone), nullif(trim(p_table_label), ''), nullif(trim(p_notes), ''), v_lines,
    v_subtotal, v_tax, v_subtotal + v_tax, p_payment_method
  )
  returning * into v_order;

  return v_order;
end;
$$;

-- ─────────────────────── RPC: confirm_online_payment ──────────────────────
-- Called by the diner's browser once the UPI payment is confirmed.
-- In production, replace this with a payment-gateway webhook (Edge Function)
-- that sets payment_status = 'paid' using the service-role key.

create or replace function public.confirm_online_payment(p_order_id uuid)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
begin
  update public.orders
     set payment_status = 'paid'
   where id = p_order_id
     and customer_id = auth.uid()
     and payment_method = 'online'
  returning * into v_order;

  if not found then
    raise exception 'Order not found';
  end if;
  return v_order;
end;
$$;

revoke all on function public.place_order(text, text, text, jsonb, text, text) from public, anon;
revoke all on function public.confirm_online_payment(uuid)                      from public, anon;
grant execute on function public.place_order(text, text, text, jsonb, text, text) to authenticated;
grant execute on function public.confirm_online_payment(uuid)                      to authenticated;
grant execute on function public.current_staff_role()                              to authenticated;

-- ─────────────────────────── API privileges ───────────────────────────────
-- RLS policies below still decide which rows each role may access.
grant usage on schema public to anon, authenticated;
grant select on public.menu_items to anon, authenticated;
grant select, insert, update, delete on public.menu_items to authenticated;
grant select on public.staff_roles to authenticated;
grant select, update on public.orders to authenticated;
grant usage, select on sequence public.order_number_seq to authenticated;

-- ─────────────────────────── Row Level Security ───────────────────────────

alter table public.menu_items  enable row level security;
alter table public.staff_roles enable row level security;
alter table public.orders      enable row level security;

-- menu_items: public read, admin write
drop policy if exists "menu readable by everyone" on public.menu_items;
create policy "menu readable by everyone" on public.menu_items
  for select to anon, authenticated using (true);

drop policy if exists "admin manages menu" on public.menu_items;
create policy "admin manages menu" on public.menu_items
  for all to authenticated
  using (public.current_staff_role() = 'admin')
  with check (public.current_staff_role() = 'admin');

-- staff_roles: each user can read their own role, admins manage everyone
drop policy if exists "read own role" on public.staff_roles;
create policy "read own role" on public.staff_roles
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "admin manages roles" on public.staff_roles;
create policy "admin manages roles" on public.staff_roles
  for all to authenticated
  using (public.current_staff_role() = 'admin')
  with check (public.current_staff_role() = 'admin');

-- orders: diners see only their own, staff see all. Inserts go through place_order().
drop policy if exists "diner or staff can read orders" on public.orders;
create policy "diner or staff can read orders" on public.orders
  for select to authenticated
  using (customer_id = auth.uid() or public.current_staff_role() is not null);

drop policy if exists "staff can update orders" on public.orders;
create policy "staff can update orders" on public.orders
  for update to authenticated
  using (public.current_staff_role() is not null)
  with check (public.current_staff_role() is not null);

-- ───────────────────────────── Realtime ───────────────────────────────────

alter table public.orders     replica identity full;
alter table public.menu_items replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.orders;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.menu_items;
exception when duplicate_object then null;
end $$;

-- ───────────────────────────── Starter menu ───────────────────────────────
-- Images are served from /public/menu. Swap for any absolute URL or Supabase
-- Storage link whenever you like.

insert into public.menu_items (name, description, price, category, is_veg, image_url, sort_order)
select * from (values
  ('Paneer Tikka',            'Charred cottage-cheese cubes marinated in saffron yoghurt, served with mint chutney.',        289, 'Starters', true,  '/menu/paneer-tikka.jpg',          10),
  ('Crispy Veg Spring Rolls', 'Golden rolls stuffed with garden vegetables and glass noodles, sweet-chilli dip.',            199, 'Starters', true,  '/menu/spring-rolls.jpg',          20),
  ('Smoky Chicken Tikka',     'Tandoor-grilled chicken skewers, ginger-garlic marinade and a squeeze of lime.',              329, 'Starters', false, '/menu/chicken-tikka.jpg',         30),
  ('Butter Chicken',          'Tender chicken in a silky tomato-butter gravy finished with cream and kasuri methi.',         389, 'Mains',    false, '/menu/butter-chicken.jpg',        40),
  ('Paneer Butter Masala',    'Soft paneer simmered in a rich, velvety tomato and cashew gravy.',                            339, 'Mains',    true,  '/menu/paneer-butter-masala.jpg',  50),
  ('Hyderabadi Chicken Biryani','Slow-dum basmati layered with spiced chicken, fried onions, mint and saffron.',             369, 'Mains',    false, '/menu/biryani.jpg',               60),
  ('Wood-fired Margherita',   'Hand-stretched sourdough, San Marzano tomato, fresh mozzarella and basil.',                   349, 'Mains',    true,  '/menu/margherita-pizza.jpg',      70),
  ('Classic Cheese Burger',   'Toasted brioche, crisp garden patty, melted cheddar, pickles and house sauce.',               249, 'Mains',    true,  '/menu/cheese-burger.jpg',         80),
  ('Gulab Jamun',             'Two warm milk dumplings soaked in cardamom-rose syrup.',                                      119, 'Desserts', true,  '/menu/gulab-jamun.jpg',           90),
  ('Brownie Sundae',          'Fudgy chocolate brownie, vanilla ice cream, warm chocolate sauce.',                           189, 'Desserts', true,  '/menu/brownie-sundae.jpg',       100),
  ('Mango Lassi',             'Thick, chilled yoghurt blended with Alphonso mango and a pinch of cardamom.',                 119, 'Drinks',   true,  '/menu/mango-lassi.jpg',          110),
  ('Cold Coffee',             'Cold-brewed espresso shaken with milk and ice, topped with cocoa.',                           139, 'Drinks',   true,  '/menu/cold-coffee.jpg',          120),
  ('Masala Chai',             'Assam tea simmered with ginger, cardamom and fresh milk, served in a kulhad.',                 59, 'Drinks',   true,  '/menu/masala-chai.jpg',          130),
  ('Fresh Lime Soda',         'Hand-pressed lime, mint and sparkling water — sweet, salted or mixed.',                        89, 'Drinks',   true,  '/menu/lime-soda.jpg',            140)
) as v(name, description, price, category, is_veg, image_url, sort_order)
where not exists (select 1 from public.menu_items);

-- ───────────────────────────── Staff accounts ─────────────────────────────
-- 1. Authentication → Users → "Add user" (create admin / chef / receptionist
--    accounts with email + password, tick "Auto Confirm User").
-- 2. Then run the statements below with your own emails to assign the roles.
--
-- insert into public.staff_roles (user_id, role, full_name)
-- select id, 'admin',        'Asha (Admin)'        from auth.users where email = 'admin@yourrestaurant.com';
-- insert into public.staff_roles (user_id, role, full_name)
-- select id, 'chef',         'Ravi (Chef)'         from auth.users where email = 'chef@yourrestaurant.com';
-- insert into public.staff_roles (user_id, role, full_name)
-- select id, 'receptionist', 'Meera (Reception)'   from auth.users where email = 'desk@yourrestaurant.com';
