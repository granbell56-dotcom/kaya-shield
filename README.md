# KAYA Shield 0.7.11 — Firefox MV3

Extension de protection locale pour les sites auxquels Firefox lui accorde l’accès. Paramètres, statistiques et journaux sont conservés dans `browser.storage.local`; aucune donnée n’est transmise à un serveur.

## Installation
1. Télécharger et décompresser le dépôt.
2. Ouvrir `about:debugging#/runtime/this-firefox` → **Charger un module complémentaire temporaire…** → choisir `manifest.json`.
3. Ouvrir le tableau de bord depuis l’icône KAYA Shield → **Protection & règles** → **Autoriser tous les sites**. Firefox doit afficher sa propre confirmation. Recharge ensuite les onglets déjà ouverts.
4. Commencer par **OBSERVATION**. Les règles et le mode se sauvegardent automatiquement; les changements de règles se valident par **Enregistrer les réglages**.

## Ce que fait cette version
- Dashboard plein écran avec activité récente, journal filtrable/exportable, réglages, modules et inspecteur.
- Paramètres et événements stockés localement; les pages popup/dashboard ne servent pas de stockage éphémère.
- Blocage réseau des domaines/signatures connus via `declarativeNetRequest` (règles statiques + dynamiques); `webRequest` ne sert qu’à observer et journaliser.
- Détections limitées côté page. Les affectations arbitraires de `location`, certaines redirections serveur et scripts déjà exécutés ne sont pas universellement interceptables.

## Listes de détection
36 règles réseau, couvrant 51 651 domaines publicitaires, et 13 184 sélecteurs de masquage visuel (cases vides, bannières) viennent d’AdAway et d’EasyList; voir `THIRD_PARTY.md`. Pour les mettre à jour : `python3 tools/build-lists.py`, puis recharger l’extension. L’allowlist de sites préserve les fonctionnalités de première partie et les cosmétiques; elle ne désactive jamais les blocages de domaines publicitaires/pisteurs. Les listes de blocage priment sur toute exception.

## Limites importantes
Ce n’est pas un bloqueur universel comparable à un moteur de filtrage dédié. L’API Firefox/MV3 peut refuser `webRequestBlocking`; le tableau de bord ne doit pas présenter une simple détection comme blocage effectif. Une iframe externe, les pages privilégiées et les contenus inaccessibles restent hors inspection. Aucune extension ne peut garantir la neutralisation de toute publicité ou tracking. Un hôte inconnu n’est pas bloqué automatiquement. Vérifier la console d’erreurs Firefox et les faux positifs avant usage.

## v0.7.11 — corrections
Compteur de la pastille corrigé, Service Workers/caches de nouveau refusés sur les sites en allow.


Le garde MAIN-world verrouille les API réseau et les constructeurs, masque les wrappers comme natifs, bloque les scripts/iframes dynamiques, et reçoit sa configuration uniquement par le canal MessageChannel validé. Firefox 128+ minimum. Les erreurs de messagerie sans destinataire sont traitées sans rejet non géré.

Pour lancer les tests ponctuels, cliquez sur **Lancer les tests** dans le popup KAYA (onglet HTTP(S) actif requis) ou collez `tests/console-test.js` dans la console Firefox. Aucun test ne s’exécute au chargement ou au démarrage. `tests/lab.html` est une page de laboratoire distincte : ses vérifications exigent aussi un clic explicite sur **Run lab checks**. L’intégration Python facultative est uniquement un stub d’événement JS validé : aucun binaire Pyodide n’est inclus dans l’archive. Pour les expérimentations locales, voir [docs/PYTHON.md](docs/PYTHON.md) ; placer les fichiers runtime fournis par l’utilisateur sous `vendor/pyodide/`.

Certain protections are observational / best-effort: page navigation, DevTools detection, early page-script races, and cross-origin frames cannot be comprehensively controlled. This extension does not guarantee protection from all malicious page behavior.
