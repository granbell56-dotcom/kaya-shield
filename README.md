# KAYA Shield (Firefox MV3)

Extension locale modulaire pour surveiller et filtrer Anime-Sama. Aucun serveur distant et aucun transfert de données. Manifest v3 ciblant Firefox (Gecko) 128+.

## Installation
1. Télécharger/cloner le dépôt.
2. Ouvrir `about:debugging#/runtime/this-firefox` dans Firefox.
3. **Charger un module complémentaire temporaire…** → choisir `manifest.json`.
4. Ouvrir Anime-Sama puis l’icône KAYA Shield. Le tableau de bord complet est accessible depuis la popup.

## Fonctions présentes
- Network Guardian via `webRequest.onBeforeRequest` : classification par domaine/signature, requête annulée avant téléchargement lorsque Firefox autorise `webRequestBlocking`.
- Modes AUTO, STRICT, OBSERVATION et CUSTOM; domaines autorisés prioritaires, blocage des domaines explicites, listes personnalisées, interrupteurs de modules.
- Page Guardian à `document_start`: liens/formulaires, détection de scripts et iframes, dimensions/visibilité, aperçu des scripts et MutationObserver.
- Journal local plafonné, événements, statistiques et export JSON.
- Inspecteur de page pour Service Workers, états, portée, scripts et ressources Cache Storage accessibles sur la page de même origine.
- Désinscription de SW seulement après confirmation. Suppression du cache HTTP distincte, aussi confirmée.
- Tableau de bord options, gestion de règles et paramètres.

## Limites importantes
« Complet » ne signifie pas contrôle absolu. Firefox/MV3 a des différences d’API et de permissions selon version/canal; si `webRequestBlocking` est refusé, les requêtes ne seront pas prébloquées. Le garde-page n’intercepte pas les affectations `location` universellement. Les pages privilégiées, autres onglets et contenus internes cross-origin sont hors de portée. La surveillance des iframes est indirecte quand elles sont cross-origin; elles ne sont jamais supprimées du seul fait de leur origine. Cache Storage et Service Workers sont consultés via l’origine/page active; aucune inspection du cache HTTP arbitraire ni désinscription automatique. Les règles heuristiques peuvent avoir des faux positifs.

## Permissions
`storage`, `webRequest`, `webRequestBlocking`, `tabs`, `alarms`, `browsingData` et accès aux URL Anime-Sama déclarées. `browsingData` sert uniquement à la fonction de suppression du cache HTTP après confirmation. Pas de collecte distante.

## Validation requise
Cette livraison est une base fonctionnelle étendue, pas une version certifiée: tester sur Firefox stable ciblé avec `about:debugging`, vérifier la console du background, la validité MV3, et tester chaque lecteur/iframe avant usage quotidien. Le dépôt n’inclut pas encore une suite d’intégration automatisée ni des permissions universelles pour des iframes externes.
