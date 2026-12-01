# Ember & Elaichi — Restaurant Ordering & Operations

A real-time, QR-first ordering app with a diner flow, a Kitchen Display System, a cash counter desk and an admin console.
React 19 · custom CSS3 (no UI kits) · Supabase (PostgreSQL + Auth + Realtime) · `@supabase/supabase-js`.

> **Heads-up on the stack:** this workspace is a Next.js (App Router) project, so the React UI lives in `src/` and runs on Next.js instead of Vite.
> All code is plain client-side React talking to Supabase, and the env keys keep the requested `VITE_*` names
> (`next.config.ts` inlines them into the browser bundle), so the same `.env` works everywhere.

## Quick start

```bash
npm install
cp .env.example .env     # then fill in your Supabase values (see below)
npm run dev
```

**No keys yet?** Leave the Supabase values empty and the app boots in **Demo Mode**:
data lives in your browser and syncs across tabs through a `BroadcastChannel`.
Open the menu in one tab and the Chef / Receptionist / Admin consoles in others to watch the whole live flow.
Demo staff logins (password `demo1234`): `admin@emberelaichi.demo`, `chef@emberelaichi.demo`, `desk@emberelaichi.demo` — or use the one-click buttons on `/staff`.

## Connect Supabase

1. Create a project at supabase.com.
2. **Authentication → Providers →** enable **Anonymous sign-ins** (diners get a private, anonymous session so they can only read their own order).
3. **SQL Editor →** open [`supabase/schema.sql`](supabase/schema.sql), paste the entire file into a new Supabase SQL Editor query, and click **Run**. This is required before the menu can load. Alternatively, with the Supabase CLI linked to your project, run `supabase db push` to apply the migration in `supabase/migrations/`. Do not run both setup methods for a fresh database. It creates `menu_items`, `orders`, `staff_roles`,
   RLS policies, the `place_order` / `confirm_online_payment` functions, enables **Realtime** on `orders` + `menu_items`, and seeds the starter menu.
4. **Authentication → Users → Add user** for each staff member, then assign roles (snippet at the bottom of `schema.sql`):
   ```sql
   insert into public.staff_roles (user_id, role, full_name)
   select id, 'chef', 'Ravi' from auth.users where email = 'chef@yourrestaurant.com';
   ```
5. After running the SQL, if Supabase still reports that `public.menu_items` is missing, run this once in SQL Editor to refresh PostgREST's schema cache:
   ```sql
   NOTIFY pgrst, 'reload schema';
   ```
6. Put the URL and anon key in `.env`:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   VITE_UPI_ID=yourshop@upi
   VITE_UPI_PAYEE_NAME=Your Restaurant
   ```

No database connection string is needed for the restaurant ordering flow — it uses only the Supabase URL and public anon key. The optional `/api/health` route uses `DATABASE_URL` via Drizzle/Postgres and is separate from the Supabase client flow.

## Routes

| Route | Who | What |
| --- | --- | --- |
| `/` (`/?table=12`) | Diner (QR landing) | Categorised menu, search, veg filter, cart drawer, checkout |
| `/order/[id]` | Diner | Digital Order Slip + live kitchen notifications |
| `/staff` | Staff | Email/password sign-in |
| `/staff/admin` | Admin | Revenue cards, customer & payment log, filters, CSV export, menu management |
| `/staff/chef` | Chef | KDS: accept orders, mark ready, mark picked up |
| `/staff/receptionist` | Receptionist | Pending-cash highlights, one-tap "Mark as Paid", active orders |

Print one QR per table pointing at `https://your-domain/?table=<number>`.

## How the live flow works

1. Diner places an order → `place_order()` re-prices every line from `menu_items` (the client can't tamper with totals) and returns the order.
2. **Cash** → `payment_status = 'pending'`, slip shows **Payment Pending**, the order goes straight to the kitchen and highlights on the counter desk.
   **Online** → UPI QR modal (`upi://pay?...` built from `VITE_UPI_ID`) → on confirmation `confirm_online_payment()` flips it to `paid`; the kitchen sees online orders once paid.
3. The slip subscribes to `postgres_changes` for that single order (with a 6 s polling fallback). When the chef accepts, the diner gets a live "Order #1005 accepted" notification;
   when the chef marks it ready, a full-screen alert tells them to collect it from the **Self-Service Corner** (chime + vibration).
4. The receptionist marks cash as paid → the diner's slip flips to **Paid** instantly.

### Security notes
- Row Level Security is on for every table. Diners can read only orders created in their own anonymous session; staff are identified through `staff_roles`.
- A trigger limits direct API updates by role: chefs can only change kitchen fields, receptionists only payment fields, admins everything.
- `confirm_online_payment()` is a demo-grade confirmation (the diner's device vouches for the payment).
  **For production**, replace it with a payment-gateway webhook (e.g. a Supabase Edge Function using the service-role key) that sets `payment_status = 'paid'`.

## Project layout

```
supabase/schema.sql          tables · RLS · RPCs · realtime · seed data
src/lib/backend/             Backend interface + supabase.ts + demo.ts (offline)
src/lib/                     config, types, hooks, formatting, chimes
src/features/customer/       menu, cart, payment modal, slip, live status
src/features/staff/          login, admin, chef KDS, receptionist desk, menu manager
src/components/              icons, toasts, shared UI
src/styles/                  customer.css · staff.css  (+ app/globals.css tokens)
public/menu, public/img      dish & hero photography
```
