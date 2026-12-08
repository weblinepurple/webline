export default function DisclaimerBanner({ className = "" }: { className?: string }) {
  return (
    <div className={`bg-orange-500/10 border border-orange-500/30 rounded-lg p-3 ${className}`}>
      <p className="text-xs text-orange-100">
        Tendance du vent et itinéraires : indicatifs, jamais une garantie. Les consignes officielles priment. Urgence : 14.
      </p>
    </div>
  );
}
