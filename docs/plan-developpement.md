> ⚠️ **Document historique.** Hébergement réel : **Render** (frontend) + **Supabase** (backend), pas Vercel. Règle de statut en vigueur : tout signalement est visible immédiatement (`signale`), la confirmation est faite **uniquement par un opérateur** (voir `supabase/migrations/003_signalement_visible.sql` et le README).

# AlerteFeu DZ : plan de développement pour l'agent de code

Date : 8 décembre 2026

Ce plan est destiné à l'agent de code. Il complète le cahier des charges technique (cahier-des-charges.md) : **en cas de différence, ce plan prévaut.** Les limites des services gratuits ont été vérifiées dans leur documentation officielle à la date ci-dessus.

## 1. L'application est-elle déployable ?

Oui. Toute la chaîne tient sur des offres gratuites : Vercel pour le site, Supabase pour la base, les photos et le temps réel, NASA FIRMS, Open-Meteo, OpenRouteService et le bot Telegram pour les données et les messages. Le jury ouvre un lien HTTPS, ce qui est aussi nécessaire pour la caméra et le GPS du téléphone.

Cinq contraintes réelles à connaître avant de coder :

| Contrainte | Fait vérifié | Conséquence |
|---|---|---|
| Cron Vercel | Sur le plan gratuit (Hobby), un cron ne peut tourner qu'une fois par jour, et une expression plus fréquente fait échouer le déploiement | L'import FIRMS toutes les 30 min passe par pg_cron dans Supabase, pas par Vercel |
| Usage commercial Vercel | Le plan Hobby est limité à un usage personnel non commercial | Correct pour le hackathon, plan payant avant toute vente |
| Pause Supabase | Un projet gratuit peu actif pendant 7 jours est mis en pause | Ouvrir le tableau de bord ou faire des requêtes les jours précédant la démo |
| Quota OpenRouteService | Directions : 2 000 requêtes par jour et 40 par minute sur l'offre gratuite. Zone à éviter : 200 km² et 20 km de large au maximum, distance maximale 150 km avec zone à éviter | L'ellipse de danger reste petite et l'itinéraire de la démo est précalculé |
| Délai FIRMS | Les passages satellites sont espacés | Le point chaud confirme, le citoyen détecte |

Deux points à valider avec un humain : les e-mails de connexion de l'offre gratuite Supabase sont fortement limités à ma connaissance (voir étape 3), et l'hébergement hors d'Algérie peut relever d'un transfert de données à vérifier auprès de l'ANPDP.

## 2. Stack technique complète

| Couche | Choix | Remarque |
|---|---|---|
| Langage | TypeScript strict | Partout, front et serveur |
| Framework | Next.js (App Router) + React | Pages et routes d'API dans le même projet |
| Style | Tailwind CSS | Mobile d'abord |
| PWA | manifest.webmanifest + icônes + service worker minimal | Installable sur téléphone |
| Carte | Leaflet (`react-leaflet`) + fond OpenStreetMap | Mention obligatoire de la source des tuiles, usage léger |
| Dessin de zones | Leaflet-Geoman | Polygones d'entreprise |
| Géométrie | Turf.js (`@turf/turf`) | Ellipse de tendance du vent |
| Validation | zod | Entrées des routes d'API |
| Base | Supabase Postgres + PostGIS | Requêtes ST_DWithin |
| Authentification | Supabase Auth, e-mail et mot de passe | Comptes de démo créés à l'avance |
| Photos | Supabase Storage, bucket privé | Liens signés |
| Temps réel | Supabase Realtime sur incidents | Tableau de bord opérateur |
| Tâches planifiées | pg_cron + pg_net appelant une route Next.js protégée par un secret | Import FIRMS et alertes |
| Vent | Open-Meteo (`current=wind_speed_10m,wind_direction_10m`) | Gratuit sans clé pour un usage non commercial, à reconfirmer avant vente |
| Satellite | NASA FIRMS, source VIIRS_SNPP_NRT | Clé MAP_KEY gratuite |
| Itinéraire | OpenRouteService Directions v2 | Clé gratuite |
| Messagerie | Telegram Bot API par webhook, appels fetch directs | WhatsApp à décider, voir plus bas |
| Hébergement | Vercel (Hobby pour le hackathon) | Déploiement à chaque push sur main |
| Outils | Git, GitHub, Node LTS, Supabase CLI pour les migrations | Migrations versionnées dans /supabase/migrations |
| IA photo (optionnelle) | Modèle de détection de fumée pré-entraîné, exécuté dans le navigateur ou sur le serveur | Seulement si tout le reste est fini |

