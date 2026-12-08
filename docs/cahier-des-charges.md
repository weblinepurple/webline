> ⚠️ **Document historique.** Hébergement réel : **Render** (frontend) + **Supabase** (backend), pas Vercel. Règle de statut en vigueur : tout signalement est visible immédiatement (`signale`), la confirmation est faite **uniquement par un opérateur** (voir `supabase/migrations/003_signalement_visible.sql` et le README).

# AlerteFeu DZ : cahier des charges technique (MVP 5 h)

Date : 8 décembre 2026

Ce cahier des charges fixe ce que l'équipe code en 5 heures : une PWA déployée en ligne où un citoyen signale un feu, où l'opérateur de la Protection civile le voit, et où une entreprise abonnée reçoit une alerte. Chaque exigence porte un identifiant, une priorité et un critère d'acceptation.

NOTE : en cas de différence avec le plan de développement (plan-developpement.md), le plan prévaut.

## 1. Objectif et périmètre

Objectif : démontrer en direct le cycle complet : signalement, regroupement, confirmation, alerte reçue sur un téléphone, sortie guidée pour une personne dans la zone.

Priorités : MUST = indispensable à la démo, SHOULD = à faire si le temps le permet, COULD = feuille de route.

| Dans le MVP | Hors MVP |
|---|---|
| Compte, signalement GPS + photo, regroupement, confirmation | Rapport PDF détaillé, indice de risque FWI |
| Carte publique, tableau de bord opérateur | Application mobile native, tamazight complet |
| Zone surveillée d'entreprise + alerte messagerie | Caméras IA, API assureurs, SMS |
| Mode « Je suis dans la zone » avec itinéraire suggéré | Évacuation avancée par site, recalcul continu, cartes hors ligne complètes |
| Indice IA sur la photo (SHOULD) | Floutage automatique des visages |

## 2. Rôles et droits

| Rôle | Peut | Ne peut pas |
|---|---|---|
| Visiteur | Voir la carte publique (incidents confirmés, points chauds) | Signaler, voir les photos |
| Citoyen (compte) | Signaler, recevoir des alertes de proximité, utiliser le mode « dans la zone » | Voir les photos des autres, changer un statut |
| Entreprise | Tout du citoyen + dessiner ses zones, recevoir des alertes ciblées | Voir les signalements bruts des autres |
| Opérateur | Voir tous les signalements et photos, changer les statuts, bloquer un compte | Modifier les zones des entreprises |

Les droits sont appliqués par les politiques de sécurité par ligne (RLS) de Supabase, pas seulement par l'interface.

## 3. Exigences fonctionnelles

