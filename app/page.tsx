export default function Home() {
  return (
    <div className="min-h-screen bg-[#0f172a] text-white flex flex-col items-center justify-center p-4">
      <h1 className="text-3xl font-bold mb-2">AlerteFeu DZ</h1>
      <p className="text-lg text-gray-300 mb-8">
        Signalement de feux de forêt, alertes en temps réel
      </p>
      <a
        href="tel:14"
        className="px-6 py-3 bg-red-600 hover:bg-red-700 rounded-lg font-semibold mb-6 transition-colors"
      >
        Appeler le 14
      </a>
      <p className="text-sm text-gray-400 mb-4">
        Tendance du vent et itinéraires : indicatifs. Les consignes officielles priment.
      </p>
      <p className="text-sm text-gray-500">
        Application en construction
      </p>
    </div>
  );
}
