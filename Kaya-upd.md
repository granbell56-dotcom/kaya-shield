# Kaya Collect & No-Debugger

**Modules complémentaires de Kaya Shield dédiés à l'exploration du catalogue Anime-Sama, à l'analyse des ressources et à la préservation des capacités de diagnostic.**

---

# 1. Kaya Collect — Système de collecte Anime-Sama

## 1.1. Objectif

Créer un module intégré à Kaya, nommé `Kaya-Collect.js`, permettant d'explorer le catalogue public d'Anime-Sama afin de récupérer automatiquement les liens des lecteurs Ansembed et les informations associées.

L'objectif est de faciliter l'analyse du catalogue sans devoir ouvrir manuellement chaque fiche d'anime et chaque épisode.

La collecte doit être déclenchée manuellement par l'utilisateur, depuis un bouton intitulé **Kaya Collect**.

## 1.2. Fonctionnement général

Lorsque l'utilisateur active Kaya Collect :

1. Identifier la page Anime-Sama actuellement ouverte.
2. Analyser les éléments accessibles de la page.
3. Examiner les liens présents dans le HTML.
4. Inspecter les balises `script`, `iframe`, `a`, `img` et les autres éléments susceptibles de contenir des URL.
5. Observer les ressources et les requêtes réseau accessibles à l'extension.
6. Identifier les nouvelles pages du catalogue à explorer.
7. Poursuivre progressivement la collecte jusqu'à atteindre les limites définies.

## 1.3. Détection des lecteurs Ansembed

Une règle de collecte prioritaire doit rechercher les URL commençant par :

```text
https://ansembed.net/embed-
```

Chaque URL correspondante doit être enregistrée dans la base de collecte.

**Informations à récupérer :**

| Donnée | Description |
|---|---|
| `embed_url` | URL complète du lecteur |
| `anime_name` | Nom de l'anime |
| `page_name` | Nom de la page web |
| `season` | Saison, si disponible |
| `episode` | Numéro ou nom de l'épisode |
| `anime_url` | URL de la fiche de l'anime |
| `discovered_at` | Date et heure de découverte |
| `discovery_source` | Origine de la découverte du lien |

## 1.4. Collecte des images

Kaya Collect doit également récupérer les informations relatives aux images du catalogue.

**Données à enregistrer :**

- URL de l'image.
- Nom du fichier image.
- Texte alternatif (`alt`).
- Nom de l'anime associé.
- Page sur laquelle l'image a été découverte.

Les images doivent être référencées par leur URL et leurs métadonnées. Il n'est pas nécessaire de télécharger les fichiers.

Aucun téléchargement de vidéo ne doit être effectué.

## 1.5. Exploration du catalogue

Kaya Collect doit fonctionner comme un explorateur récursif de liens, sur le principe d'un crawler contrôlé.

**Fonctionnalités attendues :**

- Découvrir les pages accessibles depuis l'index.
- Identifier les fiches des animes.
- Repérer les liens vers les saisons et les épisodes.
- Explorer progressivement les pages découvertes.
- Éviter de visiter plusieurs fois la même URL.
- Détecter et éliminer les doublons.
- Respecter les limites de requêtes et les délais entre les visites.
- Ne pas contourner les authentifications, restrictions d'accès ou protections techniques.

La collecte doit pouvoir être interrompue puis reprise sans perdre les résultats déjà obtenus.

## 1.6. Analyse du réseau (Network)

Kaya doit exploiter les informations réseau accessibles à l'extension Firefox.

**Informations à examiner :**

| Élément | Utilité |
|---|---|
| URL demandée | Identifier les ressources contactées |
| Domaine | Identifier les services externes |
| Type de ressource | Distinguer HTML, JavaScript, image, média, etc. |
| Méthode HTTP | Identifier GET, POST, etc. |
| Code de réponse | Comprendre le résultat de la requête |
| Redirections | Identifier les changements de destination |
| Initiateur | Identifier l'origine de la requête, si disponible |

Ces informations doivent permettre de découvrir des liens qui ne sont pas directement présents dans le HTML initial.

**Protection des données :**

Les cookies, mots de passe, jetons de session et autres informations sensibles ne doivent jamais être enregistrés dans les résultats.

## 1.7. Exportation JSON

Tous les résultats doivent être conservés localement dans un fichier JSON.

Les données doivent être organisées par page web, puis par anime et par épisode.

**Exemple de structure :**

```json
{
  "project": "Kaya Collect",
  "source": "Anime-Sama",
  "collection": {
    "pages": [],
    "animes": [
      {
        "name": "Nom de l'anime",
        "page_url": "URL de la fiche",
        "image": {
          "name": "image.jpg",
          "url": "URL de l'image"
        },
        "episodes": [
          {
            "page_name": "Nom de la page",
            "episode": "Episode 1",
            "embed_url": "https://ansembed.net/embed-example.html",
            "source": "iframe"
          }
        ]
      }
    ]
  }
}
```

Le format doit rester extensible afin de permettre l'intégration d'autres lecteurs et hébergeurs ultérieurement.

## 1.8. Interface utilisateur

Ajouter un bouton **Kaya Collect** à l'interface de Kaya Shield.

L'interface doit afficher les informations suivantes :

