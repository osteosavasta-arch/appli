/* « Conseils pratiques » (onglet du menu du bas) : un seul en-tête et deux onglets,
   Étirements (#etirements) et Diététique (#dietetique). Chaque écran garde son adresse. */

import { bandeau } from '../app.js';

export const TITRE_CONSEILS = 'Conseils pratiques';

/** En-tête commun : titre « Conseils pratiques » puis les onglets Étirements | Diététique. */
export function enteteConseils(actif) {
  const onglet = (cle, libelle) =>
    `<a href="#${cle}" class="onglet-diet" ${actif === cle ? 'aria-current="page"' : ''}>${libelle}</a>`;
  return `
    ${bandeau({ titre: TITRE_CONSEILS })}
    <nav class="onglets-diet" aria-label="Rubriques des conseils pratiques">
      ${onglet('etirements', 'Étirements')}
      ${onglet('dietetique', 'Diététique')}
    </nav>`;
}
