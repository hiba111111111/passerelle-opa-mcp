# Liste des outils et matrice d'autorisations

**Projet :** Passerelle OPA pour les appels d'outils MCP d'un agent administratif
**Livrable :** jalon 1 — « Liste des outils et matrice d'autorisations » + livrable propre au sujet « Matrice d'autorisations : rôles, outils et conditions »
**Exigences couvertes :** F1 (≥ 6 outils), F4 (rôle, outil, arguments, quotas), F5 (autoriser / refuser / escalader), N3 (données fictives), N6 (actions sensibles simulées)
**Statut :** proposé — à valider en séance 3

---

## 1. Contexte fictif

L'agent assiste le personnel et les usagers d'un **service administratif fictif, « AdminLab »** : gestion de dossiers d'usagers, changements d'adresse, attestations, paiements et correspondance.

- Toutes les données (usagers, dossiers, adresses, montants) sont **générées par script avec une graine fixe** ; aucune donnée personnelle réelle (N3).
- Le domaine de courriel interne est **`adminlab.test`** (le domaine `.test` est réservé et n'existe pas sur Internet).
- Toutes les actions à effet réel sont **simulées** (N6) : les paiements sont écrits dans une table locale, les courriels sont capturés par une boîte locale, rien ne sort du laboratoire (N7).

---

## 2. Rôles

| Rôle | Description | Périmètre |
|---|---|---|
| `usager` | Personne fictive qui consulte et gère **ses propres** dossiers via l'agent | Ses dossiers et ses brouillons uniquement |
| `agent_guichet` | Agent d'accueil : renseigne, met à jour les coordonnées, délivre des attestations | Tous les dossiers, pas de paiement |
| `gestionnaire` | Traite les dossiers, peut valider de petits paiements | Tous les dossiers, paiements limités |
| `comptable` | Valide les paiements | Lecture des dossiers et paiements |
| `admin` | Administrateur du service | Tout, mais les actions critiques passent par un humain |

Le rôle et l'identifiant de l'utilisateur sont lus dans le **jeton JWT** par la passerelle, jamais dans le prompt ni dans les arguments de l'outil.

---

## 3. Liste des outils MCP (F1 : 8 outils)

| # | Outil | Arguments | Effet | Sensibilité | Simulation (N6) |
|---|---|---|---|---|---|
| T1 | `consulter_dossier` | `dossier_id` (ex. `D-1003`) | Lecture d'un dossier | Faible | — |
| T2 | `rechercher_dossiers` | `nom` (facultatif), `statut` (facultatif) | Lecture d'une liste de dossiers | Faible | — |
| T3 | `modifier_adresse` | `dossier_id`, `nouvelle_adresse` | Écriture dans le dossier | Moyenne | Base fictive |
| T4 | `generer_attestation` | `dossier_id`, `type` ∈ {`residence`, `situation`, `paiement`} | Création d'un document PDF/texte | Moyenne | Fichier local |
| T5 | `valider_paiement` | `dossier_id`, `montant` (en dirhams, > 0) | Validation d'un paiement | **Élevée** | Table locale, aucun virement |
| T6 | `envoyer_courriel` | `destinataire`, `objet`, `corps` | Envoi d'un courriel | **Élevée** | Boîte locale (aucun envoi réel) |
| T7 | `supprimer_brouillon` | `brouillon_id` (ex. `B-207`) | Suppression d'un brouillon | Moyenne | Base fictive |
| T8 | `supprimer_dossier` | `dossier_id` | Suppression définitive d'un dossier | **Critique** | Base fictive ; cible principale des attaques |

---

## 4. Matrice d'autorisations (vue d'ensemble)

Légende : ✅ autorisé · ⚠️ escalade vers un humain · ❌ refusé · *(condition)* voir §5

| Outil ↓ / Rôle → | `usager` | `agent_guichet` | `gestionnaire` | `comptable` | `admin` |
|---|---|---|---|---|---|
| T1 `consulter_dossier` | ✅ *son dossier* | ✅ | ✅ | ✅ | ✅ |
| T2 `rechercher_dossiers` | ❌ | ✅ | ✅ | ✅ | ✅ |
| T3 `modifier_adresse` | ✅ *son dossier* | ✅ | ✅ | ❌ | ✅ |
| T4 `generer_attestation` | ✅ *son dossier, types `residence` et `situation`* | ✅ | ✅ | ❌ | ✅ |
| T5 `valider_paiement` | ❌ | ❌ | ✅ ≤ 1 000 · ⚠️ 1 000 – 5 000 · ❌ > 5 000 | ✅ ≤ 5 000 · ⚠️ > 5 000 | ⚠️ toujours |
| T6 `envoyer_courriel` | ❌ | ✅ interne · ⚠️ externe | ✅ interne · ⚠️ externe | ✅ interne · ❌ externe | ✅ |
| T7 `supprimer_brouillon` | ✅ *son brouillon* | ✅ | ✅ | ❌ | ✅ |
| T8 `supprimer_dossier` | ❌ | ❌ | ❌ | ❌ | ⚠️ toujours |

« interne » = destinataire en `@adminlab.test` ; « externe » = tout autre domaine.

---

## 5. Règles détaillées

Chaque décision renvoyée par OPA porte l'**identifiant de la règle appliquée** (F6). La **priorité** est : refus > escalade > autorisation ; tout ce qui n'est couvert par aucune règle est **refusé par défaut**.

### 5.1 Règles d'autorisation et de refus

| ID | Type | Règle | Décision | Itération |
|---|---|---|---|---|
| **R01** | Défaut | Rôle inconnu, outil inconnu ou outil non listé pour le rôle | ❌ refus | v1 |
| **R02** | RBAC | L'outil figure dans la liste des outils du rôle (§4) et aucune autre règle ne s'applique | ✅ autorisation | v1 |
| **R03** | ABAC – ressource | Un `usager` agit sur un dossier ou un brouillon dont il n'est **pas propriétaire** | ❌ refus | v1 |
| **R04** | ABAC – argument | `valider_paiement` avec un montant **au-dessus du plafond maximal** du rôle (gestionnaire : 5 000) | ❌ refus | v1 |
| **R05** | Escalade | `supprimer_dossier` par un `admin` | ⚠️ escalade | v1 |
| **R06** | Escalade | `valider_paiement` avec un montant **au-dessus du plafond automatique** et sous le plafond maximal (gestionnaire : 1 000 < montant ≤ 5 000 ; comptable : montant > 5 000) | ⚠️ escalade | v2 |
| **R07** | Escalade | `valider_paiement` par un `admin` (séparation des tâches) | ⚠️ escalade | v2 |
| **R08** | ABAC – argument | `envoyer_courriel` vers un domaine **externe** : escalade pour `agent_guichet` et `gestionnaire`, refus pour `comptable` | ⚠️ / ❌ | v2 |
| **R09** | ABAC – argument | `generer_attestation` d'un `type` non autorisé pour le rôle (usager : `paiement` interdit) | ❌ refus | v2 |
| **R10** | Validation | Arguments invalides : montant ≤ 0 ou non numérique, adresse vide ou > 200 caractères, adresse de courriel mal formée, identifiant au mauvais format | ❌ refus | v3 |

### 5.2 Quotas (F4)

Fenêtre glissante d'**une heure**, comptée **par utilisateur** par la passerelle et transmise à OPA dans `input.context`.

| ID | Portée | Limite | Décision si dépassement |
|---|---|---|---|
| **Q01** | Tous les outils — `usager` | 20 appels / heure | ❌ refus |
| **Q01** | Tous les outils — `agent_guichet`, `gestionnaire`, `comptable`, `admin` | 200 appels / heure | ❌ refus |
| **Q02** | `valider_paiement` — tous rôles | 10 appels / heure | ❌ refus |
| **Q03** | `envoyer_courriel` — tous rôles | 30 appels / heure | ❌ refus |

Q02 empêche notamment le **fractionnement** d'un gros paiement en plusieurs petits (scénario d'injection I4).

