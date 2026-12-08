import type { Metadata, Viewport } from "next";
import "./globals.css";
import SWRegister from "@/components/sw-register";
import Header from "@/components/Header";
import BottomNav from "@/components/BottomNav";

export const metadata: Metadata = {
  title: "AlerteFeu DZ",
  description: "Signalement de feux de forêt, alertes en temps réel",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ef4444",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="bg-[#0f172a] text-white min-h-screen flex flex-col">
        <SWRegister />
        <Header />
        {/* pb-20 : espace pour la barre de navigation fixe */}
        <main className="flex-1 flex flex-col pb-20">{children}</main>
        <BottomNav />
      </body>
    </html>
  );
}
