/* =========================================================
   Installation de l'application en un geste.

   Ce que chaque navigateur permet (règles fixées par Google et Apple,
   pas par l'appli) :
   - Android (Chrome, Edge, Samsung Internet) et ordinateur (Chrome, Edge) :
     le navigateur annonce que l'appli peut être installée
     (événement « beforeinstallprompt », capté tôt dans index.html).
     Le bouton « Installer » ouvre alors directement la fenêtre
     d'installation du navigateur : un toucher, puis « Installer ».
   - iPhone / iPad : Apple n'autorise aucun bouton d'installation.
     Le bouton « Installer » déplie un guide court et illustré
     (Partager, puis « Sur l'écran d'accueil »).
   - Instagram, Facebook, Messenger, TikTok… ouvrent les liens dans leur
     propre fenêtre, qui ne sait pas installer d'appli. On explique
     comment ouvrir la page dans Chrome ou Safari (bouton direct sur
     Android, « Copier le lien » partout).
   - Rien ne s'affiche si l'appli est déjà installée.
   Aucune fenêtre ne s'ouvre sans que la personne touche un bouton.

   Deux emplacements :
   - Accueil : encart court, masquable 30 jours (« Plus tard »),
     montré seulement sur téléphone / tablette ou si l'installation
     directe est possible.
   - Infos : toujours présent (avec QR code sur ordinateur).
   ========================================================= */

import { compter } from './statistiques.js';

const CLE_PLUS_TARD = 'osteo-installation-plus-tard';
const DUREE_PLUS_TARD = 30 * 24 * 3600 * 1000; // 30 jours

// Proposition captée par le petit script de index.html (avant le chargement des modules)
let proposition = window.propositionInstallation || null;
let installeeACetInstant = false;

const ua = navigator.userAgent || '';

// Appli déjà ouverte depuis l'écran d'accueil ?
const dejaInstallee = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

const estIOS = () =>
  /iphone|ipad|ipod/i.test(ua) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // iPad récent

const estAndroid = () => /android/i.test(ua);
const estMobile = () => estIOS() || estAndroid() || /Mobi/i.test(ua);

/** Nom de l'application qui a ouvert le lien dans sa propre fenêtre, sinon ''. */
export function navigateurIntegre() {
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/Messenger|MessengerForiOS|\bOrca-Android/i.test(ua)) return 'Messenger';
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i.test(ua)) return 'Facebook';
  if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return 'TikTok';
  if (/Snapchat/i.test(ua)) return 'Snapchat';
  if (/LinkedInApp/i.test(ua)) return 'LinkedIn';
  if (/Pinterest/i.test(ua)) return 'Pinterest';
  if (/\bLine\//.test(ua)) return 'LINE';
  if (estIOS() && /GSA\//.test(ua)) return "l'application Google";
  // Fenêtre web intégrée à une appli Android (marqueur « wv »)
  if (estAndroid() && /;\s*wv\)/.test(ua)) return 'cette application';
  return '';
}

// Navigateur iPhone : Safari, Chrome, Edge, Firefox (les trois derniers savent
// ajouter à l'écran d'accueil depuis iOS 16.4, via leur bouton Partager)
function navigateurIOS() {
  if (/CriOS/i.test(ua)) return 'chrome';
  if (/EdgiOS/i.test(ua)) return 'edge';
  if (/FxiOS/i.test(ua)) return 'firefox';
  if (/Safari/i.test(ua)) return 'safari';
  return 'autre';
}

/* ---------- Pictogrammes des boutons du navigateur ---------- */
const PICTOS = {
  partager: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M8 11H6v10h12V11h-2"/>',
  ajouter: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
  points: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  pointsVerticaux: '<circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/>',
  installer: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 19h14"/>',
};
const picto = (nom, libelle = '') =>
  `<svg class="icone picto-navigateur" viewBox="0 0 24 24" ${libelle ? `role="img" aria-label="${libelle}"` : 'aria-hidden="true"'} focusable="false">${PICTOS[nom]}</svg>`;

const adresseAppli = () => location.origin + location.pathname;

/* ---------- Contenus selon la situation ---------- */
function etapes(liste) {
  return `<ol class="installation-etapes">${liste.map((e) => `<li>${e}</li>`).join('')}</ol>`;
}

