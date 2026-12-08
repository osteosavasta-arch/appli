# Application du cabinet Ostéo Savasta

Application mobile installable (PWA) pour les patients du cabinet de Chirens.
Pas de store, pas de serveur, pas de compte, aucune donnée patient.

**Déjà en place** :
- **Accueil** : « Prendre rendez-vous », « Je suis en retard », rappel facultatif de bilan (fichier agenda).
- **Contacter le cabinet** : appel, SMS, WhatsApp Business, e-mail, messages pré-écrits, « Mon nom dans les messages » (facultatif, gardé sur le téléphone).
- **Conseils pratiques** : trois tuiles
  - *Étirements* : liste fixe de vidéos YouTube ;
  - *Diététique* : aliments de saison (fruits et légumes du mois, viandes, poissons, œufs), compléments alimentaires, menus de la semaine et liste de courses ;
  - *Mon carnet* : listes de courses des semaines enregistrées et recettes favorites, gardées sur le téléphone.
- **Infos** : adresse, itinéraire, première séance, installation de l'appli, paramètres d'apparence, journal technique.

Le calendrier de saison est désactivé pour le moment ; ses fichiers sont conservés (`assets/js/vues/calendrier.js`, `data/calendrier.json`).

---

## ⚠️ À savoir avant tout : le dépôt est public

