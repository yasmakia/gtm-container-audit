# 🏷️ gtm-container-audit

> Audit automatique d'un conteneur **Google Tag Manager** à partir de son export JSON : balises en double, déclencheurs et variables inutilisés, nommage incohérent, configuration obsolète. Résumé exécutif rédigé par IA en option.

![Node](https://img.shields.io/badge/node-%3E%3D18-339933?logo=node.js&logoColor=white)
![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)

## Pourquoi ce projet ?

Après quelques années, la plupart des conteneurs GTM accumulent de la dette : balises copiées-collées qui **comptent deux fois les conversions**, déclencheurs orphelins, noms du type `Untitled tag`, restes d'Universal Analytics… Résultat : des données marketing faussées et un conteneur que personne n'ose plus toucher.

`gtm-container-audit` fait en quelques millisecondes l'audit qu'un consultant tracking fait à la main en plusieurs heures, et peut tourner en **CI/CD** pour bloquer une publication à risque.

## Ce qui est détecté

| Règle | Gravité | Description |
|---|---|---|
| `duplicate-tag` | 🔴 Haute | Balises identiques (type + paramètres + déclencheurs), même si les paramètres sont dans un ordre différent |
| `duplicate-ga4-event` | 🟠 Moyenne | Même événement GA4 envoyé par plusieurs balises sur le même déclencheur |
| `tag-without-trigger` | 🔴 Haute | Balise qui ne se déclenchera jamais |
| `unused-trigger` | 🟠 Moyenne | Déclencheur rattaché à aucune balise (hors déclencheurs intégrés) |
| `unused-variable` | 🟡 Basse | Variable jamais référencée (`{{...}}`) |
| `paused-tag` | 🟡 Basse | Balise en pause à nettoyer |
| `naming-inconsistent` | 🟡 Basse | Détection de la convention majoritaire (`Préfixe - Description`, `A \| B`, `snake_case`) et des écarts |
| `naming-no-convention` | 🟠 Moyenne | Aucune convention dominante |
| `naming-default` | 🟡 Basse | Noms par défaut (`Untitled tag`, `variable 2`, `Copy of…`) |
| `naming-near-duplicate` | 🟡 Basse | Noms quasi identiques (`CE - purchase` / `CE - Purchase`) |
| `multiple-ga4-ids` | 🟠 Moyenne | Plusieurs ID de mesure GA4 codés en dur |
| `legacy-ua` | 🟠 Moyenne | Balises Universal Analytics (arrêté en 2023) |
| `risky-custom-html` | 🟠 Moyenne | HTML personnalisé avec `document.write` / `eval` |

Un **score de santé /100** synthétise le tout.

## Installation

```bash
git clone https://github.com/yasmakia/gtm-container-audit.git
cd gtm-container-audit
node bin/gtm-audit.js examples/container-export.json
```

Aucune dépendance — Node.js ≥ 18 suffit.

## Utilisation

1. Dans GTM : **Admin → Exporter le conteneur** → choisir la version → télécharger le JSON.
2. Lancer l'audit :

```bash
# Rapport console
node bin/gtm-audit.js mon-export.json

# Rapport Markdown + JSON
node bin/gtm-audit.js mon-export.json --md audit.md --json audit.json

# Avec résumé exécutif rédigé par IA (Claude API)
export ANTHROPIC_API_KEY=sk-ant-...
node bin/gtm-audit.js mon-export.json --ai --md audit.md

# En CI : échoue si un problème de gravité haute est trouvé
node bin/gtm-audit.js mon-export.json --fail-on high
```

👉 Exemple de rapport généré : [`examples/sample-report.md`](examples/sample-report.md)

### Utilisation comme bibliothèque

```js
const { audit } = require('./src/audit');
const result = audit(require('./mon-export.json'));
console.log(result.score, result.findings);
```

## Résumé IA (optionnel)

Avec `--ai`, seuls les **résultats de l'audit** (jamais l'export brut du conteneur) sont envoyés au modèle, qui rédige pour un public marketing : l'état général, les 3 risques prioritaires avec leur impact business, et un plan d'action ordonné. Modèle configurable via `AI_MODEL`.

## Architecture

```
bin/gtm-audit.js     CLI (arguments, fichiers, codes de sortie)
src/audit.js         moteur d'audit — fonctions pures, testables
src/report.js        rendu console & Markdown
src/ai-summary.js    résumé exécutif via LLM
test/                tests (node:test)
examples/            export GTM de démonstration + rapport généré
```

## Tests

```bash
npm test
```

## Roadmap

- [ ] Vérification du mode de consentement (Consent Mode v2) sur chaque balise
- [ ] Comparaison de deux versions de conteneur (diff)
- [ ] Export des résultats vers BigQuery / Google Sheets pour suivi dans le temps
- [ ] Connexion directe à l'API GTM (sans export manuel)

## Auteure

**Yasmine Makia** — Digital Product Owner & développeuse full stack, à la croisée du web, de la data et du marketing.

Licence MIT.