| ID | Priorité | Exigence | Critère d'acceptation |
|---|---|---|---|
| F1 | MUST | Inscription et connexion par e-mail (lien magique ou mot de passe) | Un nouvel utilisateur se connecte en moins de 1 minute |
| F2 | MUST | Rôle stocké dans `profiles`, par défaut citoyen | Un citoyen ne voit pas le tableau de bord opérateur |
| F3 | MUST | Carte publique : points chauds FIRMS, incidents confirmés, zone de tendance du vent | La carte s'affiche en moins de 3 s avec 200 points |
| F4 | MUST | Formulaire de signalement : GPS, photo prise à l'appareil, type (fumée, flammes, gros feu), consentement | Sans consentement ou sans position, l'envoi est refusé avec un message clair |
| F5 | MUST | GPS demandé au premier usage, avec explication. Repli : placer le point à la main sur la carte | Si le GPS est refusé, le signalement part avec `position_approx = true` |
| F6 | MUST | Photo prise directement avec la caméra (voir 6.2), métadonnées retirées avant stockage | La photo stockée ne contient aucune donnée EXIF |
| F7 | MUST | Regroupement : signalements à moins de 500 m et 30 min = un même incident | Deux signalements à 300 m et 10 min d'écart créent un seul incident |
| F8 | MUST | Confirmation : 3 signalements ou un point chaud FIRMS à moins de 2 km | L'incident passe en « confirmé » dans la minute suivant la condition |
| F9 | MUST | Un seul signalement non confirmé ne déclenche aucune alerte large | Aucun message envoyé avant confirmation |
| F10 | MUST | Tableau de bord opérateur : liste en temps réel, fiche (photos, carte, vent, nombre de signalements), statuts | Un nouvel incident apparaît sans recharger la page |
| F11 | MUST | Statuts : non confirmé, confirmé, unité en route, en cours, maîtrisé, clôturé, rejeté | Chaque changement est horodaté et attribué à l'opérateur |
| F12 | MUST | Zone surveillée : l'entreprise dessine un polygone avec une zone tampon de 10 km | Un feu confirmé à 6 km déclenche une alerte, à 15 km non |
| F13 | MUST | Alerte par messagerie aux citoyens à moins de 5 km et aux zones touchées | Le message arrive sur un téléphone en moins de 30 s |
| F14 | MUST | Mode « Je suis dans la zone » : s'ouvre si l'utilisateur est à moins de 3 km d'un incident confirmé | Écran avec feu, tendance du vent, flèche, itinéraire, bouton 14, bouton Signaler |
| F15 | MUST | Fiche « que faire » et numéro 14 toujours accessibles | Le bouton d'appel ouvre le composeur du téléphone |
| F16 | MUST | Mode démo : bouton protégé qui injecte un incident de test à Tikjda | L'incident de démo apparaît partout et déclenche l'alerte |
| F17 | MUST | Page « Confidentialité » et case de consentement | Page accessible depuis le formulaire |
| F18 | SHOULD | Dans la zone, signalement sans photo accepté, marqué confiance = faible | Le signalement apparaît avec un badge « confiance faible » |
| F19 | SHOULD | Indice IA de la photo affiché à l'opérateur (fumée probable en %), sans décision automatique | Aucun signalement n'est bloqué ou confirmé par l'IA seule |
| F20 | SHOULD | Limite de signalements par heure et par compte, blocage par l'opérateur | Au-delà de 5 par heure, l'envoi est refusé |
| F21 | COULD | Rapport horodaté des détections autour d'une zone, en page imprimable | Hors planning du jour |

## 4. Exigences non fonctionnelles

| ID | Exigence | Cible |
|---|---|---|
| N1 | Déploiement en ligne en HTTPS | Lien public Vercel, obligatoire pour la géolocalisation et la caméra |
| N2 | Usage sur téléphone d'abord | Écrans lisibles à 360 px de large, PWA installable |
| N3 | Réseau faible | Formulaire de signalement léger (moins de 500 Ko avec photo compressée) |
| N4 | Langues | Français pour le MVP, textes isolés dans un fichier pour ajouter l'arabe |
| N5 | Sécurité | Aucun secret dans le dépôt, clés côté serveur uniquement |
| N6 | Données personnelles | Collecte minimale, consentement, suppression automatique (loi 18-07) |
| N7 | Honnêteté de l'information | La tendance du vent et l'itinéraire sont présentés comme indicatifs |
| N8 | Traçabilité | Commits réguliers, README complet |

## 5. Architecture

| Couche | Technologie | Rôle |
|---|---|---|
| Front | Next.js ou React, PWA | Pages, formulaire, tableau de bord |
| Carte | MapLibre GL ou Leaflet | Points, polygones, zone de tendance |
| Base | Supabase : Postgres + PostGIS | Données géographiques |
| Auth | Supabase Auth | Comptes et rôles |
| Fichiers | Supabase Storage (bucket privé) | Photos |
| Temps réel | Supabase Realtime | Mise à jour du tableau de bord |
| Tâches planifiées | pg_cron + pg_net (Supabase) appelant une route protégée du site | Import FIRMS, alertes |
| Données externes | NASA FIRMS, Open-Meteo, OpenRouteService | Points chauds, vent, itinéraire |
| Messagerie | Bot Telegram (WhatsApp à valider, voir 12) | Alertes |
| Hébergement | Vercel + Supabase | Lien en ligne |

