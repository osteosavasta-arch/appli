/* Écran d'accueil (direction « La salle de soins »), court comme une fiche de cabinet :
   photo de la salle, identité, statut ouvert/fermé, bouton de rendez-vous,
   quatre raccourcis ronds (Appeler, Écrire, Itinéraire, En retard),
   rappel de consultation, « Pour vous » (étirements, diététique, première séance, infos),
   puis le cabinet (présentation, avis, partage, installation, adresse).
   Le détail des contacts est dans l'écran « Contacter ». */

import { chargerJSON, estVisible, marqueRelecture, echapper } from '../app.js';
import { blocRappel } from '../rappel.js';
import { blocInstallation } from '../installation.js';
import { icone } from '../icones.js';
import { blocContactAccueil } from './contacter.js';

export async function afficherAccueil() {
  const [cabinet, liens, rappel, contactBloc, contact] = await Promise.all([
    chargerJSON('config/cabinet.json'),
    chargerJSON('config/liens.json'),
    blocRappel(),
    blocContactAccueil(),
    chargerJSON('config/contact.json'),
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

  const ligne = (href, nom, titre, detail) => `
    <li><a class="carte lien-menu" href="${href}">${icone(nom)}<span><strong>${echapper(titre)}</strong>
      <small>${echapper(detail)}</small></span>${icone('chevron', 'icone-petite')}</a></li>`;
  const pourVous = [
    ligne('#etirements', 'corps', 'Étirements', 'Des exemples en vidéo, à faire chez vous.'),
    ligne('#dietetique', 'feuille', 'Diététique', 'Aliments de saison, compléments alimentaires et menus de la semaine.'),
    estVisible(contact.premiereSeance) ? ligne('#contacter/premiere-seance', 'document', contact.premiereSeance.titre, 'Ce qu\'il faut apporter, le paiement.') : '',
    ligne('#infos', 'epingle', 'Infos pratiques', 'Tarif, accès, communes desservies.'),
  ].join('');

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

    ${contactBloc}

    ${rappel}

    <h2 class="accueil-section">Pour vous</h2>
    <ul class="accueil-liste">${pourVous}</ul>

    <h2 class="accueil-section">Le cabinet</h2>
    ${presentation}
    ${cabinet.adresse ? `<p class="accueil-adresse">${icone('epingle', 'icone-petite')}${echapper(cabinet.adresse)}</p>` : ''}
    <div class="actions-liens">
      <a href="${echapper(liens.avis.url)}" target="_blank" rel="noopener">${echapper(liens.avis.libelle)}</a>
      <button type="button" class="lien-discret" data-ouvrir="partage">${echapper(liens.partage.libelle)}</button>
    </div>
    ${blocInstallation()}`;
}
