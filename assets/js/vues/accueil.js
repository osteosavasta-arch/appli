/* Écran d'accueil (direction « La salle de soins »), court comme une fiche de cabinet :
   photo de la salle, identité, encart « ouvert / fermé », « Prendre rendez-vous »
   (seul bouton plein), « Je suis en retard » (ouvre le choix des minutes dans Contacter),
   « Mon prochain rendez-vous » (noté par le patient), rappel de consultation, puis le cabinet (présentation, avis, partage).
   Le reste a un seul endroit : contacts dans « Contacter », étirements et diététique dans « Conseils pratiques »,
   adresse, tarif, première séance et installation dans « Infos ».
   Exception : un encart « Installer » masquable, tant que l'appli n'est pas installée. */

import { chargerJSON, estVisible, marqueRelecture, echapper } from '../app.js';
import { blocRappel } from '../rappel.js';
import { icone } from '../icones.js';
import { blocStatutAccueil } from './contacter.js';
import { encartInstallationAccueil } from '../installation.js';
import { ligneAccueilRdv, libelleBoutonRdv } from '../rendez-vous.js';

export async function afficherAccueil() {
  const [cabinet, liens, contact, rappel, statut, ligneRdv] = await Promise.all([
    chargerJSON('config/cabinet.json'),
    chargerJSON('config/liens.json'),
    chargerJSON('config/contact.json'),
    blocRappel(),
    blocStatutAccueil(),
    ligneAccueilRdv().catch(() => ''),
  ]);
  // Rendez-vous déjà noté : le bouton devient « Prendre un nouveau rendez-vous »
  const libelleRdv = await libelleBoutonRdv(liens.rendezVous.libelle).catch(() => liens.rendezVous.libelle);

  // Prendre rendez-vous (bouton plein) et Je suis en retard (bouton bordé)
  const actions = `
    <div class="accueil-actions">
      <a class="bouton bouton-secondaire" href="${echapper(liens.rendezVous.url)}" target="_blank" rel="noopener">${icone('agenda', 'icone-petite')}${echapper(libelleRdv)}</a>
      <p class="accueil-mention">${echapper(contact.horaires.mentionRendezVous)}</p>
      ${ligneRdv}
      ${estVisible(contact.retard) ? `<a class="bouton bouton-contour" href="#contacter/retard">${icone('horloge', 'icone-petite')}${echapper(contact.retard.bouton)}</a>` : ''}
    </div>`;

  // La présentation ne s'affiche que si elle est validée
  let presentation = '';
  if (estVisible(cabinet.presentation)) {
    const marque = marqueRelecture(cabinet.presentation);
    presentation = `
      <div class="accueil-presentation${marque.classe}">
        ${marque.etiquette}
        ${cabinet.presentation.texte.map((p) => `<p>${echapper(p)}</p>`).join('')}
      </div>`;
  }

  return `
    <div class="ouverture">
      <img class="ouverture-photo" src="assets/images/salle-de-soins.webp" width="800" height="360"
           alt="La salle de soins du cabinet : mur bleu, toile de Miyajima et plantes">
    </div>

    <div class="identite">
      <img src="assets/icones/logo-entete.png" alt="Logo du cabinet" width="56" height="56">
      <div>
        <span class="surtitre">Pôle Santé de Chirens</span>
        <h1>${echapper(cabinet.nom)}</h1>
      </div>
    </div>
    <div class="filet-torii"></div>
    <p class="accueil-qualite">${echapper(cabinet.profession)} · ${echapper(cabinet.ville)}</p>

    ${statut}
    ${actions}

    ${encartInstallationAccueil()}

    ${rappel}

    <h2 class="accueil-section">Le cabinet</h2>
    ${presentation}
    <div class="actions-liens">
      <a href="${echapper(liens.avis.url)}" target="_blank" rel="noopener">${echapper(liens.avis.libelle)}</a>
      <button type="button" class="lien-discret" data-ouvrir="partage">${echapper(liens.partage.libelle)}</button>
    </div>`;
}
