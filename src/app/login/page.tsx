import { Scissors } from "lucide-react";
import { login } from "@/app/auth-actions";
import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <main className="frappe-login">
      <div className="frappe-login-brand">
        <span className="sidebar-brand-mark">
          <Scissors size={20} aria-hidden="true" />
        </span>
        <span>
          WaitHere<span className="frappe-brand-byline">by Paddlecraft</span>
        </span>
      </div>
      <section className="frappe-login-card" aria-labelledby="login-title">
        <div className="frappe-login-heading">
          <h1 id="login-title">Welcome back</h1>
          <p>Sign in to your salon workspace.</p>
        </div>
        <LoginForm action={login} />
      </section>
      <p className="frappe-login-footer">
        A little less admin. More time for your clients.
      </p>
    </main>
  );
}