| Indicateur | Description |
|---|---|
| État | État actuel de la collecte |
| Pages explorées | Nombre de pages visitées |
| Animes découverts | Nombre de fiches identifiées |
| Lecteurs trouvés | Nombre de liens Ansembed détectés |
| Images référencées | Nombre d'images identifiées |
| Doublons ignorés | Nombre d'éléments déjà enregistrés |
| Requêtes analysées | Nombre de requêtes réseau examinées |
| Dernière page | Dernière page explorée |

**Commandes disponibles :**

- **Démarrer** : lancer la collecte.
- **Pause / Reprendre** : suspendre ou reprendre l'exploration.
- **Arrêter et exporter** : terminer la collecte et générer le fichier JSON.

---

# 2. Kaya No-Debugger — Surveillance et compatibilité JavaScript

## 2.1. Objectif

Créer un second module indépendant nommé `no-debugger.js`.

Son rôle est de surveiller les scripts chargés par Anime-Sama et de détecter les mécanismes susceptibles de perturber les outils de développement, la console ou les capacités d'observation de Kaya.

**Éléments à surveiller :**

- Tentatives de désactivation de `console.log`, `console.warn` et `console.error`.
- Modifications suspectes des fonctions natives.
- Tentatives de détection des outils de développement.
- Mécanismes de blocage de la console.
- Boucles destinées à ralentir ou bloquer le navigateur.
- Modifications de `fetch`, `XMLHttpRequest`, `WebSocket`, `Worker` et `sendBeacon`.
- Tentatives de rendre les fonctions de diagnostic inaccessibles.

## 2.2. Surveillance des modifications JavaScript

Le module doit détecter les modifications suspectes apportées aux fonctions natives du navigateur.

**Exemple de mécanisme à surveiller :**

```javascript
Object.defineProperty(
    Object,
    "defineProperty",
    {
        value: wrappedDefine,
        writable: false,
        configurable: false
    }
);
```

Ce type de modification peut empêcher d'autres scripts de remplacer certaines fonctions.

Lorsqu'une modification suspecte est détectée, Kaya doit pouvoir identifier :

- La fonction concernée.
- Le script à l'origine de la modification, si identifiable.
- Le moment de l'événement.
- La nature de la modification.
- Les conséquences possibles pour les autres modules de Kaya.

## 2.3. Neutralisation et compatibilité

Les mécanismes qui empêchent le fonctionnement normal des outils de diagnostic de Kaya doivent être traités par une couche de compatibilité.

Cette couche doit préserver les capacités d'observation de Kaya lorsque cela est techniquement possible.

**Principes de fonctionnement :**

1. Identifier précisément le mécanisme perturbateur.
2. Déterminer son impact sur Kaya.
3. Évaluer les possibilités de compatibilité.
4. Appliquer une neutralisation uniquement si elle est nécessaire et sûre.
5. Conserver une trace de l'action effectuée.

Toute neutralisation doit être :

- Ciblée.
- Documentée.
- Réversible.
- Limitée aux mécanismes qui perturbent les capacités de diagnostic.

Les protections de sécurité du site et les mécanismes empêchant réellement un accès non autorisé ne doivent pas être désactivés.

Il faut distinguer les mécanismes de nuisance visant les outils de développement des véritables protections de sécurité.

## 2.4. Rapport et journalisation

Les événements détectés doivent être enregistrés dans un journal local.

| Donnée | Description |
|---|---|
| `detection_type` | Type de détection |
| `script` | Script concerné |
| `function` | Fonction concernée |
| `timestamp` | Heure de détection |
| `severity` | Niveau de gravité |
| `action` | Action effectuée |
| `result` | Résultat de l'action |

Aucune donnée personnelle ou information de session ne doit être collectée.

---

# 3. Architecture générale

## 3.1. Séparation des modules

Les deux modules doivent rester indépendants et communiquer avec le noyau de Kaya Shield par l'intermédiaire d'une interface clairement définie.

| Module | Responsabilité |
|---|---|
| `Kaya-Collect.js` | Exploration du catalogue et collecte des liens |
| `no-debugger.js` | Surveillance JavaScript et préservation des capacités de diagnostic |

Cette séparation doit permettre de développer, tester et maintenir chaque module indépendamment.

## 3.2. Compatibilité avec Kaya Shield

Les deux modules doivent :

- Respecter l'architecture existante de Kaya.
- Ne pas perturber les autres fonctionnalités.
- Limiter leur consommation de ressources.
- Éviter les traitements inutiles.
- Gérer correctement les erreurs.
- Communiquer avec le noyau sans créer de dépendances circulaires.

## 3.3. Principes fondamentaux

Le développement de ces deux modules doit respecter les principes suivants :

- **Observation :** identifier les ressources, les requêtes et les comportements.
- **Analyse :** comprendre les relations entre les pages, les lecteurs et les scripts.
- **Documentation :** conserver des résultats structurés et exploitables.
- **Compatibilité :** préserver le fonctionnement normal de Kaya Shield.
- **Confidentialité :** ne conserver aucune donnée personnelle ou information de session.
- **Contrôle :** laisser à l'utilisateur la maîtrise du démarrage, de la pause et de l'arrêt des opérations.

---

**Objectif final :** faire de Kaya un outil capable d'explorer méthodiquement le catalogue public, d'identifier les lecteurs et leurs relations techniques, tout en préservant ses propres capacités d'observation et de diagnostic, sans collecte de données personnelles.