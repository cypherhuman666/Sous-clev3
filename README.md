# 🗝️ Sous Clé

**Tes papiers, garanties, tickets, budget et entretien — chiffrés, 100 % sur ton téléphone.**
Pas de compte, pas de serveur, pas de pistage. Application web installable (PWA), qui fonctionne hors ligne.

## Fonctionnalités
- Coffre chiffré **AES-256-GCM** (clé dérivée du mot de passe, jamais stockée) — œil pour voir ce qu'on tape
- **Tickets de caisse** : partage un ticket (PDF, photo, texte) vers Sous Clé → l'appli reconnaît l'enseigne, la date, le total, propose les garanties et range la facture
- Papiers (fiches de paie, contrats, factures…) avec lecture automatique des PDF numériques
- **Photos et scans** lus sur le téléphone (OCR, option à installer)
- **Assistant IA local** (option) : modèle téléchargé une fois, jamais d'envoi de tes données ; chaque action demande confirmation
- Garanties (2 ans légale + commerciale), courrier de réclamation, véhicules, assurance habitation, budget
- Recherche intelligente, export des échéances (.ics), sauvegarde export/import

## Déploiement (GitHub Pages)
1. Créer un dépôt public et y déposer **tous les fichiers à la racine** 
2. Settings → Pages → Branch `main` / `(root)` → Save
3. Ouvrir `https://<utilisateur>.github.io/<dépôt>/` et « Ajouter à l'écran d'accueil »

## Options (dans Réglages, un clic chacune)
- **Lecture des photos** (≈ 20 Mo) : téléchargée une fois, désinstallable par une case.
- **Assistant IA** : choisis un modèle (≈ 0,8 à 1,8 Go), télécharge-le une fois, désinstalle-le d'une case.
Rien à ajouter à la main sur GitHub : l'appli télécharge ces modules elle-même.

## Limites connues
- Le partage « vers Sous Clé » fonctionne sur Android (Chrome, appli installée). Sur iPhone, utiliser les boutons « + Ticket ou facture » / « Photographier ».
- Les petits modèles d'IA se trompent : ils proposent, tu valides.
- Mot de passe perdu = données perdues. Fais des sauvegardes.

## Vie privée
Aucune donnée ne quitte l'appareil. Seule exception, uniquement si tu l'actives : le téléchargement unique du modèle d'IA depuis Hugging Face.

## Licence
MIT. Lecture des PDF : [PDF.js](https://mozilla.github.io/pdf.js/) (Apache-2.0). OCR : Tesseract.js (Apache-2.0). IA : Transformers.js (Apache-2.0) ; modèles Qwen2.5 (voir leurs licences).