WhatsApp : l'envoi automatique de messages passe, à ma connaissance, par l'API WhatsApp Business, qui exige une validation. Pour 5 heures, Telegram est le choix sûr.

## 3. À préparer avant l'heure 0 (par des humains)

1. Dépôt GitHub vide, invité à tous les membres.
2. Projet Supabase : noter l'URL, la clé publique et la clé secrète. Activer l'extension PostGIS.
3. Compte Vercel relié à GitHub.
4. Clé MAP_KEY FIRMS (inscription gratuite avec une adresse e-mail).
5. Clé OpenRouteService (compte gratuit).
6. Bot Telegram créé avec BotFather, jeton noté.
7. Dans Supabase, désactiver la confirmation d'e-mail pour la démo et créer trois comptes : citoyen, entreprise, opérateur.

Variables d'environnement à placer dans Vercel et dans un fichier local `.env.local` non versionné : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `FIRMS_MAP_KEY`, `ORS_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `CRON_SECRET`. Un fichier `.env.example` sans valeurs est versionné.

## 4. Prompt maître

```
Tu es l'agent de développement du projet AlerteFeu DZ (hackathon, 5 h).
Lis d'abord le cahier des charges technique et ce plan.
Règles :
- TypeScript strict, interface en français, mobile d'abord.
- Fais uniquement ce que demande l'étape en cours, rien de plus.
- Un commit par étape, message court (feat: ..., fix: ...).
- Après chaque étape : lance le build, corrige les erreurs, résume en 5 lignes
  ce qui marche et ce qui reste.
- Aucun secret dans le code ni dans Git. Clés lues depuis process.env.
- Active RLS sur toute table. Les clés secrètes ne sont utilisées que côté serveur.
- Si un paramètre d'API est incertain, consulte la documentation officielle
  avant de coder. N'invente jamais un paramètre.
- Si le plan et la réalité divergent, propose l'alternative et attends ma réponse.
- Les textes affichés rappellent que la tendance du vent et l'itinéraire
  sont indicatifs et que les consignes officielles priment.
```

## 5. Étapes de programmation

Les durées sont des estimations pour un agent rapide, avec environ 40 minutes de marge sur 5 heures. Les étapes sans dépendance peuvent être menées en parallèle par l'équipe.

### Étape 1 : projet et déploiement (15 min)

Créer un projet Next.js (TypeScript, Tailwind, App Router) et installer : `@supabase/supabase-js`, `@supabase/ssr`, `react-leaflet`, `leaflet`, `@geoman-io/leaflet-geoman-free`, `@turf/turf`, `zod`.

Ajouter `manifest.webmanifest`, des icônes, une page d'accueil provisoire et `.env.example`. Pousser sur GitHub, relier à Vercel, renseigner les variables.

Validation : l'URL publique s'ouvre sur un téléphone en HTTPS.

### Étape 2 : base de données (25 min)

Migrations dans `/supabase/migrations` : tables `profiles`, `incidents`, `reports`, `hotspots`, `watch_zones`, `alerts`, `demo_routes`, comme dans le cahier des charges, avec ces corrections : `hotspots` stocke `latitude`, `longitude`, `detecte_le` avec une contrainte unique sur ces trois colonnes.

Les fonctions PostGIS sont dans le schéma `extensions` sur Supabase : le préciser dans les fonctions SQL (`set search_path = public, extensions`).

- Index GiST sur les colonnes de géométrie.
- Trigger qui crée une ligne `profiles` (rôle `citoyen`) à chaque inscription.
- RLS : citoyen lit et écrit ses propres signalements ; tout le monde lit une vue `public_incidents` (incidents confirmés, sans photo ni identité) ; l'opérateur lit tout ; une entreprise gère ses zones.
- Bucket privé `report-photos`. Activer Realtime sur `incidents`.
- Fonction SQL `attach_report(...)` en `security definer` qui applique le regroupement (500 m, 30 min) et renvoie l'incident, et fonction `evaluate_incident(id)` pour la confirmation (3 signalements ou point chaud à moins de 2 km).

Validation : insérer deux signalements à 300 m d'écart dans le SQL donne un seul incident avec `nb_signalements = 2`.

### Étape 3 : authentification (10 min)

Page `/connexion` (inscription et connexion par e-mail et mot de passe), client Supabase côté navigateur et côté serveur, garde de rôle pour `/operateur` et `/pro`.

