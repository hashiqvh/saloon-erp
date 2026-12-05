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
        background: "var(--bg)",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 400,
          background: "var(--surface)",
          border: "1px solid var(--line)",
          borderRadius: 20,
          padding: "36px 32px 40px",
          boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <p
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.12em",
              color: "var(--muted)",
              textTransform: "uppercase",
              marginBottom: 8,
            }}
          >
            WAITHERE.PADDLECRAFT
          </p>
          <h1
            style={{
              fontSize: 26,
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
