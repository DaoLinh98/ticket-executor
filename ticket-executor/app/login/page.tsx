"use client";

import { AnimatePresence } from "motion/react";
import { Reveal } from "../Collapse";
import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Reactor from "../Reactor";
import Mascot, { type Pose } from "../Mascot";
import { COLORS, FONT, ctaButtonStyle, logoText, modalShellStyle, ringBorder, tintedCard, chipShape } from "@/lib/ui";
import { useBoltsContext } from "../BoltsContext";

const fieldInputStyle: CSSProperties = {
  height: "42px", padding: "0 40px 0 13px", border: `1px solid ${COLORS.border}`, ...chipShape(7),
  background: "var(--te-inset-bg)", color: COLORS.text, fontFamily: "var(--font-mono), monospace",
  fontSize: FONT.base, outline: "none", width: "100%", transition: "border-color .18s, box-shadow .18s",
};
const labelStyle: CSSProperties = {
  fontSize: FONT.xs, letterSpacing: ".1em", fontWeight: 600, color: COLORS.textDim,
};

const VERIFIED_NOTICE: Record<string, { ok: boolean; text: string }> = {
  active: { ok: true, text: "Email verified. You can sign in now." },
  pending: { ok: true, text: "Email verified. An admin must approve your account before you can sign in." },
  invalid: { ok: false, text: "That verification link is invalid or has expired. Sign in to get a new one." },
};

type Mode = "signin" | "register";

