"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { href: "/", label: "Carte", icon: "🗺️" },
  { href: "/signaler", label: "Signaler", icon: "📷" },
  { href: "/zone", label: "Je suis dans la zone", icon: "📍" },
  { href: "/que-faire", label: "Que faire", icon: "🛟" },
  { href: "/compte", label: "Compte", icon: "👤" },
];

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-[1100] bg-[#0f172a] border-t border-gray-800 pb-[env(safe-area-inset-bottom)]">
      <div className="flex justify-around">
        {navItems.map((item) => {
          const actif = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex-1 flex flex-col items-center gap-0.5 py-2 text-[11px] leading-tight text-center ${
                actif ? "text-red-500" : "text-gray-400"
              }`}
            >
              <span aria-hidden className="text-lg">{item.icon}</span>
              <span>{item.label === "Je suis dans la zone" ? "Dans la zone" : item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
