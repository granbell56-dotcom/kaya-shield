# KAYA Shield — Firefox MV3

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
Environ 50 000 domaines publicitaires (bloqués au niveau réseau) et 13 000 sélecteurs de masquage visuel (cases vides, bannières) viennent d’AdAway et d’EasyList; voir `THIRD_PARTY.md`. Pour les mettre à jour : `python3 tools/build-lists.py`, puis recharger l’extension. Un domaine bloqué à tort se débloque avec `allow domaine.com` dans **Protection & règles** : `allow` laisse charger ce domaine, mais les pubs que ses pages appellent depuis d’autres domaines restent filtrées.

## Limites importantes
Ce n’est pas un bloqueur universel comparable à un moteur de filtrage dédié. L’API Firefox/MV3 peut refuser `webRequestBlocking`; le tableau de bord ne doit pas présenter une simple détection comme blocage effectif. Une iframe externe, les pages privilégiées et les contenus inaccessibles restent hors inspection. Aucune extension ne peut garantir la neutralisation de toute publicité ou tracking. Un hôte inconnu n’est pas bloqué automatiquement. Vérifier la console d’erreurs Firefox et les faux positifs avant usage.

Dev by Granbell56
