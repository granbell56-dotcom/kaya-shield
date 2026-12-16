## 0.7.11 — 15 décembre 2026
- Corrige la pastille en bas à droite qui restait à 0 : elle se charge dès l'ouverture de la page (message `TAB_COUNT`) et se met à jour à chaque blocage, même panneau fermé (`blockedCount` envoyé par le background). Elle affiche les blocages de la page courante.
- Sites en allow : les Service Workers (`serviceWorker.register`) et `caches.open` sont de nouveau refusés (module « cache »), y compris avant l'arrivée de la configuration ; en mode OBSERVATION, journalise sans bloquer.
- Les évènements MAIN uniquement observés (ex. `worker-register`) ne sont plus comptés comme « bloqués ».
- Migration de la liste de blocage (`blockListVersion` 4) : les domaines ajoutés après la v3 (feafree.org, cdn.staticmoly.me, yandex.com, mc.yandex.ru) sont désormais fusionnés.

## 0.7.10 — 15 décembre 2026
- Rétablit la garde `ServiceWorkerContainer.register` non remplaçable et d’apparence native dans toutes les frames, y compris les sites allowlistés.
- Refuse les scripts/scopes de Service Worker cross-origin, les URL `blob:`/`data:` et les scripts correspondant à la blocklist; en mode OBSERVATION, journalise sans bloquer.
- Signale les enregistrements existants sans les désinscrire automatiquement.
- Ajoute un bouton popup **Lancer les tests** (injection à la demande), ainsi que les tests de refus cross-origin/blob et d’intégrité du garde.
- Aucun test ou laboratoire n’est exécuté automatiquement.

## 0.7.9 — 15 décembre 2026
- Corrige la priorité allow/block: une allowlist de site ne contourne plus les listes de blocage en MAIN, dans l’observateur ou dans DNR.
- Le garde MAIN conserve des valeurs par défaut bloquantes avant réception de la configuration et expose un état console honnête (mode, activation, allowlist du site, modules).
- Les vérifications console sont isolées et le résumé s’affiche même en cas d’échec.

# Journal des modifications

## 0.7.8 — 15 décembre 2026

- Verrouillage non configurable de `window.open`, `fetch`, `XMLHttpRequest.open/send`, `sendBeacon`, `WebSocket` et `Worker` contre les affectations et `Object.defineProperty` ; journalisation des tentatives d’altération.
- Blocage des requêtes XHR sur `open` (exception « Blocked by KAYA Shield ») plutôt que redirection vers `about:blank`.
- Conservation du blocage `fetch` pour `doubleclick.net` et `korbo.fr`, avec autorisation des appels légitimes same-origin.
- Ajout du masquage natif Firefox (`name`, `length`, `Function.prototype.toString`) aux wrappers du monde MAIN.
- Blocage des URL de scripts/iframes ajoutées dynamiquement via setters, `setAttribute`, méthodes d’insertion DOM et MutationObserver de secours.
- Respect du mode OBSERVATION et des modules actifs pour les protections du monde MAIN ; configuration transmise uniquement par le canal privé validé.
- Ajout d’un repli pour le chargement de configuration de page et rattrapage des messages d’événements sans destinataire.
- Mise à jour des versions affichées/documentées et maintien de Firefox 128+ requis pour `world: "MAIN"`.
- Ajout de `tests/console-test.js` pour vérification manuelle en console Firefox.
