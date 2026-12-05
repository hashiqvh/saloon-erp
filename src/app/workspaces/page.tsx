import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { logout } from "@/app/auth-actions";

export default async function WorkspacesPage() {
  const user = await requireUser();
  if (user.platform) redirect("/platform/websites");

  const memberships = await db.membership.findMany({
    where: { userId: user.id, active: true },
    include: {
      tenant: { select: { id: true, name: true, slug: true, color: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  if (memberships.length === 1) {
    redirect(`/t/${memberships[0].tenantId}/paddlecraft-home`);
  }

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
      <div style={{ width: "100%", maxWidth: 480 }}>
        <p
          style={{
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: "0.12em",
            color: "var(--muted)",
            textTransform: "uppercase",
            marginBottom: 4,
            textAlign: "center",
          }}
        >
          WAITHERE.PADDLECRAFT
        </p>
        <h1
          style={{
            textAlign: "center",
            fontSize: 24,
            fontWeight: 800,
            marginBottom: 24,
          }}
        >
          Choose a workspace
        </h1>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {memberships.map((m) => (
            <a
              key={m.tenantId}
              href={`/t/${m.tenantId}/paddlecraft-home`}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "16px 18px",
                background: "var(--surface)",
                borderRadius: 14,
                border: "1px solid var(--line)",
                fontWeight: 600,
                fontSize: 16,
              }}
            >
              <span
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  background: m.tenant.color,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#fff",
                  fontWeight: 800,
                  fontSize: 16,
                  flexShrink: 0,
                }}
              >
                {m.tenant.name[0]}
              </span>
              {m.tenant.name}
            </a>
          ))}
        </div>
        <form action={logout} style={{ marginTop: 24, textAlign: "center" }}>
          <button
            type="submit"
            style={{
              background: "none",
              border: "none",
              color: "var(--muted)",
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
