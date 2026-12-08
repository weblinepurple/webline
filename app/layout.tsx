import type { Metadata } from "next";
import "./globals.css";
import SWRegister from "@/components/sw-register";

export const metadata: Metadata = {
  title: "AlerteFeu DZ",
  description: "Signalement de feux de forêt, alertes en temps réel",
  manifest: "/manifest.webmanifest",
  themeColor: "#ef4444",
  viewport: {
    width: "device-width",
    initialScale: 1,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <SWRegister />
        {children}
      </body>
    </html>
  );
}
