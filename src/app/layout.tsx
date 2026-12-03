import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Salon | Salon & Beauty ERP",
  description:
    "Manage your salon, branches and team in one secure workspace.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <a href="#main-content" className="skip">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
