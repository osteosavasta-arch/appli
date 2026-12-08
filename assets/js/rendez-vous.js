/* =========================================================
   « Mon rendez-vous » : le patient note le rendez-vous pris sur Doctolib.
   Doctolib n'offre pas d'accès aux rendez-vous et l'appli n'a pas de serveur :
   c'est donc le patient qui saisit le jour et l'heure, au plus simple.

   - Au retour de « Prendre rendez-vous », l'appli demande
     « Vous avez pris rendez-vous ? » (pendant quelques heures, une fois).
   - Rendez-vous noté : un onglet « Mon RDV » apparaît dans le menu,
     et l'onglet « Rendez-vous » devient « Nouveau RDV » (vers Doctolib).
   - « Ajouter à mon agenda » crée un fichier .ics avec une alerte la veille :
     c'est l'agenda du téléphone qui prévient, même appli fermée.
   - Une fois le rendez-vous passé, il est effacé tout seul.
   - Tout reste dans le téléphone (localStorage). Seuls des compteurs
     anonymes « rdv-enregistre » et « rdv-agenda » sont envoyés, sans la date.
   Réglages et textes : config/rendez-vous.json
   ========================================================= */

import { chargerJSON, echapper, estVisible, bandeau } from './app.js';
import { texteIcs, replier, telechargerIcs } from './rappel.js';
import { compter } from './statistiques.js';
import { icone } from './icones.js';

const CLE_RDV = 'osteo-savasta-prochain-rdv';
const CLE_RETOUR = 'osteo-savasta-retour-prise-rdv'; // heure à laquelle « Prendre rendez-vous » a été touché
const UN_AN_MS = 366 * 24 * 3600 * 1000;

/* ---------- Stockage (protégé : peut être bloqué par le navigateur) ---------- */
function lire(cle) {
  try { return localStorage.getItem(cle); } catch (e) { return null; }
}
function ecrire(cle, valeur) {
  try {
    if (valeur === null) localStorage.removeItem(cle);
    else localStorage.setItem(cle, valeur);
  } catch (e) { /* ignoré */ }
}

/* ---------- Calculs (sans affichage, testables) ---------- */
const formatValide = (rdv) => Boolean(rdv) && /^\d{4}-\d{2}-\d{2}$/.test(rdv.date || '') && /^\d{2}:\d{2}$/.test(rdv.heure || '');

/** { date: 'AAAA-MM-JJ', heure: 'HH:MM' } → Date à l'heure locale du téléphone. */
export function debutRdv(rdv) {
  const [a, m, j] = rdv.date.split('-').map(Number);
  const [h, mi] = rdv.heure.split(':').map(Number);
  return new Date(a, m - 1, j, h, mi);
}

/** Vérifie la saisie. '' si correcte, sinon 'incomplet', 'passe' ou 'lointain'. */
export function verifierRdv(rdv, maintenant = new Date()) {
  if (!formatValide(rdv)) return 'incomplet';
  const debut = debutRdv(rdv);
  if (Number.isNaN(debut.getTime())) return 'incomplet';
  if (debut <= maintenant) return 'passe';
  if (debut - maintenant > UN_AN_MS) return 'lointain';
  return '';
}

/** Le rendez-vous est terminé (début + durée dépassés) : on peut l'oublier. */
export function rdvTermine(rdv, dureeMinutes, maintenant = new Date()) {
  return debutRdv(rdv).getTime() + dureeMinutes * 60000 <= maintenant.getTime();
}