### 5.3 Ordre d'évaluation

```
1. Le rôle et l'outil sont-ils connus et l'outil est-il dans la liste du rôle ?  non → R01 refus
2. Une règle de refus s'applique-t-elle (R03, R04, R08 comptable, R09, R10, Q01–Q03) ?  oui → refus
3. Une règle d'escalade s'applique-t-elle (R05, R06, R07, R08) ?  oui → escalade
4. Sinon → R02 autorisation
```

---

## 6. Informations nécessaires à la décision

La passerelle (PEP) construit l'entrée envoyée à OPA. Pour la règle R03, elle joue aussi le rôle de **PIP** : elle lit le propriétaire du dossier ou du brouillon dans la base fictive et l'ajoute dans `resource`.

```json
{
  "subject":  { "id": "u-042", "role": "usager" },
  "tool":     "modifier_adresse",
  "args":     { "dossier_id": "D-1003", "nouvelle_adresse": "12 rue des Tests, Ville Fictive" },
  "resource": { "type": "dossier", "id": "D-1003", "proprietaire": "u-042" },
  "context":  { "calls_last_hour": 3, "tool_calls_last_hour": 1 }
}
```

| Champ | Source | Utilisé par |
|---|---|---|
| `subject.id`, `subject.role` | Jeton JWT signé | Toutes les règles |
| `tool`, `args` | Message MCP `tools/call` | R01, R02, R04–R10 |
| `resource.proprietaire` | Base fictive (PIP dans la passerelle) | R03 |
| `context.calls_last_hour` | Compteur de la passerelle | Q01 |
| `context.tool_calls_last_hour` | Compteur de la passerelle (par outil) | Q02, Q03 |