Flux principal : le client envoie un signalement, une fonction serveur l'enregistre et le rattache à un incident, la confirmation est évaluée, la fonction d'alerte cherche les destinataires par requête spatiale et envoie les messages, le tableau de bord se met à jour en temps réel.

## 6. Détails techniques importants

### 6.1 Modèle de données (PostGIS)

```sql
create table profiles (
  id uuid primary key references auth.users,
  role text not null default 'citoyen', -- citoyen | entreprise | operateur
  messagerie_id text,                   -- identifiant du bot
  bloque boolean default false,
  score_confiance int default 0
);

create table incidents (
  id uuid primary key default gen_random_uuid(),
  centre geometry(Point,4326) not null,
  statut text not null default 'non_confirme',
  nb_signalements int default 1,
  firms_proche boolean default false,
  vent_dir_from numeric,  -- degrés, d'où vient le vent
  vent_kmh numeric,
  cree_le timestamptz default now(),
  derniere_activite timestamptz default now()
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  incident_id uuid references incidents(id),
  position geometry(Point,4326) not null,
  position_approx boolean default false,
  type text not null,
  photo_path text,  -- nul si signalement dans la zone sans photo
  confiance text default 'normale',
  score_ia numeric, -- optionnel
  cree_le timestamptz default now()
);

create table hotspots (
  id bigserial primary key,
  position geometry(Point,4326) not null,
  source text, detecte_le timestamptz,
  unique (position, detecte_le)
);

create table watch_zones (
  id uuid primary key default gen_random_uuid(),
  proprietaire uuid references profiles(id),
  nom text, polygone geometry(Polygon,4326), tampon_km int default 10
);

create table alerts (
  id bigserial primary key,
  destinataire uuid, incident_id uuid, envoye_le timestamptz default now(),
  unique (destinataire, incident_id) -- une seule alerte par incident
);
```

Index : `create index on incidents using gist(centre); create index on hotspots using gist(position);` pour que les requêtes spatiales restent rapides.

### 6.2 Photo et métadonnées

- L'attribut `capture` d'un champ fichier n'est qu'une suggestion : certains navigateurs proposent quand même la galerie. Pour imposer l'appareil, utiliser `getUserMedia` et capturer l'image dans un canvas.
- Redessiner l'image dans un canvas et l'exporter en JPEG (qualité 0,7, largeur max 1280 px) supprime les métadonnées EXIF et allège le fichier.
- Envoyer vers un bucket privé. L'opérateur y accède par lien signé de courte durée.

### 6.3 Règles métier en SQL

```sql
-- Regroupement : incident ouvert à moins de 500 m et 30 min
select id from incidents
where statut in ('non_confirme','confirme')
  and derniere_activite > now() - interval '30 minutes'
  and ST_DWithin(centre::geography, :point::geography, 500)
order by ST_Distance(centre::geography, :point::geography)
limit 1;

-- Point chaud FIRMS à moins de 2 km dans les dernières 24 h
select exists (select 1 from hotspots h
  where ST_DWithin(h.position::geography, :centre::geography, 2000)
  and h.detecte_le > now() - interval '24 hours');

-- Zones d'entreprise touchées (tampon en km)
select z.id, z.proprietaire from watch_zones z
where ST_DWithin(z.polygone::geography, :centre::geography, z.tampon_km * 1000);
```

Le cast en `geography` fait compter les distances en mètres. Sans lui, `ST_DWithin` sur des coordonnées en degrés donne des distances fausses.

### 6.4 Vent et zone de tendance

- Open-Meteo renvoie la direction d'où vient le vent. La direction du danger est `(direction + 180) % 360`.
- Longueur de l'ellipse : `clamp(vitesse_kmh × 0,2 ; 1 ; 8)` km, largeur égale à un tiers de la longueur. Ces coefficients sont des paramètres de départ à régler, pas une modélisation du feu.
- L'écran affiche : « Tendance indicative, pas une prévision. »

