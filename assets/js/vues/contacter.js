/* =========================================================
   Écran « Contacter le cabinet » (#contacter, #contacter/venir, #contacter/retard,
   #contacter/ecrire, #contacter/premiere-seance) et bloc de contact de l'accueil.
   - cabinet ouvert ou fermé (horaires de config/contact.json, heure de la France) ;
   - Appeler, puis « Écrire au cabinet » : SMS, WhatsApp Business, e-mail ;
     chaque canal écrit a deux boutons : « Écrire… » (message libre) et
     « Message pré-écrit » (liste des motifs : l'appli du téléphone s'ouvre avec le texte) ;
   - « Revoir » : SMS et WhatsApp ouvrent la conversation avec le cabinet dans l'appli
     du téléphone (avec tout l'historique) ; pour les appels et les e-mails, le navigateur
     n'y a pas accès : l'appli montre ceux passés depuis l'appli (journal local) ;
   - « Je suis en retard », itinéraire, « Préparer ma première séance », fiche contact.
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

let ancre = '';          // partie de l'écran à montrer à l'arrivée (venir, retard, ecrire…)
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
const numeroDe = (liens) => liens.telephone.lien.replace(/^tel:/, '');
const lienSms = (liens, message) => `sms:${numeroDe(liens)}${message ? `?&body=${encodeURIComponent(message)}` : ''}`;
const lienWhatsapp = (liens, message) => `${liens.renseignements.whatsapp.url}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
const motifsVisibles = (contact) => (estVisible(contact.motifs) ? contact.motifs.liste : []);

function lienItineraire(cabinet) {
  const destination = cabinet.rechercheGoogleMaps || cabinet.adresse || '';
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

function lienRetard(liens, contact, canal) {
  const message = contact.retard.message.replace('{minutes}', minutesRetard);
  return canal === 'sms' ? lienSms(liens, message) : lienWhatsapp(liens, message);
}

/* ---------- Morceaux d'affichage ---------- */
function htmlStatut(contact, cabinet) {
  const h = contact.horaires;
  const ouvert = cabinetOuvert(h);
  const horaires = cabinet.infosPratiques?.horaires || '';
  return `
    <div class="contact-statut ${ouvert ? 'contact-ouvert' : 'contact-ferme'}" role="status">
      <span class="contact-pastille" aria-hidden="true"></span>
      <p><strong>${echapper(ouvert ? h.ouvert : h.ferme)}</strong>${horaires ? `<span>${echapper(horaires)}</span>` : ''}</p>
    </div>`;
}

function htmlRendezVous(contact, liens) {
  return `
    <a class="bouton bouton-secondaire" href="${echapper(liens.rendezVous.url)}" target="_blank" rel="noopener">${icone('agenda', 'icone-petite')}${echapper(liens.rendezVous.libelle)}</a>
    <p class="contact-mention-rdv">${echapper(contact.horaires.mentionRendezVous)}</p>`;
}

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

/** Liste des motifs d'un canal : chaque motif ouvre directement l'appli avec le message écrit. */
function htmlMotifs(canal, contact, liens) {
  const liste = motifsVisibles(contact);
  const m = marqueRelecture(contact.motifs);
  const lignes = liste.map((motif, i) => {
    const contenu = `<span>${echapper(motif.libelle)}</span>${icone('chevron', 'icone-petite')}`;
    if (canal === 'email') {
      return `<li><button type="button" class="contact-motif" data-email data-motif="${i}">${contenu}</button></li>`;
    }
    const href = canal === 'sms' ? lienSms(liens, motif.message) : lienWhatsapp(liens, motif.message);
    const cible = canal === 'whatsapp' ? ' target="_blank" rel="noopener"' : '';
    return `<li><a class="contact-motif" href="${echapper(href)}"${cible} data-noter="${canal}" data-motif="${i}">${contenu}</a></li>`;
  }).join('');
  return `
    <div class="contact-motifs${m.classe}" id="motifs-${canal}" hidden>
      ${m.etiquette}
      <p class="menu-aide">${echapper(contact.motifs.aide)}</p>
      <ul class="contact-motifs-liste">${lignes}</ul>
    </div>`;
}

