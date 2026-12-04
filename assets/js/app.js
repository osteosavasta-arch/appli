/* =========================================================
   Cœur de l'application :
   - lit les fichiers JSON (config/ et data/) ;
   - applique la règle de relecture : seul ce qui est "validee" s'affiche ;
   - affiche le bon écran selon l'adresse (#accueil, #dietetique…) ;
   - active le mode hors ligne (service worker).
   ========================================================= */

import { afficherAccueil } from './vues/accueil.js';
import { afficherEtirements } from './vues/etirements.js';
import { afficherDietetique, afficherSaison, afficherAliment, afficherComplement } from './vues/dietetique.js';
import { afficherInfos, afficherPageTexte, afficherJournal, activerJournal } from './vues/pages.js';
import { afficherMenu, activerMenu, carnetDisponible } from './vues/menu.js';
import { afficherCarnet, activerCarnet } from './vues/carnet.js';
import { afficherParametres, activerParametres } from './vues/parametres.js';
import { afficherContacter, activerContacter } from './vues/contacter.js';

/** Accueil : rappel de consultation et écran « Contacter le cabinet » intégré. */
async function activerAccueil(zone) {
  await activerRappel(zone);
  await activerContacter(zone);
}
import { chargerApparence } from './apparence.js';
import { activerRappel } from './rappel.js';
import { icone } from './icones.js';
import './partage.js';

/* ---------- Mode relecture ----------
   Sur votre ordinateur uniquement (adresse « localhost »), ajouter
   ?relecture à l'adresse affiche aussi les contenus « a-relire »,
   surlignés en jaune. Sur le site en ligne, ce mode est impossible :
   rien n'est montré au public sans votre validation. */
export const surOrdinateurLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
export const modeRelecture = surOrdinateurLocal && new URLSearchParams(location.search).has('relecture');

/** Règle centrale : un contenu ne s'affiche que s'il est validé. */
export function estVisible(element) {
  if (!element) return false;
  if (element.statut === 'validee') return true;
  return modeRelecture;
}

/** Ajoute la classe et l'étiquette « À relire » en mode relecture. */
export function marqueRelecture(element) {
  if (element && element.statut !== 'validee') {
    return { classe: ' a-relire', etiquette: '<span class="etiquette-relire">À RELIRE</span><br>' };
  }
  return { classe: '', etiquette: '' };
}