function guideIOS() {
  const nav = navigateurIOS();
  const partager = picto('partager', 'Partager');
  let premiere;
  if (nav === 'safari') {
    premiere = `Touchez le bouton <strong>Partager</strong> ${partager} en bas de l'écran. S'il n'apparaît pas, touchez d'abord ${picto('points', 'Plus')}.`;
  } else if (nav === 'chrome' || nav === 'edge') {
    premiere = `Touchez le bouton <strong>Partager</strong> ${partager} en haut à droite, à côté de l'adresse.`;
  } else if (nav === 'firefox') {
    premiere = `Touchez le menu ☰ en bas à droite, puis <strong>Partager</strong> ${partager}.`;
  } else {
    return etapes([
      'Ouvrez cette page dans <strong>Safari</strong>.',
      `Touchez <strong>Partager</strong> ${partager}, puis <strong>«&nbsp;Sur l'écran d'accueil&nbsp;»</strong> ${picto('ajouter')}.`,
    ]);
  }
  return etapes([
    premiere,
    `Faites défiler et choisissez <strong>«&nbsp;Sur l'écran d'accueil&nbsp;»</strong> ${picto('ajouter')}.`,
    'Touchez <strong>Ajouter</strong> en haut à droite. L\'icône Ostéo Savasta apparaît sur l\'écran d\'accueil.',
  ]);
}

function guideAndroid() {
  return etapes([
    `Touchez le menu ${picto('pointsVerticaux', 'Menu')} en haut à droite (sur Samsung Internet : ☰ en bas).`,
    'Choisissez <strong>«&nbsp;Installer l\'application&nbsp;»</strong> ou <strong>«&nbsp;Ajouter à l\'écran d\'accueil&nbsp;»</strong>.',
    'Confirmez avec <strong>Installer</strong>.',
  ]);
}

function blocNavigateurIntegre(nom) {
  const android = estAndroid();
  const navigateur = android ? 'Chrome' : 'Safari';
  const ouvrir = android
    ? `<a class="bouton bouton-secondaire" data-installation-action="ouvrir-chrome"
          href="intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(adresseAppli())};end">Ouvrir dans Chrome</a>`
    : '';
  const consigne = android
    ? `Si le bouton ne marche pas : touchez ${picto('pointsVerticaux', 'Menu')} en haut à droite, puis <strong>«&nbsp;Ouvrir dans Chrome&nbsp;»</strong> ou <strong>«&nbsp;Ouvrir dans le navigateur&nbsp;»</strong>.`
    : `Touchez ${picto('points', 'Plus')} en haut à droite (ou en bas), puis <strong>«&nbsp;Ouvrir dans le navigateur externe&nbsp;»</strong> ou <strong>«&nbsp;Ouvrir dans Safari&nbsp;»</strong>.`;
  return `
    <p>Vous êtes dans la fenêtre de <strong>${nom}</strong>, qui ne permet pas d'installer d'application. Ouvrez d'abord cette page dans <strong>${navigateur}</strong> :</p>
    ${ouvrir}
    <p class="installation-consigne">${consigne}</p>
    <p class="installation-consigne">Ou copiez le lien et collez-le dans ${navigateur} :</p>
    <div class="installation-lien">
      <input type="text" readonly value="${adresseAppli()}" aria-label="Adresse de l'application">
      <button type="button" class="bouton bouton-contour" data-installation-action="copier">Copier le lien</button>
    </div>`;
}

/**
 * Contenu du bloc, selon le navigateur.
 * contexte : 'accueil' (encart court) ou 'infos' (toujours complet).
 */
function contenu(contexte) {
  if (installeeACetInstant) {
    return `<p class="installation-fait" role="status">C'est fait : l'icône <strong>Ostéo Savasta</strong> est sur votre écran d'accueil.</p>`;
  }

  const integre = navigateurIntegre();
  if (integre) return blocNavigateurIntegre(integre);

  // Installation directe possible (Android, Chrome ou Edge sur ordinateur)
  if (proposition) {
    return `<button type="button" class="bouton bouton-secondaire" data-installation-action="direct">${picto('installer')}Installer l'application</button>`;
  }

  // iPhone / iPad, ou Android sans proposition du navigateur : guide déplié par le bouton
  if (estIOS() || estAndroid()) {
    const guide = estIOS() ? guideIOS() : guideAndroid();
    const action = estIOS() ? 'guide-iphone' : 'guide-android';
    return `
      <button type="button" class="bouton bouton-secondaire" data-installation-action="${action}" aria-expanded="false">${picto('installer')}Installer l'application</button>
      <div class="installation-guide" hidden>
        <p class="installation-consigne">${estIOS() ? 'Sur iPhone, Apple demande 3 gestes :' : 'Votre navigateur demande 3 gestes :'}</p>
        ${guide}
      </div>`;
  }

  // Ordinateur sans installation directe : on propose le téléphone
  if (contexte === 'infos') {
    return `
      <div class="installation-qr">
        <img src="assets/icones/qr-code-appli.svg" width="140" height="140" alt="QR code de l'application">
        <p>Pour l'installer sur votre téléphone, visez ce code avec l'appareil photo, puis touchez <strong>Installer l'application</strong>.</p>
      </div>`;
  }
  return '';
}

