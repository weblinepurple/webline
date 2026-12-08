const sections: { titre: string; contenu: React.ReactNode }[] = [
  {
    titre: "Données collectées",
    contenu: (
      <ul className="list-disc list-inside space-y-1">
        <li>Compte : prénom, nom, adresse e-mail, mot de passe (chiffré par Supabase Auth).</li>
        <li>Signalement : position GPS (ou point placé à la main), date et heure, type, photo.</li>
        <li>
          Dernière position connue : enregistrée <b>une seule fois à l&apos;ouverture de l&apos;application</b>, uniquement si vous y avez
          consenti, pour vous envoyer des alertes de proximité. Aucun suivi en continu.
        </li>
        <li>Identifiant de discussion Telegram, si vous liez votre compte au bot d&apos;alerte.</li>
      </ul>
    ),
  },
  {
    titre: "Finalités",
    contenu:
      "Gérer les signalements de feux, les afficher sur la carte publique (sans identité ni photo), permettre leur vérification par les opérateurs et envoyer des alertes aux personnes proches.",
  },
  {
    titre: "Qui voit quoi",
    contenu: (
      <ul className="list-disc list-inside space-y-1">
        <li>Public : position approximative de l&apos;incident, type, statut, nombre de signalements. Jamais votre nom ni vos photos.</li>
        <li>Opérateurs : détail des déclarations (auteur, coordonnées, photo via un lien temporaire de 10 minutes).</li>
        <li>Les photos sont stockées dans un espace privé, jamais publié.</li>
      </ul>
    ),
  },
  {
    titre: "Durée de conservation",
    contenu:
      "Les photos sont supprimées automatiquement au bout de 30 jours. Les photos sont réduites et ré-encodées dans le navigateur avant envoi, ce qui retire en général les métadonnées EXIF. Les signalements (sans photo) sont conservés pour le suivi des incidents.",
  },
  {
    titre: "Vos droits",
    contenu:
      "Vous pouvez retirer vos consentements à tout moment (page Compte), délier Telegram, et demander l'accès, la rectification ou la suppression de vos données auprès de l'opérateur.",
  },
  {
    titre: "Statut du service",
    contenu:
      "AlerteFeu DZ est un prototype réalisé lors d'un hackathon. Il ne remplace pas les services d'urgence : en danger, appelez le 14. Les informations de vent et les conseils de déplacement sont indicatifs et ne constituent jamais une garantie. Ce prototype n'est pas encore déclaré à l'ANPDP ; une déclaration sera nécessaire avant toute exploitation réelle (loi 18-07).",
  },
];

export default function ConfidentialitePage() {
  return (
    <div className="space-y-4 max-w-xl mx-auto w-full p-4">
      <h1 className="text-2xl font-bold">Confidentialité</h1>
      <p className="text-gray-400 text-sm">Politique de protection des données personnelles — AlerteFeu DZ.</p>
      <div className="bg-[#1e293b] border border-gray-700 rounded-xl p-5 space-y-5">
        {sections.map((s) => (
          <section key={s.titre}>
            <h2 className="text-base font-bold mb-1">{s.titre}</h2>
            <div className="text-gray-300 text-sm leading-relaxed">{s.contenu}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