/** Protège le texte avant de l'insérer dans la page (évite tout code caché). */
export function echapper(texte) {
  return String(texte ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Bandeau bleu ardoise en tête d'écran ; retour = { adresse, libelle } pour les fiches. */
export function bandeau({ titre, surtitre, sousTitre, retour }) {
  return `
    <div class="ouverture">
      <div class="bandeau">
        ${retour ? `<a class="bandeau-retour" href="${echapper(retour.adresse)}">${icone('retour', 'icone-petite')}${echapper(retour.libelle)}</a>` : ''}
        ${surtitre ? `<span class="surtitre">${echapper(surtitre)}</span>` : ''}
        <h1>${echapper(titre)}</h1>
        ${sousTitre ? `<span class="bandeau-sous-titre">${echapper(sousTitre)}</span>` : ''}
      </div>
    </div>`;
}

/** Lit un fichier JSON ; garde le résultat en mémoire pour ne pas le relire. */
const memoire = {};
export async function chargerJSON(chemin) {
  if (!memoire[chemin]) {
    memoire[chemin] = fetch(chemin).then((reponse) => {
      if (!reponse.ok) throw new Error(`Fichier introuvable : ${chemin}`);
      return reponse.json();
    });
  }
  return memoire[chemin];
}

/* ---------- Liste des écrans ---------- */
const ecrans = {
  'accueil': afficherAccueil,
  // Calendrier saisonnier désactivé pour le moment (fichiers conservés :
  // assets/js/vues/calendrier.js et data/calendrier.json). Pour le remettre,
  // réimporter afficherCalendrier et ajouter : 'calendrier': afficherCalendrier,
  'etirements': afficherEtirements,
  'dietetique': afficherDietetique,
  'saison': afficherSaison,
  'aliment': afficherAliment,
  'complement': afficherComplement,
  'menu': afficherMenu,
  'carnet': afficherCarnet,
  'contacter': afficherContacter,
  'rendez-vous': afficherRendezVous,
  'infos': afficherInfos,
  'confidentialite': () => afficherPageTexte('pages/confidentialite.md'),
  'mentions-legales': () => afficherPageTexte('pages/mentions-legales.md'),
  'journal': afficherJournal,
  'parametres': afficherParametres,
};

// Écrans qui ont des boutons à brancher après affichage
const apresAffichage = {
  'accueil': activerAccueil,
  'menu': activerMenu,
  'carnet': activerCarnet,
  'contacter': activerContacter,
  'journal': activerJournal,
  'parametres': activerParametres,
};

/* « #rendez-vous » (raccourci de l'icône de l'appli) : ouvre la page de rendez-vous du site. */
async function afficherRendezVous() {
  const liens = await chargerJSON('config/liens.json');
  setTimeout(() => { location.href = liens.rendezVous.url; }, 0);
  return `
    ${bandeau({ titre: liens.rendezVous.libelle })}
    <p>Ouverture de la page de rendez-vous…</p>
    <a class="bouton bouton-secondaire" href="${echapper(liens.rendezVous.url)}">${echapper(liens.rendezVous.libelle)}</a>`;
}

const zone = document.getElementById('contenu');

/* Les fiches sont des pages à part : en revenant à la liste, on retrouve
   l'endroit quitté (et le nutriment choisi, grâce à l'adresse de la liste). */
const ECRANS_FICHE = ['aliment', 'complement'];
let adresseListe = '';
let positionListe = 0;
let routePrecedente = '';
let adresseCourante = '';

/** Adresse de la liste d'où vient la fiche ouverte. */
export function adresseRetourDietetique(parDefaut) {
  return adresseListe || parDefaut;
}

async function afficherEcran() {
  // « #etirements/dos » → écran « etirements », paramètre « dos »
  const [nom, parametre] = location.hash.replace('#', '').split('/');
  const route = ecrans[nom] ? nom : 'accueil';
  const versFiche = ECRANS_FICHE.includes(route);
  // Listes d'où l'on ouvre une fiche : on y revient au même endroit
  const LISTES = ['dietetique', 'saison'];
  const retourDeFiche = LISTES.includes(route) && ECRANS_FICHE.includes(routePrecedente);
  if (versFiche && LISTES.includes(routePrecedente)) {
    adresseListe = adresseCourante;
    positionListe = window.scrollY;
  }
  if (!versFiche) adresseCourante = location.hash;
  routePrecedente = route;

  // Met en évidence l'onglet actif du menu
  document.querySelectorAll('.menu a[data-route]').forEach((lien) => {
    if (lien.dataset.route === route) lien.setAttribute('aria-current', 'page');
    else lien.removeAttribute('aria-current');
  });

  try {
    let html = await ecrans[route](parametre);
    if (modeRelecture) {
      html = '<div class="bandeau-relecture">Mode relecture : les contenus surlignés en jaune ne sont PAS visibles en ligne.</div>' + html;
    }
    zone.innerHTML = html;
    if (apresAffichage[route]) await apresAffichage[route](zone);
  } catch (erreur) {
    console.error(erreur);
    // Noté dans le journal technique (#journal), seulement sur ce téléphone
    const lieu = /([\w.-]+\.js):(\d+)/.exec(String(erreur?.stack || ''));
    window.JournalOsteo?.noter('ecran', `${route} : ${erreur?.message || erreur}`, lieu?.[1], lieu?.[2]);
    zone.innerHTML ='<p class="vide">Ce contenu n\'a pas pu être chargé. Vérifiez votre connexion puis réessayez.</p>';
  }
  window.scrollTo(0, retourDeFiche ? positionListe : 0);
}

/** Recopie le lien de rendez-vous de config/liens.json dans le menu. */
async function preparerMenu() {
  try {
    const liens = await chargerJSON('config/liens.json');
    document.querySelectorAll('.js-lien-rdv').forEach((a) => { a.href = liens.rendezVous.url; });
  } catch (erreur) {
    console.error(erreur); // le lien écrit dans index.html reste utilisable
  }
  // « Mon carnet » n'apparaît dans la barre du bas qu'une fois ses textes validés
  try {
    if (await carnetDisponible()) {
      const menu = await chargerJSON('data/menu-semaine.json');
      document.querySelectorAll('.js-carnet').forEach((lien) => {
        lien.querySelector('.js-carnet-libelle').textContent = menu.textesCarnet.menuBas;
        lien.hidden = false;
      });
    }
  } catch (erreur) {
    console.error(erreur);
  }
}

window.addEventListener('hashchange', () => {
  afficherEcran();
  zone.focus({ preventScroll: true }); // aide les lecteurs d'écran
});

// Apparence réglée dans Infos → Paramètres (config/apparence.json), appliquée dès le démarrage
chargerApparence();
preparerMenu();
afficherEcran();

/* ---------- Mode hors ligne et mises à jour ----------
   Quand une nouvelle version est publiée (VERSION de sw.js), le service worker la récupère
   et en prend la main ; un bandeau propose alors de recharger l'appli pour l'utiliser.
   Rien n'est envoyé ni enregistré : tout se passe dans le téléphone. */
function proposerMiseAJour() {
  if (document.querySelector('.bandeau-maj')) return;
  const bandeau = document.createElement('div');
  bandeau.className = 'bandeau-maj';
  bandeau.setAttribute('role', 'status');
  bandeau.innerHTML = `
    <p><strong>Nouvelle version disponible.</strong> Mettez à jour pour profiter des dernières nouveautés.</p>
    <div class="bandeau-maj-actions">
      <button type="button" class="bouton bouton-secondaire" data-maj="oui">Mettre à jour</button>
      <button type="button" class="lien-discret" data-maj="plus-tard">Plus tard</button>
    </div>`;
  bandeau.addEventListener('click', (evenement) => {
    const choix = evenement.target.closest('[data-maj]')?.dataset.maj;
    if (choix === 'oui') window.location.reload();
    if (choix === 'plus-tard') bandeau.remove();
  });
  document.body.append(bandeau);
}

if ('serviceWorker' in navigator) {
  // Première installation : pas de bandeau (l'appli est déjà à jour)
  const dejaControlee = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (dejaControlee) proposerMiseAJour();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then((enregistrement) => {
      // Appli restée ouverte en arrière-plan : on revérifie à chaque retour, et toutes les heures
      const verifier = () => enregistrement.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') verifier(); });
      setInterval(verifier, 60 * 60 * 1000);
    }).catch((erreur) => {
      console.error(erreur);
      window.JournalOsteo?.noter('hors-ligne', `Service worker non installé : ${erreur?.message || erreur}`, 'sw.js');
    });
  });
}
