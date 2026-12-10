import { login } from "@/app/auth-actions";
import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <div className="wh-login-container">
      {/* ── Left: forest green brand panel ──────────────────────── */}
      <div className="wh-login-left" aria-hidden="true">
        <div className="wh-login-logo">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
            <path d="M9 5a2 2 0 012-2h2a2 2 0 012 2" opacity="0.6"/>
          </svg>
          <span>Groom Studio</span>
        </div>

        <div className="wh-login-left-body">
          <p className="wh-login-eyebrow">WAITHERE · QUEUE & BOOKING SYSTEM</p>
          <h1 className="wh-login-headline">
            Your salon.<br />
            Your team.<br />
            <em>One workspace.</em>
          </h1>
          <p className="wh-login-subtext">
            The complete platform for managing appointments, walk-ins, and your team—all in one place. Built for salons, barbershops, and beauty professionals.
          </p>
        </div>

        <p className="wh-login-tagline">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
          Secure · Connected · Built for teams
        </p>
      </div>

      {/* ── Right: cream panel with white form card ──────────────── */}
      <main className="wh-login-right">
        <div className="wh-login-card">
          <p className="wh-login-card-eyebrow">
            SALON ERP
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M5 12h14M12 5l7 7-7 7"/>
            </svg>
          </p>

          <h2 className="wh-login-card-title">Welcome back</h2>
          <p className="wh-login-card-subtitle">Sign in to your salon workspace</p>

          <LoginForm action={login} />
        </div>
      </main>
    </div>
  );
}
