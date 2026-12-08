#!/usr/bin/env python3
"""
Vérification avant mise en ligne de l'appli (lancée automatiquement par GitHub
à chaque proposition de modification et à chaque envoi sur main).

Trois contrôles :
  1. Tous les fichiers JSON (et manifest.webmanifest) sont valides
     (une virgule ou un guillemet en trop casse l'écran correspondant).
  2. Tous les fichiers listés dans FICHIERS_DE_BASE de sw.js existent
     (un seul fichier manquant et le mode hors ligne ne s'installe plus).
  3. Si du code ou des images ont changé (HTML, CSS, JS, images, polices…),
     le numéro VERSION de sw.js a bien été augmenté, sinon les téléphones
     gardent l'ancienne version.

Utilisation en local, depuis le dossier de l'appli :
    python3 scripts/verifier_publication.py              (contrôles 1 et 2)
    python3 scripts/verifier_publication.py origin/main  (+ contrôle 3 par rapport à main)

Aucune dépendance : Python 3 seul. Le script ne lit que les fichiers du dépôt
et n'envoie rien sur Internet.
"""

import json
import os
import re
import subprocess
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
SW = RACINE / "sw.js"

# Fichiers qui ne font pas partie de l'appli installée sur les téléphones :
# les modifier n'oblige pas à changer VERSION.
HORS_APPLI = (".github/", "scripts/", "veille/", "admin/", "README.md", ".gitignore",
              ".env.exemple", ".nojekyll", "404.html")
# Les JSON et les pages texte sont rechargés depuis Internet à chaque ouverture.
TOUJOURS_A_JOUR = (".json", ".md")

DANS_GITHUB = "GITHUB_ACTIONS" in os.environ
erreurs = []
avertissements = []


def lire_sw(contenu):
    version = re.search(r"const\s+VERSION\s*=\s*['\"]([^'\"]+)['\"]", contenu)
    bloc = re.search(r"const\s+FICHIERS_DE_BASE\s*=\s*\[(.*?)\];", contenu, re.S)
    fichiers = re.findall(r"['\"]([^'\"]+)['\"]", bloc.group(1)) if bloc else None
    return (version.group(1) if version else None), fichiers


def nombres(version):
    """'v27.8' → (27, 8) pour comparer les versions."""
    return tuple(int(n) for n in re.findall(r"\d+", version))


def git(*args):
    return subprocess.run(["git", *args], cwd=RACINE, capture_output=True,
                          text=True, check=True).stdout


