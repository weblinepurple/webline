interface CardProps {
  children: React.ReactNode;
  className?: string;
}

export default function Card({ children, className }: CardProps) {
  return (
    <div
      className={`bg-[#1e293b] border border-gray-700 rounded-lg p-4 ${className ?? ""}`}
    >
      {children}
    </div>
  );
}
