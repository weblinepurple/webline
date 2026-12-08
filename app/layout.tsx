import type { Metadata } from "next";
import "./globals.css";
import SWRegister from "@/components/sw-register";
import Header from "@/components/Header";
import BottomNav from "@/components/BottomNav";
import DisclaimerBanner from "@/components/DisclaimerBanner";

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
      <body className="bg-[#0f172a] text-white min-h-screen flex flex-col">
        <SWRegister />
        <Header />
        <main className="flex-1 p-4">{children}</main>
        <DisclaimerBanner />
        <BottomNav />
      </body>
    </html>
  );
}