// Identifiers (never passwords) that signed in on this browser, newest first, offered as suggestions.
const RECENT_KEY = "te-login-recent";
const RECENT_MAX = 5;
function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}
function rememberIdentifier(id: string) {
  try {
    const next = [id, ...readRecent().filter((x) => x.toLowerCase() !== id.toLowerCase())].slice(0, RECENT_MAX);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {}
}

// The stage is dark in both themes: the Reactor glows additively, so on a light surface its core washes out.
const STAGE_TEXT = "#F3F5F7";
const STAGE_DIM = "rgba(243,245,247,.66)";
const STEPS: { pose: Pose; title: string; text: string }[] = [
  { pose: "think", title: "Reads the ticket", text: "Acceptance criteria, comments, the code already on base." },
  { pose: "laptop", title: "Writes the code", text: "In its own worktree, with tests, committed locally." },
  { pose: "scan", title: "Reviews its own diff", text: "An independent reviewer blocks what breaks the plan." },
  { pose: "thumbs", title: "Opens the draft PR", text: "Linked to the ticket. You press publish." },
];
const SLOGANS = [
  "Ship the ticket, not the busywork.",
  "Your queue, cleared while you sleep.",
  "Every PR starts as a draft. You stay in charge.",
  "Less context switching. More shipping.",
];

export default function LoginPage() {
  const router = useRouter();
  const { fireBoltFromEvent } = useBoltsContext();
  const [mode, setMode] = useState<Mode>("signin");
  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [canResend, setCanResend] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [focused, setFocused] = useState("");
  const [sloganIdx, setSloganIdx] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    const t = setInterval(() => setSloganIdx((i) => (i + 1) % SLOGANS.length), 4200);
    return () => clearInterval(t);
  }, []);

  // The verification link lands here as /login?verified=<outcome>.
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("verified");
    if (v && VERIFIED_NOTICE[v]) setNotice(VERIFIED_NOTICE[v]);
    setRecent(readRecent());
  }, []);

  const registering = mode === "register";
  const ready = password.length > 0 && (registering ? email.trim() && username.trim() : identifier.trim());

  function switchMode(next: Mode) {
    setMode(next);
    setError("");
    setNotice(null);
    setCanResend(false);
  }

  async function post(url: string, body: unknown) {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { res, data: await res.json().catch(() => ({})) };
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice(null);
    setCanResend(false);
    setBusy(true);
    try {
      if (registering) {
        const { res, data } = await post("/api/auth/register", { email, username, password });
        if (res.ok) {
          setNotice({ ok: true, text: "Check your inbox — click the link we sent to verify your email." });
          setIdentifier(email);
          setPassword("");
          setMode("signin");
        } else {
          setError(data.error || "Sign-up failed");
        }
        return;
      }
      const { res, data } = await post("/api/auth/login", { identifier, password, remember });
      if (res.ok) {
        rememberIdentifier(identifier.trim());
        router.replace("/");
        router.refresh();
        return;
      }
      setError(data.error || "Login failed");
      setCanResend(data.code === "unverified");
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setBusy(true);
    try {
      await post("/api/auth/resend", { identifier });
      setError("");
      setCanResend(false);
      setNotice({ ok: true, text: "If that account is waiting for verification, a new link is on its way." });
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  const inputStyle = (name: string): CSSProperties => ({
    ...fieldInputStyle,
    borderColor: focused === name ? "var(--accent)" : COLORS.border,
    boxShadow: focused === name ? "0 0 0 3px rgba(251,114,80,.14)" : "none",
  });
  const textField = (name: string, label: string, value: string, set: (v: string) => void, opts: { type?: string; autoComplete: string; autoFocus?: boolean; delay: number; list?: string }) => (
    <label style={{ display: "flex", flexDirection: "column", gap: "8px", animation: "fadeUp .45s both", animationDelay: `${opts.delay}ms` }}>
      <span style={labelStyle}>{label}</span>
      <input
        type={opts.type ?? "text"}
        name={name}
        id={name}
        list={opts.list}
        value={value}
        onChange={(e) => set(e.target.value)}
        onFocus={() => setFocused(name)}
        onBlur={() => setFocused("")}
        autoComplete={opts.autoComplete}
        autoFocus={opts.autoFocus}
        style={inputStyle(name)}
      />
    </label>
  );

  return (
    <div
      style={{
        ["--accent" as string]: COLORS.accent,
        position: "relative", minHeight: "var(--te-app-h)", display: "flex", alignItems: "center", justifyContent: "center",
        background: "radial-gradient(120% 90% at 70% 25%, #10131a 0%, #06070a 62%)", padding: "24px", overflow: "hidden",
      }}
    >
      <Reactor accent={COLORS.accent} />
      <div
        style={{
          position: "absolute", inset: 0, zIndex: 0, pointerEvents: "none",
          background: "repeating-linear-gradient(0deg,rgba(255,255,255,.016) 0px,rgba(255,255,255,.016) 1px,transparent 1px,transparent 3px)",
        }}
      />

      <div className="te-mobile-hide" style={{ position: "absolute", zIndex: 1, top: "7%", left: "6%", pointerEvents: "none", animation: "loginFloat 6s ease-in-out infinite" }}>
        <Mascot size={92} pose="fly" />
      </div>

      <div
        className="te-login-grid"
        style={{
          position: "relative", zIndex: 1, width: "100%", maxWidth: "1180px",
          display: "grid", gridTemplateColumns: "380px minmax(0,1fr)", alignItems: "end", gap: "clamp(40px, 7vw, 120px)",
        }}
      >
      <div style={{ display: "flex", flexDirection: "column", gap: "18px", alignItems: "center" }}>
      <div className="te-mobile-hide" style={{ display: "flex", flexDirection: "column", gap: "8px", alignSelf: "stretch", animation: "fadeUp .6s both", animationDelay: "120ms" }}>
        <span style={{ fontSize: FONT.xs, letterSpacing: ".22em", fontWeight: 700, color: COLORS.accent }}>AUTONOMOUS TICKET DELIVERY</span>
        <h1 style={{ margin: 0, fontSize: "clamp(28px, 2.6vw, 38px)", lineHeight: 1.08, fontWeight: 800, color: STAGE_TEXT, letterSpacing: "-.02em" }}>
          Tickets in.<br />
          <span style={{ background: "linear-gradient(90deg,#FFB547,var(--accent))", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>Pull requests out.</span>
        </h1>
      </div>
      <form
        onSubmit={onSubmit}
        style={{
          ...modalShellStyle({ radius: "18px" }),
          position: "relative", zIndex: 1,
          padding: "34px 30px", width: "100%", maxWidth: "380px",
          display: "flex", flexDirection: "column", gap: "22px",
          boxShadow: "0 40px 90px -30px #000, 0 0 60px -28px var(--accent)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "13px", animation: "fadeUp .45s both" }}>
          <Mascot size={104} pose="wave" interactive />
          <div style={{ display: "flex", flexDirection: "column", lineHeight: 1 }}>
            <span style={logoText(FONT.xl)}>D-Agent</span>
            <span style={{ fontSize: FONT.xs, letterSpacing: ".16em", fontWeight: 600, marginTop: "5px", background: "linear-gradient(90deg,var(--te-faint) 0%,var(--te-faint) 30%,var(--te-sheen-text) 45%,var(--accent) 52%,var(--te-faint) 65%,var(--te-faint) 100%)", backgroundSize: "220% 100%", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", animation: "subtitleFlow 3.2s linear infinite" }}>{registering ? "CREATE AN ACCOUNT" : "SIGN IN TO CONTINUE"}</span>
          </div>
        </div>

        {registering ? (
          <>
            {textField("email", "EMAIL", email, setEmail, { type: "email", autoComplete: "email", autoFocus: true, delay: 40 })}
            {textField("username", "USERNAME", username, setUsername, { autoComplete: "username", delay: 80 })}
          </>
        ) : (
          textField("identifier", "USERNAME OR EMAIL", identifier, setIdentifier, { autoComplete: "username", autoFocus: true, delay: 60, list: "te-login-recent" })
        )}

        <label style={{ display: "flex", flexDirection: "column", gap: "8px", animation: "fadeUp .45s both", animationDelay: "120ms" }}>
          <span style={labelStyle}>PASSWORD</span>
          <div style={{ position: "relative" }}>
            <input
              type={reveal ? "text" : "password"}
              name="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onFocus={() => setFocused("password")}
              onBlur={() => setFocused("")}
              placeholder="••••••••••••••••"
              autoComplete={registering ? "new-password" : "current-password"}
              style={inputStyle("password")}
            />
            <button
              type="button"
              onClick={(e) => { fireBoltFromEvent(e); setReveal((v) => !v); }}
              tabIndex={-1}
              aria-label={reveal ? "Hide password" : "Show password"}
              style={{
                position: "absolute", right: "4px", top: "50%", transform: "translateY(-50%)",
                width: "30px", height: "30px", display: "flex", alignItems: "center", justifyContent: "center",
                background: "transparent", border: "none", cursor: "pointer", color: COLORS.textDim,
              }}
            >
              {reveal ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.5 5.4A9.6 9.6 0 0112 5c5 0 9 4 10 7-.4 1.2-1.1 2.5-2.1 3.6M6.7 6.7C4.6 8 3.2 9.9 2 12c1 3 5 7 10 7 1.3 0 2.5-.2 3.6-.7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M2 12c1-3 5-7 10-7s9 4 10 7c-1 3-5 7-10 7s-9-4-10-7z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.7" /></svg>
              )}
            </button>
          </div>
        </label>

        {!registering && <label style={{ display: "flex", alignItems: "center", gap: "9px", cursor: "pointer", fontSize: FONT.base, color: COLORS.textDim, animation: "fadeUp .45s both", animationDelay: "120ms" }}>
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            style={{ width: "15px", height: "15px", accentColor: COLORS.accent, cursor: "pointer" }}
          />
          Remember me for 30 days
        </label>}

        <datalist id="te-login-recent">
          {recent.map((r) => <option key={r} value={r} />)}
        </datalist>

        <AnimatePresence initial={false}>
        {notice && (
          <Reveal key="n">
          <div style={{ ...tintedCard(notice.ok ? "success" : "danger", { padding: "10px 13px", radius: "9px" }), fontSize: FONT.base, color: notice.ok ? COLORS.success : "var(--te-btn-danger-text)", animation: "fadeUp .3s both" }}>
            {notice.text}
          </div>
          </Reveal>
        )}
        {error && (
          <Reveal key="r">
          <div style={{ ...tintedCard("danger", { padding: "10px 13px", radius: "9px" }), fontSize: FONT.base, color: "var(--te-btn-danger-text)", animation: "fadeUp .3s both" }}>
            {error}
            {canResend && (
              <button type="button" onClick={resend} disabled={busy} style={{ display: "block", marginTop: "6px", background: "none", border: "none", padding: 0, cursor: "pointer", color: COLORS.accent, fontWeight: 700, fontSize: FONT.base }}>
                Resend verification email
              </button>
            )}
          </div>
          </Reveal>
        )}
        </AnimatePresence>

        <button
          type="submit"
          onClick={(e) => fireBoltFromEvent(e)}
          disabled={busy || !ready}
          style={{
            ...ctaButtonStyle("primary", { height: "42px" }),
            ...ringBorder({
              fill: COLORS.accent, variant: "filled", cornerPx: 8,
              extraAnimation: "fadeUp .45s both", extraAnimationDelay: "170ms",
            }),
            justifyContent: "center",
            opacity: busy || !ready ? 0.6 : 1,
            cursor: busy || !ready ? "not-allowed" : "pointer",
          }}
        >
          {busy ? (registering ? "Creating…" : "Signing in…") : registering ? "Create account" : "Sign in"}
        </button>

        <button
          type="button"
          onClick={() => switchMode(registering ? "signin" : "register")}
          style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: FONT.base, color: COLORS.textDim }}
        >
          {registering ? "Already have an account? Sign in" : "No account yet? Create one"}
        </button>
      </form>
      <div aria-live="polite" style={{ minHeight: "22px", textAlign: "center" }}>
        <span key={sloganIdx} style={{ display: "inline-block", fontSize: FONT.base, fontWeight: 600, letterSpacing: ".02em", color: STAGE_DIM, animation: "fadeUp .6s both" }}>
          {SLOGANS[sloganIdx]}
        </span>
      </div>
      </div>

      <section className="te-mobile-hide" style={{ display: "flex", flexDirection: "column", gap: "26px", paddingBottom: "6px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "12px", maxWidth: "720px" }}>
          {STEPS.map((st, i) => (
            <div
              key={st.title}
              style={{
                display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: "6px", padding: "12px 10px 14px", borderRadius: "14px",
                background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.10)", backdropFilter: "blur(6px)",
                animation: "fadeUp .55s both", animationDelay: `${260 + i * 90}ms`,
              }}
            >
              <div style={{ flex: "0 0 auto", width: "84px" }}><Mascot size={84} pose={st.pose} interactive /></div>
              <div style={{ display: "flex", flexDirection: "column", gap: "3px", minWidth: 0 }}>
                <span style={{ fontSize: FONT.base, fontWeight: 700, color: STAGE_TEXT }}>{st.title}</span>
                <span style={{ fontSize: FONT.xs, lineHeight: 1.45, color: STAGE_DIM }}>{st.text}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
      </div>
    </div>
  );
}
