import Link from "next/link";
import { requirePlatform } from "@/lib/auth";
import { logout } from "@/app/auth-actions";
import "./websites.css";

export default async function WebsitesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePlatform();
  return (
    <div className="website-admin">
      <header className="website-admin-nav">
        <Link href="/platform/websites">
          <strong>Paddlecraft</strong>
          <span> / Platform websites</span>
        </Link>
        <div>
          <span>{user.name}</span>
          <form action={logout}>
            <button>Sign out</button>
          </form>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
