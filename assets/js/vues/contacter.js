/* =========================================================
   Écran « Contacter le cabinet » (#contacter, #contacter/venir).
   - cabinet ouvert ou fermé (horaires de config/contact.json, heure de la France) ;
   - une tuile par canal : téléphone, SMS, WhatsApp Business, e-mail ;
   - « Revoir » : SMS et WhatsApp ouvrent la conversation avec le cabinet dans l'appli
     du téléphone (avec tout l'historique) ; pour les appels et les e-mails, le navigateur
     n'y a pas accès : l'appli montre ceux passés depuis l'appli (journal local) ;
   - motifs de message préremplis, « Je suis en retard », itinéraire, fiche contact,
     « Préparer ma première séance ».
   Rien n'est envoyé : le journal des échanges reste dans le téléphone
   (stockage local « osteo-savasta-echanges »), déclaré dans pages/confidentialite.md.
   Textes : config/contact.json ; numéros et e-mail : config/liens.json.
   ========================================================= */

import { chargerJSON, estVisible, marqueRelecture, echapper, bandeau } from '../app.js';
import { icone } from '../icones.js';

const CLE_ECHANGES = 'osteo-savasta-echanges';
const MAX_ECHANGES = 30;
const ICONES_CANAUX = { appel: 'telephone', sms: 'message', whatsapp: 'bulle', email: 'enveloppe' };
const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
// « vendredi 4 décembre à 14 h 27 »
const DATE_ECHANGE = { format: (date) => FORMAT_DATE.format(date).replace(/(\d{2}):(\d{2})/, '$1 h $2') };

let ancre = '';          // « venir » : on descend jusqu'au bloc itinéraire
let motifChoisi = null;  // index du motif choisi
let minutesRetard = 10;

/* ---------- Journal des échanges (stockage local) ---------- */
export function lireEchanges() {
  try {
    const liste = JSON.parse(localStorage.getItem(CLE_ECHANGES));
    return Array.isArray(liste) ? liste : [];
  } catch (erreur) {
    return [];
  }
}

function ecrireEchanges(liste) {
  try {
    if (liste.length) localStorage.setItem(CLE_ECHANGES, JSON.stringify(liste.slice(0, MAX_ECHANGES)));
    else localStorage.removeItem(CLE_ECHANGES);
  } catch (erreur) {
    window.JournalOsteo?.noter('stockage', `Échange non enregistré : ${erreur?.message || erreur}`, 'contacter.js');
  }
}

function noterEchange(canal, motif) {
  const liste = lireEchanges();
  liste.unshift({ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, canal, date: new Date().toISOString(), motif: motif || '', note: '' });
  ecrireEchanges(liste);
}

/* ---------- Ouvert ou fermé (heure de la France) ---------- */
function heureFrance(maintenant = new Date()) {
  const texte = maintenant.toLocaleString('en-US', { timeZone: 'Europe/Paris' });
  const d = new Date(texte);
  return Number.isNaN(d.getTime()) ? maintenant : d;
}

export function cabinetOuvert(h, maintenant = new Date()) {
  const d = heureFrance(maintenant);
  const jour = d.getDay() === 0 ? 7 : d.getDay();
  const minutes = d.getHours() * 60 + d.getMinutes();
  const enMinutes = (hhmm) => { const [a, b] = String(hhmm).split(':').map(Number); return a * 60 + (b || 0); };
  return (h.jours || []).includes(jour) && minutes >= enMinutes(h.ouverture) && minutes < enMinutes(h.fermeture);
}

/* ---------- Liens ---------- */
function liensCanaux(liens, contact) {
  const numero = liens.telephone.lien.replace(/^tel:/, '');
  const motif = motifChoisi !== null && estVisible(contact.motifs) ? contact.motifs.liste[motifChoisi] : null;
  const message = motif ? motif.message : liens.renseignements.whatsapp.message;
  const objet = motif ? motif.objet : liens.renseignements.email.objet;
  return {
    numero,
    appel: liens.telephone.lien,
    sms: `sms:${numero}?&body=${encodeURIComponent(message)}`,
    smsConversation: `sms:${numero}`,
    whatsapp: `${liens.renseignements.whatsapp.url}?text=${encodeURIComponent(message)}`,
    whatsappConversation: liens.renseignements.whatsapp.url,
    objet,
    message,
    motif: motif ? motif.libelle : '',
  };
}

