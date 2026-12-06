/* Écran d'accueil (direction « La salle de soins »), court comme une fiche de cabinet :
   photo de la salle, identité, encart « ouvert / fermé », rappel de consultation,
   puis le cabinet (présentation, avis, partage).
   Chaque chose a un seul endroit : rendez-vous dans le menu du bas, contacts dans
   « Contacter », étirements et diététique dans « Conseils pratiques »,
   adresse, tarif, première séance et installation dans « Infos ». */

import { chargerJSON, estVisible, marqueRelecture, echapper } from '../app.js';
import { blocRappel } from '../rappel.js';
import { blocStatutAccueil } from './contacter.js';

export async function afficherAccueil() {
  const [cabinet, liens, rappel, statut] = await Promise.all([
    chargerJSON('config/cabinet.json'),
    chargerJSON('config/liens.json'),
    blocRappel(),
    blocStatutAccueil(),
  ]);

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

    ${rappel}

    <h2 class="accueil-section">Le cabinet</h2>
    ${presentation}
    <div class="actions-liens">
      <a href="${echapper(liens.avis.url)}" target="_blank" rel="noopener">${echapper(liens.avis.libelle)}</a>
      <button type="button" class="lien-discret" data-ouvrir="partage">${echapper(liens.partage.libelle)}</button>
    </div>`;
}
