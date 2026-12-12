/* =========================================================
   Statistiques anonymes (GoatCounter, sans cookie).
   But : savoir combien de téléphones installent l'appli et combien
   de contacts partent de l'appli (rendez-vous, appel, SMS, WhatsApp, e-mail).

   Ce qui est envoyé : uniquement le nom de l'action (ex. « contact-sms »),
   la provenance éventuelle (ex. « mail » pour le lien du mail facture),
   et pour les ouvertures et installations le type d'appareil
   (« telephone », « tablette » ou « ordinateur »).
   Jamais le motif, le nom saisi, une note, ni aucune donnée de santé.
   GoatCounter ne pose aucun cookie et n'enregistre ni l'adresse IP ni le navigateur.

   Réglage : config/statistiques.json → "goatcounter" = nom du site
   GoatCounter (ex. "osteo-savasta" pour osteo-savasta.goatcounter.com).
   Laissé vide (""), rien n'est envoyé.

   Rien n'est envoyé non plus :
   - sur l'ordinateur du cabinet (localhost) ;
   - si la personne a décoché « Statistiques anonymes » dans Infos ;
   - si le navigateur demande de ne pas être suivi (Global Privacy Control).
   ========================================================= */

const CLE_REFUS = 'osteo-statistiques-refus';
const CLE_INSTALLATION = 'osteo-statistiques-installation-comptee';

const enLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

let reglages = null;
function chargerReglages() {
  if (!reglages) {
    reglages = fetch('config/statistiques.json')
      .then((reponse) => (reponse.ok ? reponse.json() : {}))
      .catch(() => ({}));
  }
  return reglages;
}

function lire(cle) {
  try { return localStorage.getItem(cle); } catch { return null; }
}
function ecrire(cle, valeur) {
  try {
    if (valeur === null) localStorage.removeItem(cle);
    else localStorage.setItem(cle, valeur);
  } catch { /* stockage indisponible : sans conséquence */ }
}

export const statistiquesRefusees = () => lire(CLE_REFUS) === '1';

const appliInstallee = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

/** Envoie un compteur à GoatCounter. `evenement` : true pour une action, false pour une ouverture. */
export async function compter(nom, evenement = true) {
  if (enLocal || statistiquesRefusees() || navigator.globalPrivacyControl === true) return;
  const { goatcounter } = await chargerReglages();
  if (!goatcounter || !/^[a-z0-9-]+$/i.test(goatcounter)) return;
  const parametres = new URLSearchParams({
    p: nom,
    t: nom,
    e: evenement ? 'true' : 'false',
    rnd: Math.random().toString(36).slice(2),
  });
  // « Pixel » documenté par GoatCounter : une image invisible, sans cookie ni script tiers
  new Image().src = `https://${goatcounter}.goatcounter.com/count?${parametres}`;
}

/* ---------- Ouverture de l'appli et installation ---------- */
// Catégorie d'appareil seulement (téléphone, tablette ou ordinateur), devinée
// sur place : ni modèle, ni marque, ni identifiant ne sont envoyés.
function typeAppareil() {
  const ua = navigator.userAgent || '';
  const tactile = (navigator.maxTouchPoints || 0) > 1;
  if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))
    || (/Macintosh/i.test(ua) && tactile)) return 'tablette'; // iPadOS se présente comme un Mac
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'telephone';
  return 'ordinateur';
}
const appareil = typeAppareil();

// Une ouverture par lancement, en séparant appli installée et navigateur,
// et par type d'appareil (ex. « ouverture-appli-installee-telephone »).
compter(`${appliInstallee() ? 'ouverture-appli-installee' : 'ouverture-navigateur'}-${appareil}`, false);

/* ---------- Provenance (ex. lien du mail envoyé avec la facture) ----------
   La page osteo-savasta.fr/application ajoute « ?depuis=mail » au lien vers
   l'appli quand la personne arrive du mail. On compte cette arrivée, on garde
   seulement le mot « mail » sur le téléphone (rien de personnel), puis on
   retire le paramètre de l'adresse (pas de double comptage au rechargement). */
const CLE_PROVENANCE = 'osteo-statistiques-provenance';
const parametresAdresse = new URLSearchParams(location.search);
const depuis = (parametresAdresse.get('depuis') || '').toLowerCase();
if (/^[a-z0-9-]{1,30}$/.test(depuis)) {
  compter(`arrivee-${depuis}-${appareil}`);
  if (!lire(CLE_INSTALLATION)) ecrire(CLE_PROVENANCE, depuis);
}
if (parametresAdresse.has('depuis')) {
  parametresAdresse.delete('depuis');
  const reste = parametresAdresse.toString();
  history.replaceState(history.state, '', `${location.pathname}${reste ? `?${reste}` : ''}${location.hash}`);
}

// Installation : comptée une seule fois par téléphone, à la première ouverture
// depuis l'écran d'accueil (marche sur Android et sur iPhone).
if (appliInstallee() && !lire(CLE_INSTALLATION) && !statistiquesRefusees()) {
  ecrire(CLE_INSTALLATION, '1');
  compter(`installation-${appareil}`);
  // Installation qui suit une arrivée par un lien suivi (ex. mail facture)
  const provenance = lire(CLE_PROVENANCE);
  if (provenance) compter(`installation-via-${provenance}`);
}

/* ---------- Actions de contact ---------- */
function actionDuLien(cible) {
  // Boutons de l'écran Contacter (data-noter = appel, sms, whatsapp, email…)
  const note = cible.closest('[data-noter]');
  if (note) return note.dataset.retardLien ? `retard-${note.dataset.noter}` : `contact-${note.dataset.noter}`;
  if (cible.closest('[data-email]')) return 'contact-email';

  // Les liens de partage de l'appli (wa.me/?text, sms:?, mailto:?) ne sont pas comptés
  const lien = cible.closest('a[href]');
  if (!lien) return null;
  const href = lien.getAttribute('href') || '';
  if (href.includes('prendre-rendez-vous')) return 'rendez-vous';
  if (href.startsWith('tel:')) return 'contact-appel';
  if (href.startsWith('sms:') && !href.startsWith('sms:?')) return 'contact-sms';
  if (href.startsWith('mailto:') && !href.startsWith('mailto:?')) return 'contact-email';
  if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\/\d/.test(href)) return 'contact-whatsapp';
  return null;
}

// Écoute en phase de capture : compté avant que le lien n'ouvre une autre application
document.addEventListener('click', (evenement) => {
  const action = actionDuLien(evenement.target);
  if (action) compter(action);
}, true);

/* ---------- Choix de la personne (case dans Infos → Vos données) ---------- */
document.addEventListener('change', (evenement) => {
  const caseStats = evenement.target.closest('[data-statistiques-choix]');
  if (!caseStats) return;
  ecrire(CLE_REFUS, caseStats.checked ? null : '1');
});