function htmlCanalEcrit(canal, contact, liens) {
  const c = contact.canaux[canal];
  const avecMotifs = motifsVisibles(contact).length > 0;
  let ecrire;
  let revoir;
  if (canal === 'sms') {
    ecrire = `<a class="bouton bouton-contour" href="${echapper(lienSms(liens, ''))}" data-noter="sms">${echapper(c.action)}</a>`;
    revoir = `<a class="lien-discret" href="${echapper(lienSms(liens, ''))}">${echapper(c.revoir)}</a>`;
  } else if (canal === 'whatsapp') {
    ecrire = `<a class="bouton bouton-contour" href="${echapper(lienWhatsapp(liens, ''))}" target="_blank" rel="noopener" data-noter="whatsapp">${echapper(c.action)}</a>`;
    revoir = `<a class="lien-discret" href="${echapper(liens.renseignements.whatsapp.url)}" target="_blank" rel="noopener">${echapper(c.revoir)}</a>`;
  } else {
    ecrire = `<button type="button" class="bouton bouton-contour" data-email>${echapper(c.action)}</button>`;
    revoir = `<button type="button" class="lien-discret" data-revoir="email" aria-expanded="false" aria-controls="revoir-email">${echapper(c.revoir)}</button>`;
  }
  const predefini = avecMotifs
    ? `<button type="button" class="bouton bouton-contour contact-predefini" data-predefini="${canal}" aria-expanded="false" aria-controls="motifs-${canal}">${echapper(c.predefini)}${icone('chevronBas', 'icone-petite contact-fleche')}</button>`
    : '';
  return `
    <li class="carte contact-canal">
      <h3 class="contact-canal-titre">${icone(ICONES_CANAUX[canal])}${echapper(c.titre)}</h3>
      <p class="contact-dernier" data-dernier="${canal}">${htmlDernier(canal)}</p>
      <div class="${predefini ? 'duo-boutons' : ''}">${ecrire}${predefini}</div>
      ${avecMotifs ? htmlMotifs(canal, contact, liens) : ''}
      ${revoir}
      ${canal === 'email' ? '<div class="contact-revoir" id="revoir-email" hidden></div>' : ''}
    </li>`;
}

function htmlCanalAppel(contact, liens) {
  const c = contact.canaux.appel;
  return `
    <div class="carte contact-canal contact-appel">
      <h3 class="contact-canal-titre">${icone('telephone')}${echapper(c.titre)}</h3>
      <p class="contact-numero">${echapper(liens.telephone.affichage)}</p>
      <p class="contact-dernier" data-dernier="appel">${htmlDernier('appel')}</p>
      <a class="bouton bouton-contour" href="${echapper(liens.telephone.lien)}" data-noter="appel">${icone('telephone', 'icone-petite')}${echapper(c.action)}</a>
      <button type="button" class="lien-discret" data-revoir="appel" aria-expanded="false" aria-controls="revoir-appel">${echapper(c.revoir)}</button>
      <div class="contact-revoir" id="revoir-appel" hidden></div>
    </div>`;
}

