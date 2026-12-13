# KAYA Shield (Firefox MV3)

Fondation indépendante, modulaire et locale d'une extension Firefox de protection pour Anime-Sama. Cette première version pose le Shield Core, le filtrage réseau précoce, le garde-page et le tableau de bord compact. Aucune donnée n'est envoyée à un serveur.

## Installation de développement

1. Ouvrir `about:debugging#/runtime/this-firefox` dans Firefox.
2. Cliquer sur **Charger un module complémentaire temporaire…** et sélectionner `manifest.json`.
3. Visiter Anime-Sama, puis ouvrir l'icône KAYA Shield.

## Modes

- **AUTO** : bloque les signatures et domaines publicitaires explicites à confiance élevée; les destinations inconnues sont laissées passer.
- **STRICT** : actuellement même politique de confiance élevée; l'extension n'applique pas de blocage par simple domaine inconnu.
- **OBSERVATION** : le filtre réseau n'annule pas les requêtes.
- **PERSONNALISÉ** : réservé à la configuration indépendante des modules (interface initiale).

## Limites et sécurité

Le filtrage utilise `webRequest.onBeforeRequest` avec `webRequestBlocking` sur Firefox. La compatibilité et l'autorisation exacte MV3 peuvent varier selon la version et le canal Firefox; vérifier l'installation et la console d'extensions. Le garde-page fonctionne en monde isolé : il détecte des éléments et neutralise certains clics mais ne remplace pas une interception réseau. Il ne peut pas intercepter universellement `location.assign/replace`, les navigations internes de tous les iframes, ni contrôler des documents cross-origin. Une iframe externe n'est jamais considérée comme inspectée en profondeur. Aucun iframe n'est supprimé sur la seule base de son origine.

Service workers et Cache Storage n'ont pas encore d'inspecteur intégré. Les pages web et l'extension ne partagent pas les caches d'origine; aucune désinscription automatique n'est effectuée. Les règles de domaines sont une fondation statique dans cette version.

## Structure

- `background/core.js` : configuration, classification, filtrage réseau, journal local, API de messages.
- `content/page-guard.js` : surveillance DOM en démarrage document, clics ciblés et iframes observables.
- `ui/` : popup et export des journaux.

## Permissions

`storage`, `webRequest`, `webRequestBlocking`, `scripting`, `tabs`, et hôtes Anime-Sama déclarés. Le filtre réseau écoute les URL, mais ne lit pas le contenu des réponses. Réduire les hôtes après confirmation du domaine canonique utilisé par votre installation.

## Développement

Pas de dépendances npm ni de serveur distant. Avant toute distribution, tester avec les différentes pages/lecteurs utilisés, inspecter les erreurs dans `about:debugging`, vérifier le manifeste pour les versions Firefox ciblées et compléter les tests automatisés. Les journaux sont plafonnés et conservés en stockage local.
