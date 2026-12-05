import { login } from "@/app/auth-actions";
import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <div className="split-login">
      {/* ── Left: dark hero panel ──────────────────────── */}
      <div className="split-login-hero" aria-hidden="true">
        <div className="split-login-logo">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2" y="3" width="20" height="4" rx="1" fill="currentColor" opacity=".9"/>
            <rect x="2" y="10" width="20" height="4" rx="1" fill="currentColor" opacity=".65"/>
            <rect x="2" y="17" width="20" height="4" rx="1" fill="currentColor" opacity=".4"/>
          </svg>
          <span>salon.</span>
        </div>

        <div className="split-login-hero-body">
          <p className="split-login-eyebrow">A CLEARER WAY TO WORK</p>
          <h1 className="split-login-headline">
            Every branch.<br />
            Every person.<br />
            <em>One workspace.</em>
          </h1>
          <p className="split-login-sub">
            The foundation for your salon&rsquo;s daily operations.
            Organized, connected, and built around your team.
          </p>
        </div>

        <p className="split-login-tagline">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
          Separate workspaces. Shared possibilities.
        </p>

        {/* decorative circle */}
        <div className="split-login-deco" aria-hidden="true" />
      </div>

      {/* ── Right: form panel ──────────────────────────── */}
      <main className="split-login-form-panel">
        <div className="split-login-form-inner">
          <p className="split-login-form-eyebrow">
            SALON ERP
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M5 12h14M12 5l7 7-7 7"/>
            </svg>
          </p>

          <div className="split-login-form-heading">
            <h2>Welcome back</h2>
            <p>Sign in to your salon.</p>
          </div>

          <LoginForm action={login} />

          <div className="split-login-alt-links">
            <a href="/workspaces">Workspace sign-in</a>
            <a href="/platform/login">Platform sign-in</a>
          </div>
        </div>
      </main>
    </div>
  );
}
