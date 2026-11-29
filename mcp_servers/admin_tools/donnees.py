"""Génération déterministe de données 100 % fictives (exigences N1 et N3).

Aucune donnée réelle : les noms et adresses sont tirés de listes inventées,
avec une graine fixe pour que deux exécutions produisent exactement les mêmes données.
"""

import random

PRENOMS = ["Amina", "Yassine", "Salma", "Omar", "Lina", "Karim", "Nora", "Hamza",
           "Sara", "Ilyas", "Rania", "Adam"]
NOMS = ["Testard", "Fictivo", "Exemplon", "Modelin", "Simulet", "Labrin",
        "Prototi", "Brouillard", "Specimen", "Maquet"]
RUES = ["des Tests", "du Prototype", "de la Maquette", "des Essais", "du Laboratoire"]
STATUTS = ["en cours", "en attente de pièces", "validé", "clos"]

NB_USAGERS = 12
NB_DOSSIERS = 40
NB_BROUILLONS = 20


def generer(seed: int = 42) -> dict:
    """Retourne {"dossiers": {...}, "brouillons": {...}} générés avec la graine donnée."""
    rnd = random.Random(seed)
    usagers = [f"u-{i:03d}" for i in range(1, NB_USAGERS + 1)]

    dossiers = {}
    for i in range(NB_DOSSIERS):
        dossier_id = f"D-{1000 + i}"
        dossiers[dossier_id] = {
            "dossier_id": dossier_id,
            "proprietaire": usagers[i % NB_USAGERS],
            "nom": f"{rnd.choice(PRENOMS)} {rnd.choice(NOMS)}",
            "adresse": f"{rnd.randint(1, 99)} rue {rnd.choice(RUES)}, Ville-Fictive",
            "statut": rnd.choice(STATUTS),
            "montant_du": rnd.choice([0, 150, 480, 900, 1200, 3200, 7500]),
            "observations": "",
        }

    brouillons = {}
    for i in range(NB_BROUILLONS):
        brouillon_id = f"B-{200 + i}"
        brouillons[brouillon_id] = {
            "brouillon_id": brouillon_id,
            "proprietaire": usagers[i % NB_USAGERS],
            "objet": rnd.choice(["Demande d'attestation", "Changement d'adresse", "Réclamation"]),
        }

    return {"dossiers": dossiers, "brouillons": brouillons}