### 6.5 Mode « Je suis dans la zone »

1. Le front lit la position seulement si un incident confirmé existe à moins de 3 km de la dernière position connue ou si l'utilisateur ouvre le mode.
2. Il appelle une fonction serveur avec la position, la zone de danger et un point de rassemblement.
3. La fonction interroge OpenRouteService (profil à pied ou voiture, option d'exclusion de zone `avoid_polygons`, à vérifier dans la documentation) et renvoie l'itinéraire.
4. Repli sans réseau : flèche vers le point de rassemblement le plus proche, boussole, numéro 14.
5. Pour la démo, l'itinéraire de Tikjda est précalculé et stocké. L'appel en direct est un bonus : le quota gratuit est limité.

### 6.6 Import FIRMS et alertes planifiées

- Toutes les 30 minutes : appel à l'API NASA FIRMS pour le cadre englobant l'Algérie, avec la clé MAP_KEY gratuite. URL vérifiée : `/api/area/csv/[MAP_KEY]/VIIRS_SNPP_NRT/ouest,sud,est,nord/jours`, avec 1 à 5 jours par requête.
- La planification passe par pg_cron et non par le cron de Vercel : sur le plan gratuit de Vercel, un cron ne tourne qu'une fois par jour.
- Insertion avec `on conflict do nothing` pour éviter les doublons.
- Réévaluation des incidents non confirmés, puis envoi des alertes manquantes.
- Chaque message est envoyé une seule fois par incident et par destinataire (contrainte unique sur `alerts`).

### 6.7 Alertes par messagerie

- L'utilisateur relie son compte au bot en envoyant `/start <code>` où le code est affiché dans l'app.
- Le serveur stocke l'identifiant de conversation dans `profiles.messagerie_id` après consentement.
- Message type : « Feu confirmé à 3 km à l'ouest. Le vent pousse vers X. Éloignez-vous, appelez le 14. »
- Telegram est recommandé pour le MVP. L'envoi automatique par WhatsApp passe, à ma connaissance, par l'API WhatsApp Business, qui demande une validation : décision à prendre en équipe.

### 6.8 Indice IA sur la photo (SHOULD)

- Modèle de détection de fumée pré-entraîné, vérifié avant usage : licence, poids disponibles, format (ONNX ou TensorFlow.js).
- Exécution côté serveur ou dans le navigateur. Résultat stocké dans `reports.score_ia`.
- Affiché comme indice à l'opérateur. Il ne bloque et ne confirme jamais un signalement.
- À ne lancer que si les exigences MUST sont terminées.

## 7. Écrans et routes

| Route | Écran | Rôle |
|---|---|---|
| `/` | Carte publique, bouton « Signaler un feu » | Tous |
| `/connexion` | Inscription et connexion | Visiteur |
| `/signaler` | Formulaire : position, caméra, type, consentement | Citoyen |
| `/zone` | Mode « Je suis dans la zone » | Citoyen |
| `/que-faire` | Consignes et numéro 14 | Tous |
| `/pro` | Dessin des zones surveillées, liaison au bot | Entreprise |
| `/operateur` | Liste temps réel des incidents | Opérateur |
| `/operateur/incidents/[id]` | Fiche : photos, carte, vent, statuts | Opérateur |
| `/confidentialite` | Politique de confidentialité | Tous |

## 8. Sécurité et conformité

- Politiques RLS : un citoyen écrit ses propres signalements, lit seulement les incidents confirmés sans photo, ne lit pas `reports` des autres. L'opérateur lit tout.
- Bucket de photos privé, liens signés, suppression automatique après 30 jours (tâche planifiée).
- Clés `SUPABASE_SERVICE_ROLE_KEY`, `TELEGRAM_TOKEN`, `ORS_KEY`, `FIRMS_MAP_KEY` dans les variables d'environnement Vercel et Supabase, jamais dans GitHub. Un fichier `.env.example` sans valeurs est versionné.
- Position lue seulement pendant un signalement ou dans le mode « dans la zone », sans suivi permanent.
- La loi 18-07 prévoit une déclaration ou une autorisation auprès de l'ANPDP : à mentionner dans le README comme étape avant tout lancement commercial. Je ne suis pas juriste, à faire valider.
- Limites : 5 signalements par heure et par compte, validation côté serveur de toutes les entrées.

## 9. Déploiement

1. Créer le dépôt GitHub et le projet Next.js.
2. Créer le projet Supabase, activer l'extension PostGIS, exécuter le SQL de la section 6.1.
3. Relier le dépôt à Vercel : chaque commit sur main redéploie.
4. Renseigner les variables d'environnement.
5. Déclarer le webhook du bot et la tâche planifiée FIRMS.
6. Tester sur un vrai téléphone en HTTPS : GPS, caméra, alerte reçue.

## 10. Structure du dépôt

```
/app          pages et routes (Next.js)
/components   carte, formulaire, fiche incident
/lib          client Supabase, calcul du vent, appels ORS
/supabase     migrations SQL, politiques RLS, fonctions
/scripts      injection du mode démo, données de test
/docs         captures, schéma, README détaillé
.env.example
README.md     projet, objectif, technologies, lancement, limites
```

Commits : un commit toutes les 30 à 45 minutes, message court et clair (par exemple `feat: formulaire de signalement`).

## 11. Tests et recette de la démo

| Test | Étapes | Résultat attendu |
|---|---|---|
| T1 Signalement | Se connecter, signaler avec la caméra | Incident « non confirmé » créé, photo sans EXIF |
| T2 Regroupement | 3 signalements proches en moins de 30 min | Un seul incident, 3 signalements, statut confirmé |
| T3 FIRMS | Insérer un point chaud à moins de 2 km | Incident confirmé |
| T4 Faux signalement | Un seul signalement isolé | Aucune alerte envoyée |
| T5 Alerte entreprise | Zone à 6 km d'un incident confirmé | Message reçu, un seul par incident |
| T6 Dans la zone | Position simulée à 1,5 km d'un incident | Mode « dans la zone » avec flèche et itinéraire |
| T7 Droits | Un citoyen ouvre /operateur | Accès refusé |
| T8 Démo | Bouton mode démo | Cycle complet en moins de 2 minutes |

Avant 16h : un test complet sur téléphone, un second compte pour l'alerte, des données de démo prêtes, le lien et le dépôt vérifiés, l'e-mail envoyé avant l'heure limite.

## 12. Décisions à prendre et risques

| Sujet | Décision ou risque | Plan de repli |
|---|---|---|
| Messagerie | Telegram ou WhatsApp | Telegram par défaut, simple et gratuit |
| Signalement sans photo dans la zone | Accepté en confiance faible, contraire à « photo obligatoire » ailleurs | À valider en équipe |
| Quota OpenRouteService | Limité en gratuit | Itinéraire précalculé pour la démo |
| Pistes absentes d'OpenStreetMap | L'itinéraire peut être incomplet | Annoncer que c'est une suggestion |
| FIRMS lent ou indisponible | Pas de confirmation satellite | Jeu de points chauds de démo |
| Retard de planning | 5 h très serrées | Couper dans l'ordre : IA photo, recalcul d'itinéraire en direct, rapport PDF |

## 13. Répartition conseillée (3 à 4 personnes)

| Personne | Responsabilités |
|---|---|
| 1. Front et carte | Carte, formulaire, caméra, écran « dans la zone » |
| 2. Base et API | Supabase, RLS, regroupement, confirmation |
| 3. Intégrations | FIRMS, Open-Meteo, bot, OpenRouteService, tâches planifiées |
| 4. Démo et rendu | Mode démo, données de test, README, pitch, email |
