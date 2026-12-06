/* « Conseils pratiques » (onglet du menu du bas, #conseils) : un premier écran à tuiles,
   Étirements (#etirements), Diététique (#dietetique) et Mon carnet (#carnet, s'il est disponible).
   Chaque rubrique a un lien de retour vers cet écran. */

import { bandeau, echapper } from '../app.js';
import { icone } from '../icones.js';
import { carnetDisponible } from './menu.js';

export const TITRE_CONSEILS = 'Conseils pratiques';
export const RETOUR_CONSEILS = { adresse: '#conseils', libelle: TITRE_CONSEILS };

/** En-tête d'une rubrique : surtitre « Conseils pratiques », titre et retour vers les tuiles. */
export function enteteConseils(titre) {
  return bandeau({ surtitre: TITRE_CONSEILS, titre, retour: RETOUR_CONSEILS });
}

export async function afficherConseils() {
  const avecCarnet = await carnetDisponible().catch(() => false);
  // Trois tuiles identiques, côte à côte : icône et titre
  const tuile = (adresse, nomIcone, titre) => `
    <li><a class="tuile tuile-conseil" href="${adresse}">${icone(nomIcone)}<span>${echapper(titre)}</span></a></li>`;
  return `
    ${bandeau({ titre: TITRE_CONSEILS })}
    <ul class="tuiles tuiles-conseils">
      ${tuile('#etirements', 'corps', 'Étirements')}
      ${tuile('#dietetique', 'feuille', 'Diététique')}
      ${avecCarnet ? tuile('#carnet', 'document', 'Mon carnet') : ''}
    </ul>`;
}