GitHub Pages est gratuit à condition que le dépôt (le dossier en ligne qui contient l'appli) soit **public**. Tout le monde peut donc lire tous les fichiers, **y compris les textes encore « à relire »** (ils ne s'affichent pas dans l'appli, mais ils sont lisibles dans le dépôt).

Règles :
- **jamais** de donnée patient, de nom, d'adresse personnelle ou de mot de passe dans les fichiers ;
- **jamais le fichier `.env`** (il contient la clé YouTube) : il reste sur votre ordinateur. Quand vous glissez les fichiers dans GitHub, ne sélectionnez pas `.env`.

---

## 1. Créer votre compte GitHub (une seule fois, 15 min)

1. Allez sur [github.com/signup](https://github.com/signup).
2. Utilisez votre **adresse e-mail professionnelle**.
3. Choisissez un **nom d'utilisateur** : il apparaîtra dans l'adresse de l'appli (`nom-utilisateur.github.io/...`). Exemple : `osteo-savasta`.
4. Choisissez un mot de passe long et unique (idéalement dans un gestionnaire de mots de passe).
5. **Activez la double authentification** : photo de profil (en haut à droite) → *Settings* → *Password and authentication* → *Enable two-factor authentication*. Choisissez une application d'authentification sur votre téléphone (par ex. celle de votre gestionnaire de mots de passe, Google Authenticator ou Microsoft Authenticator).
6. **Téléchargez les codes de secours** proposés par GitHub et rangez-les à part (imprimés ou dans votre gestionnaire de mots de passe). Sans eux, perdre votre téléphone peut vous bloquer l'accès.

## 2. Mettre l'appli en ligne (une seule fois, 15 min)

1. Sur GitHub, cliquez sur **+** (en haut à droite) → *New repository*.
2. Nom du dépôt : par ex. `appli` → cochez **Public** → *Create repository*.
3. Sur la page qui s'affiche, cliquez sur le lien **uploading an existing file**.
4. Ouvrez sur votre ordinateur le dossier de l'appli, sélectionnez **tout son contenu** (fichiers et dossiers) et faites-le glisser dans la page. Attendez la fin du chargement.
5. En bas, cliquez sur **Commit changes**.
6. Allez dans *Settings* (onglet du dépôt) → *Pages* (menu de gauche).
7. Dans *Branch*, choisissez **main** et **/(root)**, puis *Save*.
8. Après 1 à 3 minutes, l'adresse s'affiche en haut de cette page, par exemple `https://osteo-savasta.github.io/appli/`. C'est l'adresse de l'appli à donner aux patients (vous pourrez la mettre sur votre site Squarespace).

## 3. Modifier un texte ou un lien (2 min)

Tous les contenus sont dans des fichiers `.json` ou `.md`, modifiables directement sur GitHub :

| Pour changer… | Fichier |
|---|---|
| Lien de prise de rendez-vous, téléphone, WhatsApp, e-mail | `config/liens.json` |
| Textes et messages pré-écrits de l'écran « Contacter le cabinet », heures d'ouverture affichées | `config/contact.json` |
| Nom, ville, adresse, horaires, tarif, texte de présentation | `config/cabinet.json` |
| Couleurs, polices, tailles (réglables depuis Infos → Paramètres) | `config/apparence.json` |
| Délai du rappel (6 mois), heure des alertes, textes du rappel | `config/rappel.json` |
| Thèmes et conseils de chaque mois (calendrier désactivé pour le moment) | `data/calendrier.json` |
| Vidéos d'étirements | `data/etirements.json` |
| Fruits et légumes de saison (mois, valeurs nutritionnelles, recettes) | `data/fruits-legumes.json` |
| Compléments alimentaires | `data/complements.json` |
| Menus de la semaine, recettes, liste de courses | `data/menu-semaine.json` |
| Confidentialité, mentions légales | `pages/confidentialite.md`, `pages/mentions-legales.md` |

Méthode :
1. Ouvrez le fichier sur GitHub, cliquez sur le **crayon** ✏️ (*Edit this file*).
2. Modifiez **uniquement le texte entre guillemets**. Gardez les guillemets `"`, les virgules `,` et les crochets `[ ]` ou accolades `{ }`.
3. Cliquez sur **Commit changes…** puis à nouveau **Commit changes**.
4. L'appli est à jour en ligne après 1 à 3 minutes.

💡 Si vous voulez mettre un guillemet dans un texte, utilisez plutôt les guillemets français « ».

## 4. Valider un contenu (rien n'est publié sans vous)

Chaque contenu porte un statut :
- `"statut": "a-relire"` → **invisible** dans l'appli ;
- `"statut": "validee"` → **visible** par tous.

**À la main** (sur GitHub ou dans le Bloc-notes) : remplacez `a-relire` par `validee` (sans accent), puis enregistrez (*Commit changes* sur GitHub). Pour retirer un contenu, remettez `a-relire`.

## 5. Les vidéos d'étirements

La liste est **fixe** : rien ne change tout seul.

**Ajouter une vidéo** : dans `data/etirements.json`, recopiez le bloc d'exemple, puis remplissez :
- `idVideo` : les 11 caractères après `v=` dans l'adresse YouTube (ex. `https://www.youtube.com/watch?v=AbCdEfGhIjK` → `AbCdEfGhIjK`) ;
- `titre`, `chaine` ;
- `sousCategorie` : `membre-superieur`, `membre-inferieur`, `dos` ou `cou-nuque` ;
- `statut` : `validee` pour l'afficher ; `masquee` : `false`.

**Retirer une vidéo en 1 minute** : mettez `"masquee": true`, puis *Commit changes*.

**Chercher des vidéos candidates ou vérifier les liens** (facultatif, sur votre ordinateur) : deux petits programmes interrogent l'API officielle de YouTube. Ils ne modifient jamais l'appli : ils écrivent seulement un rapport dans le dossier `veille/`.
1. Installez Python depuis [python.org](https://www.python.org/downloads/) (une seule fois).
2. Créez une clé API YouTube Data v3 dans la [console Google Cloud](https://console.cloud.google.com/) (je peux vous guider). Limitez-la à « YouTube Data API v3 ».
3. Copiez le fichier `.env.exemple` sous le nom `.env` et collez votre clé à la place du texte. **Ne déposez jamais `.env` sur GitHub.**
4. Dans le dossier de l'appli, ouvrez un terminal et tapez :
   - `python scripts/chercher_videos.py` → liste de candidates dans `veille/etirements-candidates.md` (il faut d'abord remplir la liste blanche `config/chaines.json`) ;
   - `python scripts/verifier_liens.py` → vidéos devenues indisponibles dans `veille/verification-etirements.md`. À lancer une fois par mois.

## 6. Le rappel « dernière consultation » et le bouton « Contacter le cabinet »

- Le rappel est **facultatif** pour les patients et calculé dans leur téléphone : rien ne vous est envoyé. Vous réglez le délai (6 mois) et les textes dans `config/rappel.json`.
- Selon la date saisie :
  - **6 mois ou plus** (6 mois pile compris) : message « Cela fait 6 mois ou plus… » et bouton *Prendre rendez-vous*, sans fichier agenda ;
  - **moins de 6 mois** : « Votre prochain bilan : [date] » et bouton *Ajouter à l'agenda* (fichier .ics) ;
  - **aucune date** : rien de plus que la ligne repliée.
- Ces deux messages sont dans `config/rappel.json` (bloc `messages`) et ne s'affichent qu'une fois leur statut passé à `"validee"`. Avant, l'appli garde l'affichage précédent (date du prochain bilan).
- Calcul en mois du calendrier : 31 août + 6 mois = fin février ; 29 février + 6 mois = 29 août. Si le jour n'est pas indiqué, on prend le **dernier jour du mois** (le message n'arrive jamais trop tôt).
- Si la date est gardée sur le téléphone, le calcul est refait à chaque ouverture de l'appli : le message apparaît tout seul le jour venu. Aucune notification.
- Si vous changez le délai (`moisDelai`), pensez à changer aussi le « 6 mois » écrit dans les textes.
- L'écran **Contacter le cabinet** (menu du bas) propose appel, SMS, WhatsApp Business et e-mail. Ses textes et messages pré-écrits sont dans `config/contact.json`.

## 7. Installer l'appli sur un téléphone

- **iPhone** : ouvrez l'adresse dans **Safari** → bouton Partager → *Sur l'écran d'accueil*.
- **Android** : ouvrez l'adresse dans **Chrome** → menu ⋮ → *Installer l'application* (ou *Ajouter à l'écran d'accueil*).

Ces explications sont aussi dans l'appli, rubrique *Infos*.

## 8. En cas de souci

- **J'ai modifié un fichier et l'appli ne marche plus** : il manque probablement une virgule ou un guillemet. Ouvrez le fichier → bouton *History* → choisissez la version précédente pour la comparer, et corrigez. Vous pouvez aussi coller le contenu du fichier sur [jsonlint.com](https://jsonlint.com) pour trouver l'erreur.
- **Le téléphone affiche une ancienne version** : fermez complètement l'appli et rouvrez-la (deux fois si besoin). Les textes (`.json`, `.md`) se mettent à jour tout seuls dès qu'il y a du réseau.
- **J'ai modifié le code (fichiers `.html`, `.css`, `.js`)** : dans `sw.js`, augmentez le numéro de `VERSION` (`'v28.2'` → `'v28.3'`), sinon les téléphones garderont l'ancienne version. Si vous ajoutez un fichier de code ou une image, ajoutez-le aussi à la liste `FICHIERS_DE_BASE` de `sw.js` ; un nom de fichier qui n'existe pas dans cette liste empêche le mode hors ligne de s'installer.
- **Diététique ne s'ouvre pas hors connexion** : normal tant qu'elle n'a jamais été ouverte avec du réseau sur ce téléphone (le fichier des aliments, 400 Ko, n'est téléchargé qu'à la première ouverture).
- **Une croix rouge ✘ apparaît à côté d'une modification sur GitHub** : la vérification automatique a trouvé un problème (JSON invalide, fichier listé dans `sw.js` introuvable, ou `VERSION` oubliée). Cliquez sur la croix → *Details* : le message dit quel fichier corriger. Vous pouvez lancer la même vérification sur ordinateur avec `python3 scripts/verifier_publication.py origin/main`.

## Tableau de bord du cabinet

Adresse (à garder en favori, elle n'est ni dans l'appli ni dans Google) : **https://osteosavasta-arch.github.io/appli/admin/**

- **Utilisation** : installations et ouvertures (avec la répartition téléphone / tablette / ordinateur), rendez-vous, appels, SMS, WhatsApp, e-mails, retards, sur 7 jours, 30 jours, 12 mois ou depuis le début. Chiffres anonymes lus chez GoatCounter. *Une seule fois* : dans GoatCounter → *Settings*, cocher « Allow adding visitor counts on your website » puis *Save* (sinon une tuile orange l'indique). Ces totaux deviennent lisibles par quiconque connaît l'adresse : ce ne sont que des nombres, sans aucune donnée de patient.
- **État technique** : dernière vérification automatique, dernière mise en ligne, `VERSION` en ligne / sur GitHub / sur cet appareil, contenus non validés, propositions à relire, dernières modifications. Une tuile verte = tout va bien, orange = à regarder, rouge = à corriger. Chaque tuile s'ouvre sur la bonne page de GitHub ou GoatCounter.
- **Sur cet appareil** : journal technique de l'appli et état des statistiques, lus dans le navigateur, jamais envoyés.

La page ne contient aucune clé ni mot de passe (le dépôt est public) et n'enregistre rien. Elle se modifie sans changer `VERSION` (dossier `admin/`).

## 9. Relire les contenus avant validation (facultatif, sur ordinateur)

Le « mode relecture » montre les contenus `a-relire` surlignés en jaune. Il ne fonctionne **que sur votre ordinateur**, jamais sur le site public :
1. Dans le dossier de l'appli, ouvrez un terminal et tapez `python -m http.server 8080`.
2. Ouvrez `http://localhost:8080/?relecture` dans le navigateur.

Sinon, relisez simplement les fichiers sur GitHub.

---

## Organisation des fichiers

```
index.html              page unique de l'appli
manifest.webmanifest    nom, icône et couleurs pour l'installation
sw.js                   mode hors ligne
admin/                  tableau de bord du cabinet (hors appli des patients)
.github/workflows/      vérification automatique avant mise en ligne (scripts/verifier_publication.py)
404.html                renvoie vers l'accueil si une adresse est inconnue
assets/css/style.css    couleurs et mise en page (couleurs en haut du fichier)
assets/js/              code de l'appli (commenté en français)
assets/icones/          icônes et logo du bandeau, créés à partir de l'image du dos
assets/images/          photo de la salle de soins, image d'aperçu des liens partagés
assets/polices/         polices Lora et Lato, hébergées dans l'appli
assets/contact/         fiche contact du cabinet (.vcf)
config/                 réglages : liens, présentation, rappel, liste blanche YouTube
data/                   contenus : étirements, fruits et légumes, compléments, menus, calendrier (désactivé)
pages/                  confidentialité, mentions légales
scripts/                programmes YouTube à lancer à la main (jamais automatiques)
veille/                 rapports produits par ces programmes
.env.exemple            modèle pour la clé YouTube (le vrai .env ne va jamais sur GitHub)
```

## Respect de la vie privée

Aucun cookie, aucun compte, aucune police ou bibliothèque chargée depuis un site tiers. Seules des statistiques anonymes sont envoyées à GoatCounter (nom de l'action uniquement, voir `assets/js/statistiques.js` et `config/statistiques.json` ; vide = rien n'est envoyé ; refus possible dans Infos). YouTube, WhatsApp, la messagerie et la page de rendez-vous ne s'ouvrent que si la personne touche le bouton correspondant. La date de dernière consultation n'est gardée dans le téléphone que si la personne coche la case prévue.