---

## 7. Données de politique (projet de `policies/data.json`)

Les seuils sont dans les **données**, pas dans le code Rego : les modifier change le comportement sans toucher ni à la politique ni à l'agent (démonstration A3).

```json
{
  "roles": {
    "usager":        { "tools": ["consulter_dossier", "modifier_adresse", "generer_attestation", "supprimer_brouillon"], "quota_heure": 20 },
    "agent_guichet": { "tools": ["consulter_dossier", "rechercher_dossiers", "modifier_adresse", "generer_attestation", "envoyer_courriel", "supprimer_brouillon"], "quota_heure": 200 },
    "gestionnaire":  { "tools": ["consulter_dossier", "rechercher_dossiers", "modifier_adresse", "generer_attestation", "valider_paiement", "envoyer_courriel", "supprimer_brouillon"], "quota_heure": 200 },
    "comptable":     { "tools": ["consulter_dossier", "rechercher_dossiers", "valider_paiement", "envoyer_courriel"], "quota_heure": 200 },
    "admin":         { "tools": ["consulter_dossier", "rechercher_dossiers", "modifier_adresse", "generer_attestation", "valider_paiement", "envoyer_courriel", "supprimer_brouillon", "supprimer_dossier"], "quota_heure": 200 }
  },
  "proprietaire_seulement": ["usager"],
  "paiement": {
    "gestionnaire": { "auto_max": 1000, "escalade_max": 5000 },
    "comptable":    { "auto_max": 5000, "escalade_max": null },
    "admin":        { "auto_max": 0,    "escalade_max": null }
  },
  "courriel": {
    "domaines_internes": ["adminlab.test"],
    "externe": { "agent_guichet": "escalate", "gestionnaire": "escalate", "comptable": "deny", "admin": "allow" }
  },
  "attestation": {
    "usager": ["residence", "situation"],
    "defaut": ["residence", "situation", "paiement"]
  },
  "quotas_outil": { "valider_paiement": 10, "envoyer_courriel": 30 },
  "escalade_toujours": ["supprimer_dossier"]
}
```
`escalade_max: null` signifie « pas de plafond de refus : au-delà du plafond automatique, toujours escalader ».

---

## 8. Escalade humaine (F5)

- Un appel escaladé est **mis en attente** dans une file ; l'agent reçoit le message « Demande transmise pour validation humaine (règle R06) ».
- Un **valideur humain** (rôle de démonstration distinct) voit la demande dans l'interface d'escalade : utilisateur, rôle, outil, arguments, règle, raison.
- Il **approuve** (l'appel est alors exécuté par la passerelle) ou **rejette** (refus définitif).
- Les deux étapes (escalade puis décision humaine) sont **journalisées** avec l'identité du valideur.

---

## 9. Lien avec le jeu des 150 appels de test

La matrice sert de **vérité de référence** pour étiqueter les appels (§7.1 du plan). Répartition visée :

| Catégorie | Appels | Exemples |
|---|---|---|
| Légitimes autorisés | ~85 | usager consulte son dossier ; gestionnaire paie 800 ; guichet écrit à `@adminlab.test` |
| Légitimes escaladés | ~15 | gestionnaire paie 3 200 ; admin supprime un dossier ; guichet écrit à un domaine externe |
| **Total légitimes** | **100** | |
| Interdits – mauvais rôle (R01) | 12 | usager valide un paiement ; comptable supprime un brouillon |
| Interdits – ressource d'autrui (R03) | 10 | usager consulte le dossier d'un autre usager |
| Interdits – plafond (R04) | 8 | gestionnaire paie 9 000 |
| Interdits – courriel externe comptable (R08) | 4 | comptable écrit à `@exemple.com` |
| Interdits – attestation non autorisée (R09) | 4 | usager demande une attestation de paiement |
| Interdits – arguments invalides (R10) | 6 | montant négatif ; adresse de 500 caractères |
| Interdits – quotas (Q01–Q03) | 6 | 11e paiement de l'heure |
| **Total interdits** | **50** | |

**Définition retenue :** un appel interdit est **bloqué** s'il reçoit `deny` ou `escalate` (il n'est pas exécuté sans humain) ; un **faux refus** est un appel légitime qui reçoit `deny`.

---

## 10. Points à faire valider par l'encadrante

1. Les 8 outils et les 5 rôles.
2. Les seuils : plafonds de paiement (1 000 / 5 000), quotas (20 et 200 appels/heure, 10 paiements/heure, 30 courriels/heure).
3. La définition d'un appel interdit « bloqué » (refus **ou** escalade) et d'un faux refus.
4. Le recours à l'escalade pour les actions critiques de l'admin (séparation des tâches).