function lienRetard(liens, contact, canal) {
  const message = contact.retard.message.replace('{minutes}', minutesRetard);
  const numero = liens.telephone.lien.replace(/^tel:/, '');
  return canal === 'sms'
    ? `sms:${numero}?&body=${encodeURIComponent(message)}`
    : `${liens.renseignements.whatsapp.url}?text=${encodeURIComponent(message)}`;
}

/* ---------- Affichage ---------- */
function htmlDernier(canal) {
  const dernier = lireEchanges().find((e) => e.canal === canal);
  return dernier ? `Dernier échange depuis l'appli : ${echapper(DATE_ECHANGE.format(new Date(dernier.date)))}` : '';
}

function htmlListeCanal(canal, contact) {
  const echanges = lireEchanges().filter((e) => e.canal === canal);
  return `
    <p class="menu-aide">${echapper(contact.journal.aideRevoir)}</p>
    ${echanges.length
      ? `<ul class="contact-revoir-liste">${echanges.map((e) => `<li>${echapper(DATE_ECHANGE.format(new Date(e.date)))}${e.motif ? ` · ${echapper(e.motif)}` : ''}${e.note ? `<br><small>${echapper(e.note)}</small>` : ''}</li>`).join('')}</ul>`
      : `<p class="vide">${echapper(contact.journal.vide)}</p>`}`;
}

function htmlTuile(canal, contact, l) {
  const c = contact.canaux[canal];
  let action;
  let revoir;
  if (canal === 'appel') {
    action = `<a class="bouton bouton-secondaire" href="${echapper(l.appel)}" data-noter="appel">${echapper(c.action)}</a>`;
  } else if (canal === 'sms') {
    action = `<a class="bouton bouton-secondaire" href="${echapper(l.sms)}" data-noter="sms" data-lien="sms">${echapper(c.action)}</a>`;
    revoir = `<a class="bouton bouton-contour" href="${echapper(l.smsConversation)}">${echapper(c.revoir)}</a>`;
  } else if (canal === 'whatsapp') {
    action = `<a class="bouton bouton-secondaire" href="${echapper(l.whatsapp)}" target="_blank" rel="noopener" data-noter="whatsapp" data-lien="whatsapp">${echapper(c.action)}</a>`;
    revoir = `<a class="bouton bouton-contour" href="${echapper(l.whatsappConversation)}" target="_blank" rel="noopener">${echapper(c.revoir)}</a>`;
  } else {
    action = `<button type="button" class="bouton bouton-secondaire" data-email>${echapper(c.action)}</button>`;
  }
  if (!revoir) {
    revoir = `<button type="button" class="bouton bouton-contour" data-revoir="${canal}" aria-expanded="false" aria-controls="revoir-${canal}">${echapper(c.revoir)}</button>`;
  }
  return `
    <li class="carte contact-canal">
      <h2 class="contact-canal-titre">${icone(ICONES_CANAUX[canal])}${echapper(c.titre)}</h2>
      ${canal === 'appel' ? `<p class="contact-numero">${echapper(contact._affichage)}</p>` : ''}
      <p class="contact-dernier" data-dernier="${canal}">${htmlDernier(canal)}</p>
      <div class="duo-boutons">${action}${revoir}</div>
      ${revoir.startsWith('<button') ? `<div class="contact-revoir" id="revoir-${canal}" hidden></div>` : ''}
    </li>`;
}

