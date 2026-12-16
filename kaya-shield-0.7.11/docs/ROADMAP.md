# Roadmap

- [x] Fondation Manifest V3 et démarrage `document_start`.
- [x] Shield Core, journal local, modes de base, popup et export JSON.
- [x] Filtrage `webRequest` à confiance élevée et observation DOM initiale.
- [ ] Vérification expérimentale des permissions MV3 Firefox sur les versions ciblées.
- [ ] Domain Manager persistant avec allow/block et règles personnalisées.
- [ ] Configuration indépendante et effective des modules.
- [ ] Analyse complète iframes (dimensions, visibilité, navigation observable) sans suppression aveugle.
- [ ] Interception contrôlée de popups et formulaires via API extension, en préservant l'activation utilisateur.
- [ ] Inspecteur Service Worker/Cache Storage par onglet et origine, actions destructives toujours confirmées.
- [ ] Tests lecteurs, faux positifs, accessibilité, performance et restauration après désactivation.

**Garde-fous :** domaines inconnus surveillés, non bloqués; aucune suppression automatique de Service Worker/cache; aucune inspection prétendue des iframes cross-origin.