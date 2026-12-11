import type { ReactNode } from "react";
import { cookies } from "next/headers";
import "./globals.css";
import "../styles/waithere.css";
import "../styles/waithere-mobile.css";
import { Geist, Inter, DM_Sans, Manrope } from "next/font/google";
import { cn } from "@/lib/utils";

const geist   = Geist({ subsets: ["latin"], variable: "--font-sans" });
const inter   = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const dmSans  = DM_Sans({ subsets: ["latin"], variable: "--font-dm", display: "swap" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });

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
    <html lang="en" data-theme={theme} className={cn("font-sans", geist.variable, inter.variable, dmSans.variable, manrope.variable)}>
      <body>{children}</body>
    </html>
  );
}