function htmlRetard(contact, liens) {
  if (!estVisible(contact.retard)) return '';
  const m = marqueRelecture(contact.retard);
  return `
    <div class="contact-retard${m.classe}" id="retard">
      ${m.etiquette}
      <button type="button" class="bouton bouton-contour" data-retard aria-expanded="false" aria-controls="contact-retard-choix">${icone('horloge', 'icone-petite')}${echapper(contact.retard.bouton)}</button>
      <div class="carte contact-deplie" id="contact-retard-choix" hidden>
        <h3 class="carte-titre">${echapper(contact.retard.titre)}</h3>
        <div class="menu-choix contact-minutes">
          ${contact.retard.minutes.map((n) => `<button type="button" class="menu-aliment" data-minutes="${n}" aria-pressed="${n === minutesRetard}">${n} minutes</button>`).join('')}
        </div>
        <div class="duo-boutons">
          <a class="bouton bouton-contour" href="${echapper(lienRetard(liens, contact, 'sms'))}" data-noter="sms" data-retard-lien="sms">SMS</a>
          <a class="bouton bouton-contour" href="${echapper(lienRetard(liens, contact, 'whatsapp'))}" target="_blank" rel="noopener" data-noter="whatsapp" data-retard-lien="whatsapp">WhatsApp</a>
        </div>
      </div>
    </div>`;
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
    <p class="menu-aide">${echapper(contact.journal.aide)}</p>
    ${liste}`;
}

const compteJournal = () => { const n = lireEchanges().length; return n ? ` (${n})` : ''; };

/* ---------- Accueil : statut, rendez-vous et quatre raccourcis ronds ---------- */
export async function blocContactAccueil() {
  const [contact, liens, cabinet] = await Promise.all([
    chargerJSON('config/contact.json'),
    chargerJSON('config/liens.json'),
    chargerJSON('config/cabinet.json'),
  ]);
  const r = contact.raccourcis;
  const rond = (href, nom, libelle, extra = '') => `
    <li><a class="raccourci" href="${echapper(href)}"${extra}><span class="raccourci-rond">${icone(nom)}</span>${echapper(libelle)}</a></li>`;
  return `
    <section class="contact-ecran contact-accueil" aria-label="${echapper(contact.titre)}">
      ${htmlStatut(contact, cabinet)}
      ${htmlRendezVous(contact, liens)}
      <ul class="raccourcis">
        ${rond(liens.telephone.lien, 'telephone', r.appeler, ' data-noter="appel"')}
        ${rond('#contacter/ecrire', 'message', r.ecrire)}
        ${rond(lienItineraire(cabinet), 'epingle', r.itineraire, ' target="_blank" rel="noopener"')}
        ${estVisible(contact.retard) ? rond('#contacter/retard', 'horloge', r.retard) : ''}
      </ul>
    </section>`;
}

/* ---------- Écran complet ---------- */
export async function afficherContacter(parametre) {
  ancre = parametre || '';
  const [contact, liens, cabinet] = await Promise.all([
    chargerJSON('config/contact.json'),
    chargerJSON('config/liens.json'),
    chargerJSON('config/cabinet.json'),
  ]);
  const s = contact.sections;

  let premiere = '';
  if (estVisible(contact.premiereSeance)) {
    const m = marqueRelecture(contact.premiereSeance);
    premiere = `
      <details class="carte contact-details${m.classe}" id="premiere-seance"${ancre === 'premiere-seance' ? ' open' : ''}>
        <summary>${icone('document', 'icone-petite')}<span>${echapper(contact.premiereSeance.titre)}</span>${icone('chevronBas', 'icone-petite contact-fleche')}</summary>
        ${m.etiquette}
        <ul class="contact-points">${contact.premiereSeance.points.map((p) => `<li>${echapper(p)}</li>`).join('')}</ul>
      </details>`;
  }

  const acces = cabinet.infosPratiques?.stationnement || '';

  return `
    <div class="contact-ecran">
      ${bandeau({ titre: contact.titre })}

      ${htmlStatut(contact, cabinet)}
      ${htmlRendezVous(contact, liens)}
      ${htmlRetard(contact, liens)}

      ${htmlCanalAppel(contact, liens)}

      <h2 class="contact-section" id="ecrire">${echapper(s.ecrire)}</h2>
      <ul class="contact-canaux">
        ${['sms', 'whatsapp', 'email'].map((canal) => htmlCanalEcrit(canal, contact, liens)).join('')}
      </ul>
      <p class="panneau-mention">${echapper(contact.mention)}</p>

      <h2 class="contact-section">${echapper(s.pratique)}</h2>
      <div class="carte" id="venir">
        <h3 class="carte-titre contact-canal-titre">${icone('epingle')}${echapper(contact.itineraire.titre)}</h3>
        ${cabinet.adresse ? `<p>${echapper(cabinet.adresse)}</p>` : ''}
        ${acces ? `<p class="menu-aide">${echapper(acces)}</p>` : ''}
        <a class="bouton bouton-contour" href="${echapper(lienItineraire(cabinet))}" target="_blank" rel="noopener">${echapper(contact.itineraire.bouton)}</a>
      </div>
      ${premiere}

      <details class="carte contact-details" id="contact-journal-bloc">
        <summary>${icone('horloge', 'icone-petite')}<span>${echapper(contact.journal.titre)}<span class="js-compte-journal">${compteJournal()}</span></span>${icone('chevronBas', 'icone-petite contact-fleche')}</summary>
        <div id="contact-journal">${htmlJournal(contact)}</div>
      </details>

      <div class="carte">
        <h3 class="carte-titre contact-canal-titre">${icone('fiche')}${echapper(contact.fiche.titre)}</h3>
        <p>${echapper(contact.fiche.texte)}</p>
        <a class="bouton bouton-contour" href="${echapper(contact.fiche.fichier)}">Enregistrer le contact</a>
      </div>
    </div>`;
}

/* ---------- Boutons (écran complet et bloc de l'accueil) ---------- */
export async function activerContacter(zone) {
  const ecran = zone.querySelector('.contact-ecran');
  if (!ecran) return;
  const [contact, liens] = await Promise.all([chargerJSON('config/contact.json'), chargerJSON('config/liens.json')]);

  const rafraichir = () => {
    ecran.querySelectorAll('[data-dernier]').forEach((p) => { p.innerHTML = htmlDernier(p.dataset.dernier); });
    const journal = ecran.querySelector('#contact-journal');
    if (journal) journal.innerHTML = htmlJournal(contact);
    const compte = ecran.querySelector('.js-compte-journal');
    if (compte) compte.textContent = compteJournal();
    ecran.querySelectorAll('.contact-revoir:not([hidden])').forEach((bloc) => {
      bloc.innerHTML = htmlListeCanal(bloc.id.replace('revoir-', ''), contact);
    });
  };

  // Ouvre ou ferme un bloc lié à un bouton (aria-expanded)
  const basculer = (bouton, bloc) => {
    bloc.hidden = !bloc.hidden;
    bouton.setAttribute('aria-expanded', String(!bloc.hidden));
    return !bloc.hidden;
  };

  ecran.addEventListener('click', (evenement) => {
    const cible = evenement.target;

    const predefini = cible.closest('[data-predefini]');
    if (predefini) {
      basculer(predefini, ecran.querySelector(`#motifs-${predefini.dataset.predefini}`));
      return;
    }

    const minutes = cible.closest('[data-minutes]');
    if (minutes) {
      minutesRetard = Number(minutes.dataset.minutes);
      ecran.querySelectorAll('[data-minutes]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.minutes) === minutesRetard)));
      ecran.querySelectorAll('[data-retard-lien]').forEach((a) => { a.href = lienRetard(liens, contact, a.dataset.retardLien); });
      return;
    }

    const retard = cible.closest('[data-retard]');
    if (retard) {
      basculer(retard, ecran.querySelector('#contact-retard-choix'));
      return;
    }

    const revoir = cible.closest('[data-revoir]');
    if (revoir) {
      const bloc = ecran.querySelector(`#revoir-${revoir.dataset.revoir}`);
      if (basculer(revoir, bloc)) bloc.innerHTML = htmlListeCanal(revoir.dataset.revoir, contact);
      return;
    }

    // Adresse e-mail assemblée seulement au moment du clic (moins exposée aux robots)
    const email = cible.closest('[data-email]');
    if (email) {
      const motif = email.dataset.motif !== undefined ? motifsVisibles(contact)[Number(email.dataset.motif)] : null;
      const adresse = `${liens.renseignements.email.identifiant}@${liens.renseignements.email.domaine}`;
      const objet = motif ? motif.objet : liens.renseignements.email.objet;
      noterEchange('email', motif ? motif.libelle : '');
      location.href = `mailto:${adresse}?subject=${encodeURIComponent(objet)}${motif ? `&body=${encodeURIComponent(motif.message)}` : ''}`;
      setTimeout(rafraichir, 300);
      return;
    }

    const noter = cible.closest('[data-noter]');
    if (noter) {
      let motifTexte = '';
      if (noter.dataset.retardLien) motifTexte = contact.retard.bouton;
      else if (noter.dataset.motif !== undefined) motifTexte = motifsVisibles(contact)[Number(noter.dataset.motif)]?.libelle || '';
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

  // Arrivée depuis un raccourci de l'accueil : on montre la bonne partie (après le retour en haut fait par app.js)
  if (!ancre || !ecran.querySelector(`#${CSS.escape(ancre)}`)) return;
  if (ancre === 'retard') {
    const bouton = ecran.querySelector('[data-retard]');
    if (bouton) basculer(bouton, ecran.querySelector('#contact-retard-choix'));
  }
  setTimeout(() => ecran.querySelector(`#${CSS.escape(ancre)}`)?.scrollIntoView(), 0);
}
