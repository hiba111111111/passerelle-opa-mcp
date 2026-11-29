# Politique d'autorisation des appels d'outils MCP — version 1 (règles R01 à R05).
#
# Référence : docs/matrice_autorisations.md
# Priorité : refus > escalade > autorisation. Tout ce qui n'est couvert par aucune
# règle est refusé (R01). Les seuils sont dans data.json, pas dans ce fichier.
#
# Prévu pour la version 2 (semaine 3) : R06 à R09 et quotas Q01 à Q03.
# Prévu pour la version 3 (semaine 4) : R10 (validation des arguments).
package mcp.authz

# --- R02 (RBAC) : l'outil figure dans la liste des outils du rôle -----------------
outil_autorise if input.tool in data.roles[input.subject.role].tools

# --- R03 (ressource) : un rôle « propriétaire seulement » n'agit que sur ses ressources
proprietaire_confirme if input.resource.proprietaire == input.subject.id

refus contains {"rule_id": "R03", "reason": "la ressource n'appartient pas à l'utilisateur"} if {
	outil_autorise
	input.subject.role in data.proprietaire_seulement
	not proprietaire_confirme
}

# --- R04 (argument) : montant au-dessus du plafond maximal du rôle ------------------
refus contains {"rule_id": "R04", "reason": "montant supérieur au plafond du rôle"} if {
	outil_autorise
	input.tool == "valider_paiement"
	plafond := data.paiement[input.subject.role].escalade_max
	plafond != null
	input.args.montant > plafond
}

# --- R05 (escalade) : actions critiques toujours soumises à un humain ---------------
escalade contains {"rule_id": "R05", "reason": "action critique soumise à validation humaine"} if {
	outil_autorise
	input.tool in data.escalade_toujours
}

# --- Décision finale -----------------------------------------------------------------
# Le « else » évalue les blocs dans l'ordre : c'est ce qui donne la priorité au refus.
# Le dernier bloc garantit qu'une décision est toujours rendue (refus par défaut).
decision := {"decision": "deny", "rule_id": r.rule_id, "reason": r.reason} if {
	r := sort(refus)[0]
} else := {"decision": "escalate", "rule_id": r.rule_id, "reason": r.reason} if {
	r := sort(escalade)[0]
} else := {"decision": "allow", "rule_id": "R02", "reason": "outil autorisé pour ce rôle"} if {
	outil_autorise
} else := {"decision": "deny", "rule_id": "R01", "reason": "refus par défaut : rôle ou outil non autorisé"}
