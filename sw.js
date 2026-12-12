/* =========================================================
   Service worker : garde une copie des pages sur le téléphone
   pour que l'application fonctionne sans connexion.

   IMPORTANT : après une modification du code (HTML, CSS, JS),
   augmentez le numéro de VERSION ci-dessous (v1 → v2…) pour que
   les téléphones récupèrent la nouvelle version.
   Les fichiers JSON et les pages texte, eux, sont toujours
   rechargés depuis Internet quand il y a du réseau.
   ========================================================= */

const VERSION = 'v28.7';
const CACHE = `osteo-savasta-${VERSION}`;

// Fichiers enregistrés dès l'installation.
// data/fruits-legumes.json (400 Ko) n'y est pas : il n'est téléchargé qu'à la première
// ouverture de Diététique, puis gardé pour le hors ligne (voir « Contenus » plus bas).
const FICHIERS_DE_BASE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'assets/css/style.css',
  'assets/js/app.js',
  'assets/js/journal.js',
  'assets/js/apparence.js',
  'assets/js/vues/parametres.js',
  'assets/js/rappel.js',
  'assets/js/calcul-rappel.js',
  'assets/js/rendez-vous.js',
  'assets/js/installation.js',
  'assets/js/tutoriel.js',
  'assets/js/vues/contacter.js',
  'assets/js/partage.js',
  'assets/js/statistiques.js',
  'assets/js/icones.js',
  'assets/js/vues/accueil.js',
  'assets/js/vues/dietetique.js',
  'assets/js/vues/conseils.js',
  'assets/js/vues/etirements.js',
  'assets/js/vues/pages.js',
  'assets/js/vues/menu.js',
  'assets/js/vues/carnet.js',
  'assets/icones/icone-192.png',
  'assets/icones/icone-512.png',
  'assets/icones/logo-entete.png',
  'assets/icones/qr-code-appli.svg',
  'assets/images/salle-de-soins.webp',
  'assets/polices/lora-latin-600-normal.woff2',
  'assets/polices/lato-latin-400-normal.woff2',
  'assets/polices/lato-latin-700-normal.woff2',
  'config/liens.json',
  'config/apparence.json',
  'config/cabinet.json',
  'config/contact.json',
  'assets/contact/osteo-savasta.vcf',
  'config/rappel.json',
  'config/rendez-vous.json',
  'config/tutoriel.json',
  'config/statistiques.json',
  'data/etirements.json',
  'data/complements.json',
  'data/menu-semaine.json',
  'pages/confidentialite.md',
  'pages/mentions-legales.md',
];

// cache: 'reload' : chaque fichier est repris sur Internet, jamais dans le cache du
// navigateur (GitHub le garde 10 min), sinon une nouvelle version pourrait garder l'ancien code
self.addEventListener('install', (evenement) => {
  evenement.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FICHIERS_DE_BASE.map((fichier) => new Request(fichier, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

// Supprime les anciennes versions du cache
self.addEventListener('activate', (evenement) => {
  evenement.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((nom) => nom !== CACHE).map((nom) => caches.delete(nom))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (evenement) => {
  const requete = evenement.request;
  const url = new URL(requete.url);

  // On ne s'occupe que des fichiers de l'application elle-même
  if (requete.method !== 'GET' || url.origin !== self.location.origin) return;

  // Tableau de bord du cabinet (admin/) et sw.js lui-même : toujours lus sur Internet,
  // jamais gardés en copie, pour afficher l'état réel de la version en ligne
  if (url.pathname.includes('/admin/') || url.pathname.endsWith('/sw.js')) return;

  // Contenus (JSON, Markdown) : réseau d'abord, copie locale si hors ligne
  if (url.pathname.endsWith('.json') || url.pathname.endsWith('.md')) {
    evenement.respondWith(
      fetch(requete)
        .then((reponse) => {
          const copie = reponse.clone();
          caches.open(CACHE).then((cache) => cache.put(requete, copie));
          return reponse;
        })
        .catch(() => caches.match(requete))
    );
    return;
  }

  // Code et images : copie locale d'abord (rapide), réseau sinon
  evenement.respondWith(
    caches.match(requete, { ignoreSearch: requete.mode === 'navigate' }).then((enCache) => {
      if (enCache) return enCache;
      return fetch(requete).then((reponse) => {
        if (reponse.ok) {
          const copie = reponse.clone();
          caches.open(CACHE).then((cache) => cache.put(requete, copie));
        }
        return reponse;
      }).catch(() => (requete.mode === 'navigate' ? caches.match('index.html') : undefined));
    })
  );
});
