import { login } from "@/app/auth-actions";
import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <div className="wh-login-container">
      {/* ── Left: deep WaitHere green brand panel ──────────────────────── */}
      <div className="wh-login-left" aria-hidden="true">
        <div className="wh-login-logo">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="8.5" cy="10.5" r="1.5" fill="currentColor"/>
            <circle cx="15.5" cy="10.5" r="1.5" fill="currentColor"/>
            <path d="M12 2a8 8 0 00-8 8v3a2 2 0 002 2h12a2 2 0 002-2v-3a8 8 0 00-8-8z"/>
            <path d="M6 15v5a2 2 0 002 2h8a2 2 0 002-2v-5"/>
          </svg>
          <span>WaitHere</span>
        </div>

        <div className="wh-login-left-body">
          <h1 className="wh-login-headline">
            Run your salon's bookings from one calm dashboard
          </h1>
          <p className="wh-login-subtext">
            Manage appointments, walk-ins, staff schedules, and daily revenue—all in one elegant workspace built for salon teams.
          </p>
          
          <div className="wh-login-features">
            <span className="wh-login-feature-chip">Live bookings</span>
            <span className="wh-login-feature-chip">Appointments</span>
            <span className="wh-login-feature-chip">Staff & chairs</span>
            <span className="wh-login-feature-chip">Daily ledger</span>
          </div>
        </div>

        <p className="wh-login-tagline">
          Secure · Connected · Built for teams
        </p>
      </div>

      {/* ── Right: warm white panel with sign-in card ──────────────── */}
      <main className="wh-login-right">
        <div className="wh-login-card">
          <h2 className="wh-login-card-title">Sign in</h2>
          <p className="wh-login-card-subtitle">Welcome back to your workspace</p>

          <LoginForm action={login} />
        </div>
      </main>
    </div>
  );
}
