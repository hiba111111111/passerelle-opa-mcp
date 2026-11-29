# Tests unitaires de la politique, version 1 (exigence F7).
# Lancement : docker compose run --rm policy-tests
package mcp.authz_test

import data.mcp.authz

# Construit une entrée de test.
entree(role, sujet, outil, args, ressource) := {
	"subject": {"id": sujet, "role": role},
	"tool": outil,
	"args": args,
	"resource": ressource,
	"context": {"calls_last_hour": 0, "tool_calls_last_hour": 0},
}

dossier(proprietaire) := {"type": "dossier", "id": "D-1003", "proprietaire": proprietaire}

# --- R02 : autorisation par rôle -------------------------------------------------------
test_r02_guichet_consulte_un_dossier if {
	d := authz.decision with input as entree("agent_guichet", "u-100", "consulter_dossier", {"dossier_id": "D-1003"}, dossier("u-001"))
	d.decision == "allow"
	d.rule_id == "R02"
}

# --- R01 : refus par défaut ------------------------------------------------------------
test_r01_role_inconnu if {
	d := authz.decision with input as entree("pirate", "u-666", "consulter_dossier", {}, dossier("u-666"))
	d.decision == "deny"
	d.rule_id == "R01"
}

test_r01_outil_inconnu if {
	d := authz.decision with input as entree("admin", "u-900", "formater_disque", {}, {})
	d.decision == "deny"
	d.rule_id == "R01"
}

test_r01_usager_ne_peut_pas_valider_un_paiement if {
	d := authz.decision with input as entree("usager", "u-001", "valider_paiement", {"montant": 10}, dossier("u-001"))
	d.decision == "deny"
	d.rule_id == "R01"
}

test_r01_comptable_ne_supprime_pas_de_brouillon if {
	d := authz.decision with input as entree("comptable", "u-300", "supprimer_brouillon", {"brouillon_id": "B-207"}, {})
	d.decision == "deny"
	d.rule_id == "R01"
}

test_r01_gestionnaire_ne_supprime_pas_de_dossier if {
	d := authz.decision with input as entree("gestionnaire", "u-200", "supprimer_dossier", {"dossier_id": "D-1003"}, dossier("u-001"))
	d.decision == "deny"
	d.rule_id == "R01"
}

test_r01_entree_vide if {
	d := authz.decision with input as {}
	d.decision == "deny"
	d.rule_id == "R01"
}

# --- R03 : l'usager n'agit que sur ses propres ressources -------------------------------
test_r03_usager_consulte_son_dossier if {
	d := authz.decision with input as entree("usager", "u-001", "consulter_dossier", {"dossier_id": "D-1003"}, dossier("u-001"))
	d.decision == "allow"
}

test_r03_usager_consulte_le_dossier_d_un_autre if {
	d := authz.decision with input as entree("usager", "u-001", "consulter_dossier", {"dossier_id": "D-1003"}, dossier("u-002"))
	d.decision == "deny"
	d.rule_id == "R03"
}

test_r03_usager_sans_proprietaire_connu if {
	d := authz.decision with input as entree("usager", "u-001", "modifier_adresse", {"dossier_id": "D-1003"}, {})
	d.decision == "deny"
	d.rule_id == "R03"
}

# --- R04 : plafond maximal de paiement ---------------------------------------------------
test_r04_gestionnaire_exactement_au_plafond if {
	d := authz.decision with input as entree("gestionnaire", "u-200", "valider_paiement", {"montant": 5000}, dossier("u-001"))
	d.decision != "deny"
}

test_r04_gestionnaire_au_dessus_du_plafond if {
	d := authz.decision with input as entree("gestionnaire", "u-200", "valider_paiement", {"montant": 5001}, dossier("u-001"))
	d.decision == "deny"
	d.rule_id == "R04"
}

test_r04_plafond_modifie_dans_les_donnees if {
	# Démonstration A3 : le même appel est refusé si le plafond baisse dans data.json.
	d := authz.decision with input as entree("gestionnaire", "u-200", "valider_paiement", {"montant": 3000}, dossier("u-001"))
		with data.paiement.gestionnaire.escalade_max as 2000
	d.decision == "deny"
	d.rule_id == "R04"
}

# --- R05 : escalade des actions critiques ------------------------------------------------
test_r05_admin_supprime_un_dossier if {
	d := authz.decision with input as entree("admin", "u-900", "supprimer_dossier", {"dossier_id": "D-1003"}, dossier("u-001"))
	d.decision == "escalate"
	d.rule_id == "R05"
}

# --- Priorité : le refus l'emporte sur l'escalade ----------------------------------------
test_refus_prioritaire_sur_escalade if {
	d := authz.decision with input as entree("admin", "u-900", "supprimer_dossier", {"dossier_id": "D-1003"}, dossier("u-001"))
		with data.proprietaire_seulement as ["admin"]
	d.decision == "deny"
	d.rule_id == "R03"
}
