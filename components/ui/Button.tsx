"use client";

interface ButtonProps {
  children: React.ReactNode;
  variant?: "primary" | "danger" | "secondary";
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}

export default function Button({
  children,
  variant = "primary",
  onClick,
  type = "button",
  disabled,
  className,
}: ButtonProps) {
  const base = "px-4 py-3 rounded font-semibold min-h-[48px] flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed transition-colors";
  const variants = {
    primary: "bg-red-600 hover:bg-red-700 text-white",
    danger: "bg-red-700 hover:bg-red-800 text-white border border-red-500",
    secondary: "bg-[#1e293b] hover:bg-[#334155] text-white border border-gray-600",
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${base} ${variants[variant]} ${className ?? ""}`}
    >
      {children}
    </button>
  );
}
