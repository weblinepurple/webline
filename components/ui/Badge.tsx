interface BadgeProps {
  children: React.ReactNode;
  variant?: "confirme" | "non_confirme" | "faible";
  className?: string;
}

export default function Badge({
  children,
  variant = "non_confirme",
  className,
}: BadgeProps) {
  const variants = {
    confirme: "bg-green-600 text-white",
    non_confirme: "bg-yellow-500 text-[#0f172a]",
    faible: "bg-orange-500 text-[#0f172a]",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold ${variants[variant]} ${className ?? ""}`}
    >
      {children}
    </span>
  );
}
