"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { href: "/", label: "Carte" },
  { href: "/signaler", label: "Signaler" },
  { href: "/que-faire", label: "Que faire" },
  { href: "/compte", label: "Compte" },
];

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-[#0f172a] border-t border-gray-700 p-2">
      <div className="flex justify-around">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-col items-center gap-1 text-xs ${pathname === item.href ? "text-red-500" : "text-gray-400"}`}
          >
            <span>{item.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
