export default function ConfidentialitePage() {
  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">Confidentialité</h1>
      <p className="text-gray-400 mb-6">
        Politique de protection des données personnelles - AlerteFeu DZ.
      </p>

      <div className="bg-[#1e293b] border border-gray-700 rounded-lg p-5 space-y-4">
        <h2 className="text-lg font-bold text-white mb-2">Données collectées</h2>
        <ul className="list-disc list-inside text-gray-300 text-sm space-y-2">
          <li>Position GPS (uniquement lors d'un signalement ou du mode « dans la zone »)</li>
          <li>Photo prise à l'appareil (métadonnées EXIF retirées avant stockage)</li>
          <li>Adresse e-mail (pour la création de compte)</li>
        </ul>

        <h2 className="text-lg font-bold text-white mb-2">Finalité</h2>
        <p className="text-gray-300 text-sm">
          Les données sont utilisées pour gérer les signalements de feux, envoyer des alertes de proximité et permettre le suivi des incidents par les opérateurs de la Protection civile.
        </p>

        <h2 className="text-lg font-bold text-white mb-2">Durée de conservation</h2>
        <p className="text-gray-300 text-sm">
          Les photos sont supprimées automatiquement après 30 jours (conformité loi 18-07). Les signalements sont conservés pour le suivi des incidents.
        </p>

        <h2 className="text-lg font-bold text-white mb-2">Vos droits</h2>
        <p className="text-gray-300 text-sm">
          Droit d'accès, de rectification et de suppression de vos données. Contactez l'opérateur pour exercer ces droits.
        </p>

        <h2 className="text-lg font-bold text-white mb-2">Conformité</h2>
        <p className="text-gray-300 text-sm">
          Ce prototype n'est pas encore déclaré à l'ANPDP. Une déclaration ou autorisation sera nécessaire avant tout lancement commercial (loi 18-07 relative à la protection des données personnelles).
        </p>
      </div>
    </div>
  );
}
