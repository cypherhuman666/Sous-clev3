# 🗝️ Sous Clé

**Tes papiers, garanties, tickets, budget et entretien — chiffrés, 100 % sur ton téléphone.**
Pas de compte, pas de serveur, pas de pistage. Application web installable (PWA), qui fonctionne hors ligne.

## Fonctionnalités
- Coffre chiffré **AES-256-GCM** (clé dérivée du mot de passe, jamais stockée), œil pour voir ce qu'on tape
- **Tickets de caisse** : partage un ticket vers Sous Clé → enseigne, date, total, garanties proposées, facture rangée
- Papiers avec lecture des PDF numériques et des **photos** (option installable en un clic)
- **Garanties** (2 ans légale + commerciale), compteur de biens sous garantie, courrier de réclamation
- **Budget** : reste à vivre, enveloppes (Noël, vacances…), prélèvements, droits (LEP), projet de crédit
- **Famille** : anniversaires, idées de cadeaux, animaux
- **Score de préparation**, badges, déblocage progressif des rubriques (désactivable)
- **Corbeille** (30 jours), recherche intelligente, véhicules, assurance habitation
- **Dossier à imprimer / PDF** (sinistre, location…) et **papiers chiffrés pour un proche**
- Export agenda (.ics) avec rappels à 30 jours, 7 jours et 1 jour ; image « mon bilan » à partager
- **Assistant IA local** (option) : Qwen 2.5 via wllama (comme l'appli Mémoire), téléchargé une fois ; chaque action demande confirmation
- Sécurité : CSP stricte, verrouillage automatique, aucune requête réseau hors téléchargement des options

## Déploiement (GitHub Pages)
1. Créer un dépôt public et y déposer **tous les fichiers à la racine** 
2. Settings → Pages → Branch `main` / `(root)` → Save
3. Ouvrir `https://<utilisateur>.github.io/<dépôt>/` et « Ajouter à l'écran d'accueil »

## Options (dans Réglages, un clic chacune)
- **Lecture des photos** (≈ 20 Mo) : téléchargée une fois, désinstallable par une case.
- **Assistant IA** : choisis un modèle (≈ 0,9 à 2,1 Go), télécharge-le une fois, désinstalle-le d'une case.
Rien à ajouter à la main sur GitHub : l'appli télécharge ces modules elle-même.

## Limites connues
- Le partage « vers Sous Clé » fonctionne sur Android (Chrome, appli installée). Sur iPhone, utiliser les boutons « + Ticket ou facture » / « Photographier ».
- Les petits modèles d'IA se trompent : ils proposent, tu valides.
- Mot de passe perdu = données perdues. Fais des sauvegardes.

## Vie privée
Aucune donnée ne quitte l'appareil. Seule exception, uniquement si tu l'actives : le téléchargement unique du modèle d'IA depuis Hugging Face.

## Licence
MIT. Lecture des PDF : [PDF.js](https://mozilla.github.io/pdf.js/) (Apache-2.0). OCR : Tesseract.js (Apache-2.0). IA : Transformers.js (Apache-2.0) ; modèles Qwen2.5 (voir leurs licences).