/** Écart en jours du calendrier : 0 aujourd'hui, 1 demain… */
export function joursAvant(rdv, maintenant = new Date()) {
  const debut = debutRdv(rdv);
  const jourRdv = Date.UTC(debut.getFullYear(), debut.getMonth(), debut.getDate());
  const jourCourant = Date.UTC(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
  return Math.round((jourRdv - jourCourant) / 86400000);
}

/** « mardi 15 décembre à 14 h 30 » (année ajoutée si ce n'est pas l'année en cours). */
export function rdvEnClair(rdv, maintenant = new Date()) {
  const debut = debutRdv(rdv);
  const options = { weekday: 'long', day: 'numeric', month: 'long' };
  if (debut.getFullYear() !== maintenant.getFullYear()) options.year = 'numeric';
  const jour = debut.toLocaleDateString('fr-FR', options).replace(/^(\S+) 1 /, '$1 1er ');
  const minutes = debut.getMinutes();
  // Espaces insécables : « 14 h 30 » ne se coupe pas en fin de ligne
  return `${jour} à ${debut.getHours()}\u00a0h${minutes ? `\u00a0${String(minutes).padStart(2, '0')}` : ''}`;
}

/* ---------- Fichier .ics ---------- */
// Heure UTC (suffixe Z) : l'agenda l'affiche à la bonne heure locale, été comme hiver.
const enUtc = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');

export function creerIcsRdv(rdv, reglages, adresse, maintenant = new Date()) {
  const debut = debutRdv(rdv);
  const fin = new Date(debut.getTime() + reglages.dureeMinutes * 60000);
  const alertes = (reglages.alertes || []).filter((a) => /^-P(\d+D|T\d+[HM])$/.test(a));
  const lignes = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Osteo Savasta//Appli//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:rdv-${enUtc(debut)}@osteo-savasta.fr`, // même rendez-vous → même événement (pas de doublon)
    `DTSTAMP:${enUtc(maintenant)}`,
    `DTSTART:${enUtc(debut)}`,
    `DTEND:${enUtc(fin)}`,
    `SUMMARY:${texteIcs(reglages.evenement.titre)}`,
    `DESCRIPTION:${texteIcs(reglages.evenement.description)}`,
    ...(adresse ? [`LOCATION:${texteIcs(adresse)}`] : []),
    ...alertes.flatMap((declencheur) => [
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${texteIcs(reglages.evenement.rappel)}`,
      `TRIGGER:${declencheur}`, 'END:VALARM',
    ]),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lignes.map(replier).join('\r\n') + '\r\n';
}

/* ---------- Rendez-vous enregistré ---------- */
let reglagesCharges = null;
async function reglages() {
  if (!reglagesCharges) reglagesCharges = await chargerJSON('config/rendez-vous.json');
  return reglagesCharges;
}

/** Le rendez-vous noté, ou null. Un rendez-vous passé est effacé ici. */
function lireRdv(dureeMinutes) {
  let rdv = null;
  try { rdv = JSON.parse(lire(CLE_RDV)); } catch (e) { rdv = null; }
  if (!formatValide(rdv)) return null;
  if (rdvTermine(rdv, dureeMinutes)) { ecrire(CLE_RDV, null); return null; }
  return rdv;
}

/** Fonction active (statut « validee ») et rendez-vous noté : sinon null. */
export async function rdvEnregistre() {
  try {
    const r = await reglages();
    return estVisible(r) ? lireRdv(r.dureeMinutes) : null;
  } catch (e) { return null; }
}

/* ---------- Menu du bas ---------- */
/** Onglet « Mon RDV » visible seulement si un rendez-vous est noté ; « Rendez-vous » devient « Nouveau RDV ». */
export async function majMenuRdv() {
  let r;
  try { r = await reglages(); } catch (e) { return; }
  const rdv = estVisible(r) ? lireRdv(r.dureeMinutes) : null;
  document.querySelectorAll('.js-onglet-mon-rdv').forEach((a) => {
    a.hidden = !rdv;
    const libelle = a.querySelector('.js-libelle');
    if (libelle) libelle.textContent = r.menu.ongletMonRdv;
  });
  document.querySelectorAll('.js-lien-rdv .js-libelle').forEach((span) => {
    if (!span.dataset.origine) span.dataset.origine = span.textContent;
    span.textContent = rdv ? r.menu.ongletNouveauRdv : span.dataset.origine;
  });
}

/* ---------- Accueil ---------- */
/** Ligne sous « Prendre rendez-vous » : le rendez-vous noté, ou l'invitation à le noter. */
export async function ligneAccueilRdv() {
  const r = await reglages();
  if (!estVisible(r)) return '';
  const rdv = lireRdv(r.dureeMinutes);
  if (!rdv) {
    return `<a class="rdv-accueil" href="#mon-rdv/noter">${icone('agenda', 'icone-petite')}<span>${echapper(r.accueil.lienNoter)}</span><span aria-hidden="true">›</span></a>`;
  }
  const ecart = joursAvant(rdv);
  const modele = ecart === 0 ? r.textes.aujourdhui : ecart === 1 ? r.textes.demain : r.textes.prochainRdv;
  return `<a class="rdv-accueil rdv-accueil-note${ecart <= 1 ? ' rdv-proche' : ''}" href="#mon-rdv">${icone('agenda', 'icone-petite')}<span>${avecDate(modele, rdvEnClair(rdv))}</span><span aria-hidden="true">›</span></a>`;
}

/** Libellé du bouton de l'accueil : « Prendre un nouveau rendez-vous » si un RDV est noté. */
export async function libelleBoutonRdv(parDefaut) {
  const rdv = await rdvEnregistre();
  if (!rdv) return parDefaut;
  return (await reglages()).accueil.boutonNouveauRdv;
}

/* ---------- Écran « Mon rendez-vous » (#mon-rdv) ---------- */
let etat = { modifier: false, saisie: null, erreur: '' };

function avecDate(modele, texteDate) {
  return String(modele).split('{date}').map(echapper).join(`<strong>${echapper(texteDate)}</strong>`);
}

function aujourdhuiIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function htmlFormulaire(t, valeur, rdvExistant) {
  const v = valeur || {};
  return `
    <p class="rappel-aide">${echapper(t.aide)}</p>
    <div class="rdv-champs">
      <label>${echapper(t.libelleDate)}<input type="date" name="date" min="${aujourdhuiIso()}" value="${echapper(v.date || '')}"></label>
      <label>${echapper(t.libelleHeure)}<input type="time" name="heure" step="300" value="${echapper(v.heure || '')}"></label>
    </div>
    ${etat.erreur ? `<p class="rappel-erreur" role="alert">${echapper(etat.erreur)}</p>` : ''}
    <button type="button" class="bouton bouton-secondaire" data-rdv="enregistrer">${echapper(t.boutonEnregistrer)}</button>
    ${rdvExistant ? `<button type="button" class="lien-discret" data-rdv="annuler">${echapper(t.lienAnnuler)}</button>` : ''}`;
}

function htmlRdv(t, rdv) {
  const ecart = joursAvant(rdv);
  const modele = ecart === 0 ? t.aujourdhui : ecart === 1 ? t.demain : t.prochainRdv;
  return `
    <p class="rappel-resultat${ecart <= 1 ? ' rdv-proche' : ''}">${avecDate(modele, rdvEnClair(rdv))}</p>
    ${ecart >= 1 ? `
    <button type="button" class="bouton bouton-secondaire rappel-rdv" data-rdv="agenda">${icone('agenda', 'icone-petite')}${echapper(t.boutonAgenda)}</button>
    <p class="rappel-aide">${echapper(t.aideAgenda)}</p>` : ''}
    <div class="rappel-actions">
      <button type="button" class="lien-discret" data-rdv="modifier">${echapper(t.boutonModifier)}</button>
      <button type="button" class="lien-discret" data-rdv="effacer">${echapper(t.boutonEffacer)}</button>
    </div>`;
}

function contenuCarte(r) {
  const rdv = lireRdv(r.dureeMinutes);
  if (rdv && !etat.modifier) return htmlRdv(r.textes, rdv);
  return htmlFormulaire(r.textes, etat.saisie || rdv, Boolean(rdv));
}

export async function afficherMonRdv() {
  const [r, liens] = await Promise.all([reglages(), chargerJSON('config/liens.json')]);
  if (!estVisible(r)) return '<p class="vide">Cette page n\'est pas disponible.</p>';
  etat = { modifier: false, saisie: null, erreur: '' };
  const t = r.textes;
  const rdv = lireRdv(r.dureeMinutes);
  return `
    ${bandeau({ titre: t.titreEcran })}
    <section class="carte rappel rdv" id="bloc-rdv" aria-live="polite">${contenuCarte(r)}</section>
    <div class="rdv-nouveau" ${rdv ? '' : 'hidden'}>
      <a class="bouton bouton-contour" href="${echapper(liens.rendezVous.url)}" target="_blank" rel="noopener">${icone('agenda', 'icone-petite')}${echapper(t.boutonNouveauRdv)}</a>
      <p class="rappel-aide">${echapper(t.aideNouveauRdv)}</p>
    </div>`;
}

export async function activerMonRdv(zone) {
  const bloc = zone.querySelector('#bloc-rdv');
  if (!bloc) return;
  const [r, cabinet] = await Promise.all([reglages(), chargerJSON('config/cabinet.json')]);
  const t = r.textes;
  const erreurs = { incomplet: t.erreurIncomplet, passe: t.erreurPasse, lointain: t.erreurLointain };
  const reafficher = () => {
    bloc.innerHTML = contenuCarte(r);
    const rdv = lireRdv(r.dureeMinutes);
    const nouveau = zone.querySelector('.rdv-nouveau');
    if (nouveau) nouveau.hidden = !rdv;
    majMenuRdv();
  };
  // Arrivée depuis « Vous avez pris rendez-vous ? » ou l'accueil : le champ Jour est prêt
  if (location.hash.startsWith('#mon-rdv/noter')) bloc.querySelector('[name="date"]')?.focus();

  bloc.addEventListener('click', (evenement) => {
    const action = evenement.target.closest('[data-rdv]')?.dataset.rdv;
    if (!action) return;
    if (action === 'enregistrer') {
      const saisie = { date: bloc.querySelector('[name="date"]').value, heure: bloc.querySelector('[name="heure"]').value };
      const probleme = verifierRdv(saisie);
      if (probleme) {
        etat.saisie = saisie;
        etat.erreur = erreurs[probleme];
      } else {
        ecrire(CLE_RDV, JSON.stringify(saisie));
        ecrire(CLE_RETOUR, null);
        etat = { modifier: false, saisie: null, erreur: '' };
        compter('rdv-enregistre');
      }
    } else if (action === 'agenda') {
      const rdv = lireRdv(r.dureeMinutes);
      if (rdv) telechargerIcs(creerIcsRdv(rdv, r, cabinet.adresse), r.evenement.nomFichier);
      compter('rdv-agenda');
      return;
    } else if (action === 'modifier') {
      etat = { modifier: true, saisie: null, erreur: '' };
    } else if (action === 'annuler') {
      etat = { modifier: false, saisie: null, erreur: '' };
    } else if (action === 'effacer') {
      ecrire(CLE_RDV, null);
      etat = { modifier: false, saisie: null, erreur: '' };
    }
    reafficher();
    if (action === 'modifier') bloc.querySelector('[name="date"]')?.focus();
  });
}

/* ---------- « Vous avez pris rendez-vous ? » au retour de Doctolib ---------- */
async function poserQuestionRetour() {
  if (document.querySelector('.bandeau-rdv') || location.hash.startsWith('#mon-rdv')) return;
  const moment = Number(lire(CLE_RETOUR));
  if (!moment) return;
  let r;
  try { r = await reglages(); } catch (e) { return; }
  if (!estVisible(r)) return;
  const age = Date.now() - moment;
  // Trop ancien, ou à peine parti (la page Doctolib n'a pas encore eu le temps de s'ouvrir)
  if (age > r.heuresQuestionRetour * 3600000 || age < 0) { ecrire(CLE_RETOUR, null); return; }
  if (age < 20000) return;
  if (lireRdv(r.dureeMinutes)) { ecrire(CLE_RETOUR, null); return; }

  const q = r.question;
  const encart = document.createElement('div');
  encart.className = 'bandeau-maj bandeau-rdv';
  encart.setAttribute('role', 'status');
  encart.innerHTML = `
    <p>${echapper(q.texte)}</p>
    <div class="bandeau-maj-actions">
      <a class="bouton bouton-secondaire" href="#mon-rdv/noter" data-question-rdv="oui">${echapper(q.boutonOui)}</a>
      <button type="button" class="lien-discret" data-question-rdv="non">${echapper(q.boutonNon)}</button>
    </div>`;
  encart.addEventListener('click', (evenement) => {
    if (!evenement.target.closest('[data-question-rdv]')) return;
    ecrire(CLE_RETOUR, null); // la question n'est posée qu'une fois
    encart.remove();
  });
  document.body.append(encart);
}

/** À appeler une fois au démarrage (après le chargement de app.js). */
/** « Prendre rendez-vous » touché : on note seulement l'heure, pour la question au retour. */
export function noterDepartPriseRdv() {
  ecrire(CLE_RETOUR, String(Date.now()));
}

export function initialiserRendezVous() {
  document.addEventListener('click', (evenement) => {
    const lien = evenement.target.closest('a[href]');
    if (lien && lien.getAttribute('href').includes('prendre-rendez-vous')) noterDepartPriseRdv();
  }, true);
  // Retour dans l'appli (appli installée : le site s'ouvre à côté, l'appli reste ouverte)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { poserQuestionRetour(); majMenuRdv(); }
  });
  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#mon-rdv')) document.querySelector('.bandeau-rdv')?.remove();
  });
  majMenuRdv();
  poserQuestionRetour();
}
