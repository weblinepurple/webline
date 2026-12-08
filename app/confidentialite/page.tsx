export default function ConfidentialitePage() {
  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">Confidentialit&amp;eacute;</h1>
      <p className="text-gray-400 mb-6">
        Politique de protection des donn&amp;eacute;es personnelles - AlerteFeu DZ.
      </p>

      <div className="bg-[#1e293b] border border-gray-700 rounded-lg p-5 space-y-4">
        <h2 className="text-lg font-bold text-white mb-2">Donn&amp;eacute;es collect&amp;eacute;es</h2>
        <ul className="list-disc list-inside text-gray-300 text-sm space-y-2">
          <li>Position GPS (uniquement lors d&amp;#39;un signalement ou du mode &amp;laquo; dans la zone &amp;raquo;)</li>
          <li>Photo prise à l&amp;#39;appareil (m&amp;eacute;tadonn&amp;eacute;es EXIF retir&amp;eacute;es avant stockage)</li>
          <li>Adresse e-mail (pour la cr&amp;eacute;ation de compte)</li>
        </ul>

        <h2 className="text-lg font-bold text-white mb-2">Finalit&amp;eacute;</h2>
        <p className="text-gray-300 text-sm">
          Les donn&amp;eacute;es sont utilis&amp;eacute;es pour g&amp;egrave;rer les signalements de feux, envoyer des alertes de proximit&amp;eacute; et permettre le suivi des incidents par les op&amp;eacute;rateurs de la Protection civile.
        </p>

        <h2 className="text-lg font-bold text-white mb-2">Dur&amp;eacute;e de conservation</h2>
        <p className="text-gray-300 text-sm">
          Les photos sont supprim&amp;eacute;es automatiquement apr&amp;egrave;s 30 jours (conformit&amp;eacute; loi 18-07). Les signalements sont conserv&amp;eacute;s pour le suivi des incidents.
        </p>

        <h2 className="text-lg font-bold text-white mb-2">Vos droits</h2>
        <p className="text-gray-300 text-sm">
          Droit d&amp;#39;acc&amp;egrave;s, de rectification et de suppression de vos donn&amp;eacute;es. Contactez l&amp;#39;op&amp;eacute;rateur pour exercer ces droits.
        </p>

        <h2 className="text-lg font-bold text-white mb-2">Conformit&amp;eacute;</h2>
        <p className="text-gray-300 text-sm">
          Ce prototype n&amp;#39;est pas encore d&amp;eacute;clar&amp;eacute; &amp;agrave; l&amp;#39;ANPDP. Une d&amp;eacute;claration ou autorisation sera n&amp;eacute;cessaire avant tout lancement commercial (loi 18-07 relative à la protection des donn&amp;eacute;es personnelles).
        </p>
      </div>
    </div>
  );
}
