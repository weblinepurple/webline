# AlerteFeu DZ

Plateforme collaborative de signalement de feux de forêt en Algérie (prototype de hackathon).
Citoyens : photo + position → visible **immédiatement** sur la carte comme « Signalé (non vérifié) » → vérification par un
opérateur → alertes Telegram aux personnes à moins de 5 km. Compléments : NASA FIRMS, vent Open-Meteo (indicatif), mode
« Je suis dans la zone », consignes + appel du 14.

> Prototype : ne remplace pas les services d'urgence. En danger, appelez le **14**.

## Stack
Next.js 16 (App Router) · React 19 · TypeScript · Tailwind 4 · Leaflet/OpenStreetMap · Supabase (Postgres + PostGIS, Auth,
Storage privé, Realtime) · hébergement **Render** · bot Telegram existant.

## Règles fonctionnelles
| Statut | Sens |
|---|---|
| `signale` | reçu, **visible**, non vérifié (statut à la création) |
| `en_cours` | pris en charge par un opérateur |
| `confirme` | confirmé **par un opérateur** (jamais automatiquement : ni seuil de 3, ni FIRMS) |
| `rejete` / `cloture` | masqués de la carte publique |

Les signalements à moins de 500 m / 30 min sont regroupés dans un incident ; chaque déclaration reste consultable par
l'opérateur (auteur, coordonnées, photo, type, date). Tout changement de statut est journalisé dans `incident_status_log`.

## Installation de la base (Supabase › SQL Editor, dans cet ordre)
1. `supabase/migrations/all.sql` (schéma, RLS, bucket privé `report-photos`)
2. `supabase/migrations/003_signalement_visible.sql` (statuts, profils, vues, fonctions). *(002 est remplacée par 003.)*
3. Optionnel : `scripts/test-signalement.sql` (vérifie les règles, n'écrit rien) et `scripts/seed-demo.sql` (données
   marquées **DÉMO**).
4. Créer un opérateur : s'inscrire dans l'app, puis
   `update public.profiles set role = 'operateur' where email = 'vous@exemple.dz';`
5. Auth › Providers › Email : pour la démo, désactiver « Confirm email » (sinon l'utilisateur doit cliquer le lien reçu).
   Auth › URL Configuration : mettre l'URL Render dans *Site URL* et *Redirect URLs*.

## Lancer en local
```bash
cp .env.example .env.local   # renseigner au minimum les 3 variables Supabase
npm install
npm run dev                  # http://localhost:3000
npm run build && npm start   # vérification de production
```
Caméra et GPS exigent HTTPS sur téléphone (OK sur Render ; en local, `localhost` uniquement).

## Déploiement Render
1. Render › New › **Blueprint** › ce dépôt (`render.yaml`) — ou Web Service Node :
   build `npm install --include=dev && npm run build`, start `npm start`, Node 22.
2. Renseigner les variables (voir `.env.example`) ; `APP_URL` = l'URL `https://….onrender.com`.
3. Telegram (bot existant) : ouvrir une fois `https://<APP_URL>/api/telegram/setup?secret=<CRON_SECRET>` → enregistre le
   webhook `/api/telegram` avec le secret.
4. FIRMS + purge des photos > 30 jours : exécuter `scripts/cron-supabase.sql` (pg_cron appelle `/api/cron/tick` toutes les 15 min).

Le plan gratuit de Render met le service en veille après inactivité : ouvrir l'URL ~1 min avant la démo.

## Routes
| Route | Rôle |
|---|---|
| `/` | carte temps réel de tous les signalements actifs + liste + bouton Signaler |
| `/signaler` | position auto (repli manuel sur carte), photo, type, consentement |
| `/operateur` | dashboard : liste filtrable, carte, photos signées, statuts, blocage de comptes |
| `/compte` | identité, liaison Telegram (code), consentements |
| `/zone` | « Je suis dans la zone » : incident le plus proche, vent réel, conseil indicatif |
| `/que-faire` | consignes + appel du 14 |
| `POST /api/reports` | signalement (zod, compte bloqué, quota 5/h, upload privé, regroupement) |
| `POST /api/position` | dernière position (à l'ouverture, si consentement) |
| `POST /api/telegram` | webhook du bot (`/start CODE`, `/stop`) |
| `GET /api/telegram/setup` | enregistrement du webhook (protégé par `CRON_SECRET`) |
| `GET /api/cron/tick` | import FIRMS + purge photos (protégé par `CRON_SECRET`) |

## Sécurité
Clé service uniquement côté serveur (`lib/supabase/admin.ts`, `server-only`). Photos dans un bucket privé, visibles par
les opérateurs via des URL signées de 10 min. Insertion de signalements uniquement via l'API (policy d'insertion directe
supprimée). Pas de suivi de position permanent : une lecture à l'ouverture de l'app, avec consentement.
