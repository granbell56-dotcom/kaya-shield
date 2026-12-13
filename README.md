# KAYA Shield (Firefox MV3)

Extension locale modulaire pour surveiller et filtrer les sites que l’utilisateur autorise. Aucun serveur distant et aucun transfert de données. Manifest V3 ciblant Firefox (Gecko) 128+.

## Installation
1. Télécharger/cloner le dépôt.
2. Ouvrir `about:debugging#/runtime/this-firefox` dans Firefox.
3. **Charger un module complémentaire temporaire…** → choisir `manifest.json`.
4. Dans le menu des extensions, autoriser KAYA Shield à accéder aux sites lorsque Firefox le demande. L’accès global est optionnel et n’est jamais accordé silencieusement.
5. Ouvrir la popup KAYA Shield pour consulter l’état et les réglages. L’accès à tous les sites peut être accordé ou retiré depuis les options si le contrôle correspondant est présent; sinon, gérer l’autorisation depuis le menu de Firefox.

## Fonctions présentes
- Network Guardian via `webRequest.onBeforeRequest` : classification par domaine/signature, requête annulée avant téléchargement lorsque Firefox autorise `webRequestBlocking`.
- Modes AUTO, STRICT, OBSERVATION et CUSTOM; domaines autorisés prioritaires, blocage des domaines explicites, listes personnalisées, interrupteurs de modules.
- Page Guardian à `document_start`: liens/formulaires, détection de scripts et iframes, dimensions/visibilité, aperçu des scripts et MutationObserver.
- Journal local plafonné, événements, statistiques et export JSON.
- Inspecteur de page pour Service Workers, états, portée, scripts et ressources Cache Storage accessibles sur la page de même origine.
- Désinscription de SW seulement après confirmation. Suppression du cache HTTP distincte, aussi confirmée.
- Tableau de bord options, gestion de règles et paramètres.

## Accès et limites
Le manifeste déclare un script pour les URL web, mais le script ne s’exécute que sur les sites pour lesquels Firefox a accordé l’accès. L’accès global `<all_urls>` est optionnel : l’utilisateur doit l’autoriser dans Firefox. Les pages privilégiées de Firefox, les pages internes, certains onglets déjà ouverts avant l’autorisation et les pages protégées ne sont pas accessibles. Une autorisation de tous les sites est large; ne l’accordez que si vous faites confiance à l’extension. Elle peut être retirée via le menu des extensions.

« Complet » ne signifie pas contrôle absolu. Firefox/MV3 a des différences d’API et de permissions selon version/canal; si `webRequestBlocking` est refusé, les requêtes ne seront pas prébloquées. Le garde-page n’intercepte pas les affectations `location` universellement. Les contenus internes cross-origin ne sont pas inspectables; les iframes externes sont surveillées indirectement et jamais supprimées du seul fait de leur origine. Cache Storage et Service Workers sont consultés via l’origine/page active; aucune inspection du cache HTTP arbitraire ni désinscription automatique. Les règles heuristiques peuvent avoir des faux positifs. Sur certains sites, l’accès aux hôtes peut nécessiter une autorisation supplémentaire dans Firefox.

## Permissions
`storage`, `webRequest`, `webRequestBlocking`, `tabs`, `alarms`, `browsingData` et accès aux URL web accordé par l’utilisateur (`<all_urls>` optionnel). `browsingData` sert uniquement à la fonction de suppression du cache HTTP après confirmation. Pas de collecte distante.

## Validation requise
Cette livraison n’est pas certifiée: tester sur Firefox stable ciblé avec `about:debugging`, vérifier la console du background et la validité MV3. L’accès global rend l’extension active sur les sites autorisés; commencez en OBSERVATION et vérifiez les sites/lecteurs avant d’activer le blocage quotidien. Le dépôt n’inclut pas encore une suite d’intégration automatisée.
