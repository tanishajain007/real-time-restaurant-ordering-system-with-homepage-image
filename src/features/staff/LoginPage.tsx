"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { IconArrowLeft, IconCash, IconChef, IconLock, IconStore, IconWarning } from "@/components/Icons";
import { Logo, Spinner } from "@/components/ui";
import { getBackend } from "@/lib/backend";
import { ROLE_HOME, config } from "@/lib/config";
import { errMsg } from "@/lib/hooks";
import { DEMO_ACCOUNTS } from "@/lib/seed";

const DEMO_ICON = { admin: <IconStore size={18} />, chef: <IconChef size={18} />, receptionist: <IconCash size={18} /> };
const DEMO_HINT = { admin: "Revenue, customers & menu", chef: "Kitchen display system", receptionist: "Counter & cash desk" };

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    const backend = getBackend();
    setDemo(backend.mode === "demo");
    backend
      .getStaffSession()
      .then((s) => s && router.replace(ROLE_HOME[s.role]))
      .catch(() => undefined);
  }, [router]);

  async function login(e: string, p: string, tag: string) {
    setBusy(tag);
    setError("");
    try {
      const s = await getBackend().signIn(e, p);
      router.push(ROLE_HOME[s.role]);
    } catch (err) {
      setError(errMsg(err));
      setBusy(null);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void login(email, password, "form");
  }

  return (
    <div className="login">
      <aside className="login__visual">
        <div className="login__img" />
        <div className="login__shade" />
        <div className="login__quote">
          <Logo light />
          <h2>Run the floor like a pro.</h2>
          <p>Live orders, kitchen tickets and cash collection — all in one calm, real-time workspace.</p>
          <ul>
            <li><i /> Realtime kitchen display</li>
            <li><i /> One-tap cash reconciliation</li>
            <li><i /> Revenue &amp; menu control</li>
          </ul>
        </div>
      </aside>

      <main className="login__panel">
        <Link href="/" className="track__back"><IconArrowLeft size={18} /> Back to menu</Link>

        <div className="login__card">
          <span className="login__lock"><IconLock size={22} /></span>
          <h1>Staff sign-in</h1>
          <p>Sign in to the {config.restaurantName} operations console.</p>

          <form onSubmit={onSubmit} noValidate>
            <label className="field">
              <span>Email</span>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@restaurant.com" autoComplete="username" required />
            </label>
            <label className="field">
              <span>Password</span>
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" required />
            </label>
            {error && <p className="form-error" role="alert"><IconWarning size={16} /> {error}</p>}
            <button className="btn btn--primary btn--block btn--lg" disabled={!!busy || !email || !password}>
              {busy === "form" ? <><Spinner /> Signing in…</> : "Sign in"}
            </button>
          </form>

          {demo ? (
            <section className="demo-accounts">
              <div className="demo-accounts__head"><span>Demo mode</span><small>One click to explore each role</small></div>
              {DEMO_ACCOUNTS.map((a) => (
                <button key={a.role} className="demo-account" disabled={!!busy} onClick={() => login(a.email, a.password, a.role)}>
                  <span className="demo-account__icon">{DEMO_ICON[a.role]}</span>
                  <span><strong>{a.label}</strong><small>{DEMO_HINT[a.role]}</small></span>
                  {busy === a.role ? <Spinner /> : <code>{a.email}</code>}
                </button>
              ))}
              <p className="demo-accounts__pw">Password for all: <code>demo1234</code></p>
            </section>
          ) : (
            <p className="login__note">Accounts are created in Supabase Auth and assigned a role in the <code>staff_roles</code> table.</p>
          )}
        </div>
      </main>
    </div>
  );
}