/* ---------- Blocs à placer dans les écrans ---------- */

/** Bloc complet pour l'écran Infos (vide si l'appli est déjà installée). */
export function blocInstallation() {
  if (dejaInstallee()) return '';
  return `<div class="bloc-installation" data-bloc-installation="infos">${contenu('infos')}</div>`;
}

function masqueSurAccueil() {
  try {
    const date = Number(localStorage.getItem(CLE_PLUS_TARD));
    return date && Date.now() - date < DUREE_PLUS_TARD;
  } catch { return false; }
}

/** Encart de l'accueil : seulement si l'installation a un sens sur cet appareil. */
export function encartInstallationAccueil() {
  if (dejaInstallee() || masqueSurAccueil()) return '';
  if (!proposition && !estMobile()) return ''; // ordinateur : rien sur l'accueil
  return `
    <section class="carte encart-installation" data-encart-installation aria-labelledby="titre-installation">
      <h2 id="titre-installation" class="carte-titre">Gardez l'appli sur votre téléphone</h2>
      <p>Une icône sur l'écran d'accueil, comme une appli : rendez-vous, contact et conseils en un geste, même sans réseau.</p>
      <div class="bloc-installation" data-bloc-installation="accueil">${contenu('accueil')}</div>
      <button type="button" class="lien-discret" data-installation-action="plus-tard">Plus tard</button>
    </section>`;
}

function rafraichir() {
  document.querySelectorAll('[data-bloc-installation]').forEach((bloc) => {
    bloc.innerHTML = contenu(bloc.dataset.blocInstallation);
  });
  // Plus de « Plus tard » une fois l'installation faite
  if (installeeACetInstant) document.querySelectorAll('[data-installation-action="plus-tard"]').forEach((b) => b.remove());
}

/* ---------- Événements du navigateur ---------- */
window.addEventListener('beforeinstallprompt', (evenement) => {
  evenement.preventDefault();
  proposition = evenement;
  rafraichir();
});

window.addEventListener('appinstalled', () => {
  proposition = null;
  installeeACetInstant = true;
  rafraichir();
});

/* ---------- Boutons ---------- */
document.addEventListener('click', async (evenement) => {
  const bouton = evenement.target.closest('[data-installation-action]');
  if (!bouton) return;
  const action = bouton.dataset.installationAction;

  if (action === 'direct' && proposition) {
    compter('installer-direct');
    const enCours = proposition;
    proposition = null;
    enCours.prompt();
    const { outcome } = await enCours.userChoice;
    if (outcome === 'accepted') installeeACetInstant = true;
    rafraichir();
    return;
  }

  if (action === 'guide-iphone' || action === 'guide-android') {
    const guide = bouton.nextElementSibling;
    const ouvert = bouton.getAttribute('aria-expanded') === 'true';
    bouton.setAttribute('aria-expanded', String(!ouvert));
    guide.hidden = ouvert;
    if (!ouvert) {
      compter(`installer-${action}`);
      guide.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    return;
  }

  if (action === 'ouvrir-chrome') {
    compter('installer-ouvrir-chrome');
    return; // le lien intent:// fait le reste
  }

  if (action === 'copier') {
    const champ = bouton.parentElement.querySelector('input');
    let copie = false;
    try {
      await navigator.clipboard.writeText(champ.value);
      copie = true;
    } catch {
      // Certaines fenêtres intégrées refusent le presse-papiers : on sélectionne le texte
      champ.focus();
      champ.select();
      try { copie = document.execCommand('copy'); } catch { copie = false; }
    }
    bouton.textContent = copie ? 'Lien copié ✓' : 'Lien sélectionné : copiez-le';
    compter('installer-copier-lien');
    return;
  }

  if (action === 'plus-tard') {
    try { localStorage.setItem(CLE_PLUS_TARD, String(Date.now())); } catch { /* sans conséquence */ }
    bouton.closest('[data-encart-installation]')?.remove();
  }
});

// Compté une fois par ouverture : combien de patients arrivent par Instagram, Facebook…
if (!dejaInstallee() && navigateurIntegre()) compter('ouverture-navigateur-integre');
