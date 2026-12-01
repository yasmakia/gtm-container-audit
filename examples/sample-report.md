# Audit GTM — demo-ecommerce.fr (GTM-DEMO123)

**Score de santé : 30/100** · 9 balises · 5 déclencheurs · 4 variables

| Gravité | Problèmes |
|---|---|
| 🔴 Haute | 2 |
| 🟠 Moyenne | 5 |
| 🟡 Basse | 8 |

## Détail des problèmes

### Balises en double

🔴 **2 balises identiques (même type, mêmes paramètres, mêmes déclencheurs) : risque de double comptage.** `duplicate-tag`
- GA4 - Event - Add to cart
- GA4 - Event - Add to cart (copy)

🟠 **L'événement GA4 "purchase" est envoyé par plusieurs balises sur le même déclencheur.** `duplicate-ga4-event`
- GA4 - Event - Purchase
- ga4 event purchase backup

### Déclencheurs inutilisés

🟠 **3 déclencheur(s) ne sont rattachés à aucune balise.** `unused-trigger`
- Click - CTA Hero
- form submit test
- CE - Purchase

### Variables inutilisées

🟡 **3 variable(s) ne sont référencées nulle part.** `unused-variable`
- DLV - user_id
- Const - GA4 ID
- variable 2

### Balises inactives

🔴 **1 balise(s) sans déclencheur : elles ne se déclencheront jamais.** `tag-without-trigger`
- Ads - Conversion - Lead

🟡 **1 balise(s) en pause : à supprimer ou réactiver.** `paused-tag`
- UA - Pageview

### Nommage incohérent

🟡 **3 balises ne suivent pas la convention majoritaire : Préfixe - Description (ex. "GA4 - Event - Click CTA").** `naming-inconsistent`
- ga4 event purchase backup
- Untitled tag
- Conversion Linker

🟡 **1 balises portent un nom par défaut ou non descriptif.** `naming-default`
- Untitled tag

🟡 **1 déclencheurs ne suivent pas la convention majoritaire : Préfixe - Description (ex. "GA4 - Event - Click CTA").** `naming-inconsistent`
- form submit test

🟡 **Noms quasi identiques (casse / séparateurs) parmi les déclencheurs : source de confusion.** `naming-near-duplicate`
- CE - purchase
- CE - Purchase

🟡 **1 variables ne suivent pas la convention majoritaire : Préfixe - Description (ex. "GA4 - Event - Click CTA").** `naming-inconsistent`
- variable 2

🟡 **1 variables portent un nom par défaut ou non descriptif.** `naming-default`
- variable 2

### Configuration tracking

🟠 **2 ID de mesure GA4 différents codés en dur : vérifier que c'est voulu, sinon centraliser dans une variable constante.** `multiple-ga4-ids`
- G-ABC123XYZ9
- G-OLD999TEST

🟠 **1 balise(s) Universal Analytics : UA ne collecte plus de données depuis juillet 2023.** `legacy-ua`
- UA - Pageview

### Performance & sécurité

🟠 **1 balise(s) HTML personnalisé utilisent document.write ou eval.** `risky-custom-html`
- Untitled tag

## Répartition des balises

| Type | Nombre |
|---|---|
| Google Tag | 1 |
| GA4 Event | 4 |
| Universal Analytics | 1 |
| Custom HTML | 1 |
| Google Ads Conversion | 1 |
| Conversion Linker | 1 |