À ma connaissance, l'envoi d'e-mails par défaut de Supabase est très limité : ne pas compter sur un lien magique pendant la démo, d'où l'e-mail et mot de passe avec comptes de démo.

Validation : un citoyen qui ouvre `/operateur` est redirigé.

### Étape 4 : carte publique (20 min)

Page `/` avec Leaflet plein écran, fond OpenStreetMap avec mention de la source, points chauds et incidents confirmés lus depuis la vue publique. Légende, bouton « Signaler un feu », bouton « Appeler le 14 » (lien `tel:14`).

Validation : des points de démo insérés en base apparaissent sur la carte.

### Étape 5 : formulaire de signalement (35 min)

Page `/signaler` : demande de position avec explication, repli par pointage manuel sur la carte (`position_approx = true`).

Caméra via `getUserMedia`, capture dans un canvas, export JPEG (qualité 0,7, 1280 px maximum). Cela retire les métadonnées EXIF et impose l'appareil. Pas d'import de galerie.

Type (fumée, flammes, gros feu), case de consentement obligatoire, bouton d'envoi.

Route `POST /api/reports` : valider avec zod, limiter à 5 signalements par heure et par compte, téléverser la photo dans le bucket privé, appeler `attach_report`.

Validation : un signalement crée un incident « non confirmé » et la photo n'a pas de données EXIF.

### Étape 6 : règles de confirmation (15 min) ✅ TERMINÉE

Après chaque signalement, la route appelle `evaluate_incident`. Un incident passe en « confirmé » à 3 signalements ou avec un point chaud à moins de 2 km dans les 24 dernières heures. Un incident non confirmé n'envoie aucune alerte.

Validation : trois signalements proches donnent un incident confirmé.

Implémenté :
- Migration `supabase/migrations/002_confirmation_rules.sql` : `evaluate_incident` insère une ligne dans `incident_status_log` (ancien/nouveau statut, horodatage, auteur système null) à chaque passage à `confirme`.
- Migration fusionnée dans `supabase/migrations/all.sql` (même modification).
- `attach_report` appelle déjà `evaluate_incident` (déjà présent).
- `POST /api/reports` récupère déjà le statut mis à jour après l'appel RPC.
- Script de test `scripts/test-confirmation.sql` : T2, T3, T4, sûreté (incident en_cours non modifié), nettoyage idempotent.

### Étape 7 : tableau de bord opérateur (25 min)

Page `/operateur` : liste en temps réel via Realtime, filtres par statut.

Page `/operateur/incidents/[id]` : carte, photos par lien signé de courte durée, nombre de signalements, vent, statuts (non confirmé, confirmé, unité en route, en cours, maîtrisé, clôturé, rejeté) avec horodatage, bouton de blocage d'un compte.

Validation : un nouvel incident apparaît sans recharger la page.

### Étape 8 : import FIRMS et tâche planifiée (15 min)

Route `GET /api/cron/tick`, protégée par l'en-tête `Authorization: Bearer <CRON_SECRET>`.

Appel : `https://firms.modaps.eosdis.nasa.gov/api/area/csv/<MAP_KEY>/VIIRS_SNPP_NRT/<ouest>,<sud>,<est>,<nord>/1` (de 1 à 5 jours par requête).

Cadre de recherche : limiter au nord du pays (par exemple ouest -9, sud 32, est 12, nord 37,2) pour éviter les torchères pétrolières du Sahara, qui peuvent être détectées comme des feux. Si la colonne `type` existe dans la réponse, ne garder que la végétation. À vérifier dans la documentation.

Convertir `acq_date` et `acq_time` (HHMM, UTC) en date, écarter la confiance `l`, insérer avec `on conflict do nothing`. Réévaluer les incidents non confirmés, puis envoyer les alertes manquantes (étape 10).

Dans Supabase : pg_cron et pg_net toutes les 30 minutes appellent cette route, avec l'URL et le secret rangés dans Vault.

Validation : un appel manuel de la route remplit `hotspots`, un deuxième appel ne crée pas de doublons.

### Étape 9 : vent et zone de tendance (10 min)

Fonction `getWind(lat, lon)` appelant Open-Meteo avec `current=wind_speed_10m,wind_direction_10m`, résultat enregistré sur l'incident.

Direction du danger = `(direction + 180) % 360`, car la valeur renvoyée est la direction d'où vient le vent.

Ellipse Turf : longueur `clamp(vitesse_kmh × 0,2 ; 1 ; 8)` km, largeur un tiers de la longueur, orientée vers la direction du danger. Les coefficients sont des paramètres de départ.

