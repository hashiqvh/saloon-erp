import type { ReactNode } from "react";
import { cookies } from "next/headers";
import "./globals.css";

export const metadata = {
  title: "WaitHere.Paddlecraft",
  description: "Salon operations management",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const jar = await cookies();
  const appearance = jar.get("appearance")?.value ?? "system";
  const theme = ["system", "light", "dark"].includes(appearance)
    ? appearance
    : "system";
  return (
    <html lang="en" data-theme={theme}>
      <body>{children}</body>
    </html>
  );
}
