"use client";

import Link from "next/link";
import { Logo } from "@/components/Icon";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { LangToggle, useI18n } from "@/components/I18n";

/** Only same-site paths, so the `next` parameter can't send people to another website. */
function nextPath() {
  const next = new URLSearchParams(window.location.search).get("next") ?? "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/inicio";
}

export default function Entrar() {
  const { t, lang } = useI18n();
  
  const a = t.auth;
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"in" | "up">("in");
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(mode === "in" ? "/api/auth/login" : "/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(mode === "in" ? { email, password } : { name, email, password }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error((lang === "en" ? data.errorEn || data.error : data.error) || t.common.genericError);
      // Next.js keeps this page alive (hidden) after we leave, with its state.
      // Reset it now, or the form is still "busy" and holds the password when
      // the user signs out and comes back.
      setPassword("");
      setShow(false);
      setBusy(false);
      router.replace(nextPath());
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.genericError);
      setBusy(false);
    }
  };

  const switchTo = (m: "in" | "up") => {
    setMode(m);
    setError(null);
  };

  return (
    <div className="auth">
      <header className="auth-top">
        <Link href="/" className="brand"><Logo size={28} ring="var(--hero-ink)" />pluto</Link>
        <LangToggle className="on-dark" />
      </header>

      <main className="auth-card">
        <div className="seg" role="group" aria-label={a.modes}>
          <button type="button" aria-pressed={mode === "in"} onClick={() => switchTo("in")}>{a.signIn}</button>
          <button type="button" aria-pressed={mode === "up"} onClick={() => switchTo("up")}>{a.signUp}</button>
        </div>
        <div>
          <h1>{mode === "in" ? a.titleIn : a.titleUp}</h1>
          <p className="muted">{mode === "in" ? a.ledeIn : a.ledeUp}</p>
        </div>

        <form className="form" onSubmit={submit}>
          {mode === "up" && (
            <div className="field"><label htmlFor="au-name">{a.name}</label>
              <input id="au-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" required /></div>
          )}
          <div className="field"><label htmlFor="au-email">{a.email}</label>
            <input id="au-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></div>
          <div className="field"><label htmlFor="au-pass">{a.password}</label>
            <input id="au-pass" type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "in" ? "current-password" : "new-password"} minLength={mode === "up" ? 8 : undefined} required />
            {mode === "up" && <span className="muted">{a.passwordHint}</span>}
          </div>
          <label className="check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /><span>{a.showPassword}</span></label>
          {error && <p className="err" role="alert">{error}</p>}
          <button className="btn" disabled={busy}>{busy ? a.wait : mode === "in" ? a.signIn : a.signUp}</button>
        </form>
      </main>

      <Link href="/" className="auth-back">{a.back}</Link>
    </div>
  );
}
