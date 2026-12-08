// Service worker minimal : rend l'application installable (PWA).
// Pas de cache hors-ligne pour l'instant (perspective). Aucun gestionnaire `fetch` :
// le navigateur traite les requêtes normalement, ce qui évite tout effet de bord.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
