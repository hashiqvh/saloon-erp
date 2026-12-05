import { login } from "@/app/auth-actions";
import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <div style={{ width: "100%", maxWidth: 400 }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <p
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.12em",
              color: "var(--muted)",
              textTransform: "uppercase",
              marginBottom: 4,
            }}
          >
            WAITHERE.PADDLECRAFT
          </p>
          <h1
            style={{
              fontSize: 28,
              fontWeight: 800,
              color: "var(--text)",
              margin: 0,
            }}
          >
            Sign in
          </h1>
        </div>
        <LoginForm action={login} />
      </div>
    </div>
  );
}