# --- 1. JSON valides ---------------------------------------------------------
def verifier_json():
    a_verifier = [p for p in RACINE.rglob("*.json") if ".git" not in p.parts]
    a_verifier.append(RACINE / "manifest.webmanifest")
    for chemin in sorted(a_verifier):
        if not chemin.exists():
            continue
        nom = chemin.relative_to(RACINE)
        try:
            json.loads(chemin.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            erreurs.append(f"{nom} : JSON invalide ligne {e.lineno}, colonne {e.colno} ({e.msg})")
        except UnicodeDecodeError:
            erreurs.append(f"{nom} : le fichier n'est pas enregistré en UTF-8")
    print(f"✔ {len(a_verifier)} fichiers JSON contrôlés")


# --- 2. Fichiers hors ligne présents -----------------------------------------
def verifier_fichiers_hors_ligne():
    version, fichiers = lire_sw(SW.read_text(encoding="utf-8"))
    if version is None:
        erreurs.append("sw.js : ligne « const VERSION = '…' » introuvable")
    if fichiers is None:
        erreurs.append("sw.js : liste FICHIERS_DE_BASE introuvable")
        return
    for f in fichiers:
        if f in ("./", "/"):
            continue
        if not (RACINE / f).is_file():
            erreurs.append(f"sw.js liste « {f} » mais ce fichier n'existe pas "
                           "(le mode hors ligne ne s'installera plus)")
        # Majuscules/minuscules : GitHub Pages les distingue, Windows/Mac non
        elif f not in {str(p.relative_to(RACINE)).replace("\\", "/")
                       for p in (RACINE / f).parent.iterdir()}:
            erreurs.append(f"sw.js liste « {f} » mais les majuscules/minuscules "
                           "ne correspondent pas au vrai nom du fichier")
    # Code JS chargé par l'appli mais oublié dans la liste : l'appli marcherait
    # en ligne mais pas hors ligne. (Un fichier JS désactivé, que plus rien
    # n'importe, n'est pas signalé.)
    listes = set(fichiers)
    for nom in sorted(js_charges()):
        if nom not in listes:
            avertissements.append(f"{nom} est chargé par l'appli mais absent de "
                                  "FICHIERS_DE_BASE de sw.js (risque de panne hors ligne)")
    print(f"✔ {len(fichiers)} fichiers hors ligne contrôlés (version {version})")


def js_charges():
    """Fichiers JS chargés par index.html ou importés par un autre fichier JS."""
    charges = set(re.findall(r'<script[^>]+src="([^"]+\.js)"',
                             (RACINE / "index.html").read_text(encoding="utf-8")))
    for js in (RACINE / "assets/js").rglob("*.js"):
        texte = js.read_text(encoding="utf-8")
        for cible in re.findall(r"(?:from|import\s*\(?)\s*['\"](\.{1,2}/[^'\"]+)['\"]", texte):
            chemin = (js.parent / cible).resolve()
            if chemin.is_relative_to(RACINE):
                charges.add(str(chemin.relative_to(RACINE)).replace("\\", "/"))
    return charges


# --- 3. VERSION augmentée si le code a changé --------------------------------
def verifier_version(reference):
    try:
        changes = git("diff", "--name-only", f"{reference}...HEAD").split()
        ancien_sw = git("show", f"{reference}:sw.js")
    except subprocess.CalledProcessError as e:
        avertissements.append(f"Comparaison avec « {reference} » impossible, "
                              f"contrôle de VERSION sauté ({e.stderr.strip()})")
        return
    code = [f for f in changes
            if not f.startswith(HORS_APPLI) and not f.endswith(TOUJOURS_A_JOUR)
            and f != "sw.js"]
    ancienne, _ = lire_sw(ancien_sw)
    nouvelle, _ = lire_sw(SW.read_text(encoding="utf-8"))
    sw_change = "sw.js" in changes and ancien_sw != SW.read_text(encoding="utf-8")
    if not code and not sw_change:
        print("✔ Aucun fichier de code modifié : VERSION peut rester "
              f"{nouvelle} (JSON et pages texte se mettent à jour seuls)")
        return
    if ancienne and nouvelle and nombres(nouvelle) > nombres(ancienne):
        print(f"✔ VERSION augmentée : {ancienne} → {nouvelle}")
        return
    liste = ", ".join(code[:8]) + (" …" if len(code) > 8 else "") or "sw.js"
    erreurs.append(f"Fichiers de code modifiés ({liste}) mais VERSION de sw.js "
                   f"n'a pas été augmentée ({ancienne} → {nouvelle}). "
                   "Les téléphones garderaient l'ancienne version.")


if __name__ == "__main__":
    print("Vérification avant mise en ligne\n")
    verifier_json()
    verifier_fichiers_hors_ligne()
    if len(sys.argv) > 1 and sys.argv[1].strip("0"):
        verifier_version(sys.argv[1])
    else:
        print("– Contrôle de VERSION sauté (aucune version de référence fournie)")

    for a in avertissements:
        print(f"::warning::{a}" if DANS_GITHUB else f"⚠ {a}")
    if erreurs:
        print(f"\n✘ {len(erreurs)} problème(s) à corriger avant la mise en ligne :")
        for e in erreurs:
            print(f"::error::{e}" if DANS_GITHUB else f"  • {e}")
        sys.exit(1)
    print("\n✔ Tout est bon, l'appli peut être mise en ligne.")
