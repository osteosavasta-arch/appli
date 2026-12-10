/* =========================================================
   Guide de première utilisation (« Découvrir l'appli »).
   Fenêtre de quelques étapes, ouverte au lancement de l'appli
   tant que la personne n'a pas coché « Ne plus afficher ce message ».
   - « Passer » ferme le guide : il reviendra au prochain lancement
     (une fois par lancement, pas à chaque changement d'écran) ;
   - la case « Ne plus afficher ce message » est gardée dans le téléphone
     (stockage local « osteo-tutoriel-masque », sans cookie, rien n'est envoyé) ;
   - Infos → « Revoir le guide de l'appli » le rouvre à tout moment
     (tout bouton data-ouvrir="tutoriel").
   Pas affiché si l'appli est ouverte sur un autre écran que l'accueil
   (raccourci de l'icône, lien direct) ni sur l'ordinateur du cabinet (localhost).
   Textes : config/tutoriel.json
   ========================================================= */

import { chargerJSON, echapper, estVisible, surOrdinateurLocal } from './app.js';

const CLE_MASQUE = 'osteo-tutoriel-masque';     // localStorage : « 1 » = ne plus afficher
const CLE_LANCEMENT = 'osteo-tutoriel-vu';      // sessionStorage : déjà proposé pendant ce lancement

function lire(stockage, cle) {
  try { return stockage.getItem(cle); } catch { return null; }
}
function ecrire(stockage, cle, valeur) {
  try {
    if (valeur === null) stockage.removeItem(cle);
    else stockage.setItem(cle, valeur);
  } catch { /* stockage indisponible : le guide reviendra, sans autre conséquence */ }
}

let panneau = null;
let guide = null;
let etape = 0;

/** Petit menu du bas redessiné dans la fenêtre, avec l'onglet de l'étape mis en valeur. */
function barreMenu(onglet) {
  const liens = [...document.querySelectorAll('.menu > a')].filter((a) => !a.hidden);
  if (!liens.length) return '';
  const cases = liens.map((a) => {
    const cle = a.classList.contains('js-lien-rdv') ? 'rendez-vous' : (a.dataset.route || '').split(' ')[0];
    const svg = a.querySelector('svg')?.outerHTML || '';
    const libelle = (a.textContent || '').trim();
    return `<span class="tuto-onglet${cle === onglet ? ' tuto-onglet-actif' : ''}">${svg}${echapper(libelle)}</span>`;
  }).join('');
  return `<div class="tuto-barre" aria-hidden="true">${cases}</div>`;
}

function afficherEtape() {
  const e = guide.etapes[etape];
  const derniere = etape === guide.etapes.length - 1;
  const b = guide.boutons;
  panneau.querySelector('.tuto-corps').innerHTML = `
    <p class="tuto-compteur">Étape ${etape + 1} sur ${guide.etapes.length}</p>
    <h3 class="tuto-titre" tabindex="-1">${echapper(e.titre)}</h3>
    <p>${echapper(e.texte)}</p>
    ${e.onglet ? barreMenu(e.onglet) : ''}
    <div class="tuto-points" aria-hidden="true">
      ${guide.etapes.map((_, i) => `<span${i === etape ? ' class="tuto-point-actif"' : ''}></span>`).join('')}
    </div>`;
  panneau.querySelector('[data-tuto="precedent"]').hidden = etape === 0;
  const suivant = panneau.querySelector('[data-tuto="suivant"]');
  suivant.textContent = derniere ? b.terminer : b.suivant;
  panneau.querySelector('[data-tuto="passer"]').hidden = derniere;
}

async function creerPanneau() {
  const b = guide.boutons;
  panneau = document.createElement('dialog');
  panneau.className = 'panneau panneau-tuto';
  panneau.setAttribute('aria-labelledby', 'titre-tuto');
  panneau.innerHTML = `
    <div class="panneau-entete">
      <h2 id="titre-tuto">${echapper(guide.titre)}</h2>
      <button type="button" class="lien-discret" data-tuto="passer">${echapper(b.passer)}</button>
    </div>
    <div class="tuto-corps" aria-live="polite"></div>
    <div class="duo-boutons tuto-navigation">
      <button type="button" class="bouton bouton-contour" data-tuto="precedent">${echapper(b.precedent)}</button>
      <button type="button" class="bouton bouton-secondaire" data-tuto="suivant" autofocus>${echapper(b.suivant)}</button>
    </div>
    <label class="param-case tuto-case"><input type="checkbox" data-tuto-masquer>
      <span>${echapper(b.nePlusAfficher)}</span></label>`;
  document.body.appendChild(panneau);

  const fermer = () => {
    ecrire(localStorage, CLE_MASQUE, panneau.querySelector('[data-tuto-masquer]').checked ? '1' : null);
    panneau.close();
  };

  panneau.addEventListener('click', (evenement) => {
    const action = evenement.target.closest('[data-tuto]')?.dataset.tuto;
    if (action === 'passer') fermer();
    else if (action === 'precedent' && etape > 0) { etape -= 1; afficherEtape(); }
    else if (action === 'suivant') {
      if (etape === guide.etapes.length - 1) { fermer(); return; }
      etape += 1;
      afficherEtape();
    } else return;
    panneau.querySelector('.tuto-titre')?.focus({ preventScroll: true });
  });
  // Touche Échap / geste retour : même effet que « Passer » (la case est respectée)
  panneau.addEventListener('cancel', (evenement) => { evenement.preventDefault(); fermer(); });
}

/** Ouvre le guide à la première étape. */
export async function ouvrirTutoriel() {
  if (!guide) {
    const g = await chargerJSON('config/tutoriel.json');
    if (!estVisible(g) || !Array.isArray(g.etapes) || !g.etapes.length) return;
    guide = g;
  }
  if (!panneau) await creerPanneau();
  if (panneau.open) return;
  etape = 0;
  panneau.querySelector('[data-tuto-masquer]').checked = lire(localStorage, CLE_MASQUE) === '1';
  afficherEtape();
  panneau.showModal();
}

/** Lien « Revoir le guide » (écran Infos) ; vide si le guide n'est pas validé. */
export async function lienRevoirTutoriel() {
  try {
    const g = await chargerJSON('config/tutoriel.json');
    if (!estVisible(g)) return '';
    return `<button type="button" class="bouton bouton-contour" data-ouvrir="tutoriel">${echapper(g.boutons.revoir)}</button>`;
  } catch { return ''; }
}

/** Au lancement : propose le guide, une fois par lancement, sauf si « Ne plus afficher » est coché. */
export function proposerTutoriel() {
  if (surOrdinateurLocal && !new URLSearchParams(location.search).has('tutoriel')) return;
  if (lire(localStorage, CLE_MASQUE) === '1' || lire(sessionStorage, CLE_LANCEMENT)) return;
  const nom = location.hash.replace('#', '').split('/')[0];
  if (nom && nom !== 'accueil') return; // ouvert sur un écran précis : on ne gêne pas
  ecrire(sessionStorage, CLE_LANCEMENT, '1');
  // Laisse l'accueil s'afficher d'abord ; pas par-dessus une autre fenêtre déjà ouverte
  setTimeout(() => {
    if (document.querySelector('dialog[open]')) return;
    ouvrirTutoriel().catch((erreur) => console.error(erreur));
  }, 600);
}

// Tout bouton data-ouvrir="tutoriel" ouvre le guide
document.addEventListener('click', (evenement) => {
  if (!evenement.target.closest('[data-ouvrir="tutoriel"]')) return;
  evenement.preventDefault();
  ouvrirTutoriel().catch((erreur) => console.error(erreur));
});