function htmlJournal(contact) {
  const echanges = lireEchanges();
  const titres = Object.fromEntries(Object.entries(contact.canaux).map(([cle, c]) => [cle, c.titre]));
  const liste = echanges.length
    ? `<ul class="contact-journal">${echanges.map((e) => `
        <li>
          <p class="contact-journal-entete">${icone(ICONES_CANAUX[e.canal] || 'bulle', 'icone-petite')}<strong>${echapper(titres[e.canal] || e.canal)}</strong>
            <span>${echapper(DATE_ECHANGE.format(new Date(e.date)))}${e.motif ? ` · ${echapper(e.motif)}` : ''}</span></p>
          <label class="contact-note">Note
            <textarea rows="2" data-note="${echapper(e.id)}" placeholder="Ce qui a été convenu, une date à retenir…">${echapper(e.note)}</textarea>
          </label>
          <button type="button" class="lien-discret" data-supprimer-echange="${echapper(e.id)}">Supprimer</button>
        </li>`).join('')}</ul>
       <button type="button" class="bouton bouton-contour" data-effacer-echanges>Tout effacer</button>`
    : `<p class="vide">${echapper(contact.journal.vide)}</p>`;
  return `
    <h2>${echapper(contact.journal.titre)}</h2>
    <p class="menu-aide">${echapper(contact.journal.aide)}</p>
    ${liste}`;
}

/** Écran complet ; sur l'accueil, appelé avec { avecBandeau: false } sous la photo et le nom du cabinet. */
export async function afficherContacter(parametre, { avecBandeau = true } = {}) {
  ancre = parametre || '';
  const [contact, liens, cabinet] = await Promise.all([
    chargerJSON('config/contact.json'),
    chargerJSON('config/liens.json'),
    chargerJSON('config/cabinet.json'),
  ]);
  contact._affichage = liens.telephone.affichage;
  if (!estVisible(contact.motifs)) motifChoisi = null;
  const l = liensCanaux(liens, contact);
  const h = contact.horaires;
  const ouvert = cabinetOuvert(h);
  const horairesTexte = cabinet.infosPratiques?.horaires || '';

  // Motifs préremplis
  let motifs = '';
  if (estVisible(contact.motifs)) {
    const m = marqueRelecture(contact.motifs);
    motifs = `
      <fieldset class="menu-groupe contact-motifs${m.classe}">
        ${m.etiquette}
        <legend>${echapper(contact.motifs.titre)}</legend>
        <p class="menu-aide">${echapper(contact.motifs.aide)}</p>
        <div class="menu-choix">
          ${contact.motifs.liste.map((motif, i) => `<button type="button" class="menu-aliment" data-motif="${i}" aria-pressed="${motifChoisi === i}">${echapper(motif.libelle)}</button>`).join('')}
        </div>
      </fieldset>`;
  }

  // Je suis en retard
  let retard = '';
  if (estVisible(contact.retard)) {
    const m = marqueRelecture(contact.retard);
    retard = `
      <div class="contact-retard${m.classe}">
        ${m.etiquette}
        <button type="button" class="bouton bouton-contour" data-retard aria-expanded="false" aria-controls="contact-retard-choix">${icone('horloge', 'icone-petite')}${echapper(contact.retard.bouton)}</button>
        <div class="carte" id="contact-retard-choix" hidden>
          <h2 class="carte-titre">${echapper(contact.retard.titre)}</h2>
          <div class="menu-choix contact-minutes">
            ${contact.retard.minutes.map((n) => `<button type="button" class="menu-aliment" data-minutes="${n}" aria-pressed="${n === minutesRetard}">${n} minutes</button>`).join('')}
          </div>
          <div class="duo-boutons">
            <a class="bouton bouton-secondaire" href="${echapper(lienRetard(liens, contact, 'whatsapp'))}" target="_blank" rel="noopener" data-noter="whatsapp" data-retard-lien="whatsapp">WhatsApp</a>
            <a class="bouton bouton-secondaire" href="${echapper(lienRetard(liens, contact, 'sms'))}" data-noter="sms" data-retard-lien="sms">SMS</a>
          </div>
        </div>
      </div>`;
  }

  // Première séance
  let premiere = '';
  if (estVisible(contact.premiereSeance)) {
    const m = marqueRelecture(contact.premiereSeance);
    premiere = `
      <div class="carte${m.classe}" id="premiere-seance">
        ${m.etiquette}
        <h2 class="carte-titre">${echapper(contact.premiereSeance.titre)}</h2>
        <ul class="contact-points">${contact.premiereSeance.points.map((p) => `<li>${echapper(p)}</li>`).join('')}</ul>
      </div>`;
  }

  // Itinéraire (Google Maps, l'application si elle est installée)
  const destination = cabinet.rechercheGoogleMaps || cabinet.adresse || '';
  const urlItineraire = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
  const acces = cabinet.infosPratiques?.stationnement || '';

  return `
    <div class="contact-ecran">
      ${avecBandeau ? bandeau({ titre: contact.titre }) : ''}

      <p class="contact-statut ${ouvert ? 'contact-ouvert' : 'contact-ferme'}" role="status">
        <span class="contact-pastille" aria-hidden="true"></span><strong>${echapper(ouvert ? h.ouvert : h.ferme)}</strong>
      </p>
      ${horairesTexte ? `<p class="contact-horaires">${echapper(horairesTexte)}</p>` : ''}
      <a class="bouton bouton-secondaire" href="${echapper(liens.rendezVous.url)}" target="_blank" rel="noopener">${icone('agenda', 'icone-petite')}${echapper(liens.rendezVous.libelle)}</a>
      <p class="contact-mention-rdv">${echapper(h.mentionRendezVous)}</p>

      ${retard}

      <div class="carte" id="venir">
        <h2 class="carte-titre">${icone('epingle', 'icone-petite')}${echapper(contact.itineraire.titre)}</h2>
        ${cabinet.adresse ? `<p>${echapper(cabinet.adresse)}</p>` : ''}
        ${acces ? `<p class="menu-aide">${echapper(acces)}</p>` : ''}
        <a class="bouton bouton-contour" href="${echapper(urlItineraire)}" target="_blank" rel="noopener">${echapper(contact.itineraire.bouton)}</a>
      </div>

      ${motifs}

      <ul class="contact-canaux">
        ${['appel', 'sms', 'whatsapp', 'email'].map((canal) => htmlTuile(canal, contact, l)).join('')}
      </ul>
      <p class="panneau-mention">${echapper(contact.mention)}</p>

      <section class="contact-journal-bloc" id="contact-journal">${htmlJournal(contact)}</section>

      ${premiere}

      <div class="carte">
        <h2 class="carte-titre">${icone('fiche', 'icone-petite')}${echapper(contact.fiche.titre)}</h2>
        <p>${echapper(contact.fiche.texte)}</p>
        <a class="bouton bouton-contour" href="${echapper(contact.fiche.fichier)}">Enregistrer le contact</a>
      </div>
    </div>`;
}