Affichage sur la carte avec la mention « Tendance indicative, pas une prévision ».

Validation : avec un vent du nord-ouest, l'ellipse pointe vers le sud-est.

### Étape 10 : bot Telegram, zones surveillées et alertes (35 min)

Route `POST /api/telegram` pour le webhook, vérifiée avec `TELEGRAM_WEBHOOK_SECRET`. Enregistrer le webhook avec `setWebhook`.

Liaison : l'app affiche un code à usage unique, l'utilisateur envoie `/start <code>` au bot, le serveur enregistre l'identifiant de conversation dans `profiles` après consentement.

Page `/pro` : dessin d'un polygone avec Leaflet-Geoman, zone tampon de 10 km, enregistrement dans `watch_zones`.

Fonction `sendAlerts(incident)` : citoyens liés à moins de 5 km et zones d'entreprise touchées (`ST_DWithin` en geography, tampon converti en mètres). Une ligne dans `alerts` avec contrainte unique évite les doublons.

Message : « Feu confirmé à X km, direction Y. Le vent pousse vers Z. Éloignez-vous et appelez le 14. »

Validation : un incident confirmé envoie un seul message à un téléphone de test en moins de 30 secondes.

### Étape 11 : mode « Je suis dans la zone » (25 min)

Page `/zone` : s'ouvre si un incident confirmé est à moins de 3 km. Elle affiche le feu, l'ellipse, une flèche d'éloignement, un itinéraire et les boutons « Appeler le 14 » et « Signaler ». Dans ce mode, un signalement sans photo est accepté avec `confiance = faible`.

Route `POST /api/route` : appelle OpenRouteService Directions v2 avec l'ellipse en `options.avoid_polygons` et une destination (point de rassemblement ou route éloignée du feu). Vérifier le format exact dans la documentation. Ne jamais exposer la clé au navigateur.

Itinéraire de la démo précalculé et stocké dans `demo_routes`, l'appel en direct restant un bonus. Afficher l'heure du dernier calcul.

Repli sans réseau : flèche vers le point de rassemblement et boussole.

Validation : avec une position simulée à 1,5 km du feu de démo, l'écran affiche la sortie guidée.

### Étape 12 : démo et pages obligatoires (15 min)

Bouton de mode démo réservé à l'opérateur, qui injecte un incident à Tikjda avec 3 signalements, un point chaud et un vent défini, puis déclenche l'alerte.

Pages `/que-faire` et `/confidentialite` (données collectées, finalité, durée de 30 jours pour les photos, droit de suppression, mention de la loi 18-07). Tâche de suppression des photos de plus de 30 jours.

Validation : le cycle complet se déroule en moins de 2 minutes sur un téléphone.

### Étape 13 : README, recette et rendu (15 min)

README : projet, objectif, technologies, lancement local, variables d'environnement, limites annoncées (tendance du vent indicative, délai FIRMS, itinéraire non garanti), mention de la déclaration ANPDP avant lancement commercial.

Rejouer les tests T1 à T8 du cahier des charges sur un vrai téléphone. Vérifier le lien, le dépôt et les commits, puis envoyer l'e-mail avant 16 h 00.

### Étape 14 (optionnelle) : indice IA de la photo

Seulement si les étapes 1 à 13 sont terminées. Vérifier avant usage la licence et la disponibilité d'un modèle pré-entraîné de détection de fumée.

Enregistrer un score dans `reports.score_ia` et l'afficher à l'opérateur comme un indice. Il ne bloque et ne confirme jamais un signalement.

## 6. Pièges à éviter

- Cron Vercel : ne pas créer de `vercel.json` avec un cron fréquent, le déploiement échouerait.
- Distances : toujours caster en `geography` pour compter en mètres.
- Vent : la valeur de l'API est la direction d'où il vient, pas où il va.
- Secrets : la clé secrète Supabase, le jeton Telegram et la clé OpenRouteService ne passent jamais par le navigateur.
- HTTPS : GPS et caméra ne fonctionnent pas en HTTP, sauf sur localhost.
- Pause Supabase : réveiller le projet la veille de la démo.
- Photos : jamais d'URL publique, uniquement des liens signés.
- Doublons d'alertes : toujours passer par la contrainte unique de `alerts`.

## 7. Si le temps manque

Couper dans cet ordre : étape 14, recalcul d'itinéraire en direct, filtres avancés de l'opérateur, page `/pro` en dessin de zone (garder une zone créée en base). Ne jamais couper l'alerte Telegram, le mode démo, ni la page de confidentialité.