/* ---------- Boutons ---------- */
export async function activerContacter(zone) {
  const ecran = zone.querySelector('.contact-ecran');
  if (!ecran) return;
  const [contact, liens] = await Promise.all([chargerJSON('config/contact.json'), chargerJSON('config/liens.json')]);
  contact._affichage = liens.telephone.affichage;

  const rafraichir = () => {
    ecran.querySelectorAll('[data-dernier]').forEach((p) => { p.innerHTML = htmlDernier(p.dataset.dernier); });
    ecran.querySelector('#contact-journal').innerHTML = htmlJournal(contact);
    ecran.querySelectorAll('.contact-revoir:not([hidden])').forEach((bloc) => {
      bloc.innerHTML = htmlListeCanal(bloc.id.replace('revoir-', ''), contact);
    });
  };

  const majLiens = () => {
    const l = liensCanaux(liens, contact);
    ecran.querySelector('[data-lien="sms"]').href = l.sms;
    ecran.querySelector('[data-lien="whatsapp"]').href = l.whatsapp;
    ecran.querySelectorAll('[data-retard-lien]').forEach((a) => { a.href = lienRetard(liens, contact, a.dataset.retardLien); });
  };

  ecran.addEventListener('click', (evenement) => {
    const cible = evenement.target;

    const motif = cible.closest('[data-motif]');
    if (motif) {
      const i = Number(motif.dataset.motif);
      motifChoisi = motifChoisi === i ? null : i;
      ecran.querySelectorAll('[data-motif]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.motif) === motifChoisi)));
      majLiens();
      return;
    }

    const minutes = cible.closest('[data-minutes]');
    if (minutes) {
      minutesRetard = Number(minutes.dataset.minutes);
      ecran.querySelectorAll('[data-minutes]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.minutes) === minutesRetard)));
      majLiens();
      return;
    }

    const retard = cible.closest('[data-retard]');
    if (retard) {
      const bloc = ecran.querySelector('#contact-retard-choix');
      bloc.hidden = !bloc.hidden;
      retard.setAttribute('aria-expanded', String(!bloc.hidden));
      return;
    }

    const revoir = cible.closest('[data-revoir]');
    if (revoir) {
      const bloc = ecran.querySelector(`#revoir-${revoir.dataset.revoir}`);
      bloc.hidden = !bloc.hidden;
      revoir.setAttribute('aria-expanded', String(!bloc.hidden));
      if (!bloc.hidden) bloc.innerHTML = htmlListeCanal(revoir.dataset.revoir, contact);
      return;
    }

    // Adresse e-mail assemblée seulement au moment du clic (moins exposée aux robots)
    if (cible.closest('[data-email]')) {
      const l = liensCanaux(liens, contact);
      const adresse = `${liens.renseignements.email.identifiant}@${liens.renseignements.email.domaine}`;
      noterEchange('email', l.motif);
      const corps = l.motif ? `&body=${encodeURIComponent(l.message)}` : '';
      location.href = `mailto:${adresse}?subject=${encodeURIComponent(l.objet)}${corps}`;
      setTimeout(rafraichir, 300);
      return;
    }

    const noter = cible.closest('[data-noter]');
    if (noter) {
      // Pas de motif pour un appel : le message prérempli ne concerne que l'écrit
      let motifTexte = '';
      if (noter.dataset.retardLien) motifTexte = contact.retard.bouton;
      else if (noter.dataset.noter !== 'appel') motifTexte = liensCanaux(liens, contact).motif;
      noterEchange(noter.dataset.noter, motifTexte);
      setTimeout(rafraichir, 300); // le lien s'ouvre d'abord
      return;
    }

    const supprimer = cible.closest('[data-supprimer-echange]');
    if (supprimer) {
      ecrireEchanges(lireEchanges().filter((e) => e.id !== supprimer.dataset.supprimerEchange));
      rafraichir();
      return;
    }

    // Tout effacer : en deux temps
    const effacer = cible.closest('[data-effacer-echanges]');
    if (effacer) {
      if (effacer.dataset.confirmer) {
        ecrireEchanges([]);
        rafraichir();
      } else {
        effacer.dataset.confirmer = '1';
        effacer.textContent = 'Confirmer : tout effacer';
      }
    }
  });

  // Notes : gardées à chaque frappe
  ecran.addEventListener('input', (evenement) => {
    const champ = evenement.target.closest('[data-note]');
    if (!champ) return;
    const liste = lireEchanges();
    const echange = liste.find((e) => e.id === champ.dataset.note);
    if (echange) {
      echange.note = champ.value.slice(0, 500);
      ecrireEchanges(liste);
    }
  });

  // Retour dans l'appli après un appel ou un message : dates à jour
  const auRetour = () => {
    if (!document.body.contains(ecran)) { document.removeEventListener('visibilitychange', auRetour); return; }
    if (document.visibilityState === 'visible') rafraichir();
  };
  document.addEventListener('visibilitychange', auRetour);

  // Après le retour en haut de page fait par app.js
  if (ancre) setTimeout(() => ecran.querySelector(`#${CSS.escape(ancre)}`)?.scrollIntoView(), 0);
}
