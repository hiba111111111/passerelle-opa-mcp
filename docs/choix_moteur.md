# Choix du moteur de politiques : OPA ou Cedar

**Projet :** Passerelle OPA ou Cedar pour les appels d'outils MCP d'un agent administratif
**Exigence concernée :** F3 — « Décision externalisée à Open Policy Agent (langage Rego) ou à Cedar », choix à justifier dans la note de cadrage (§6 du cahier des charges).
**Statut :** proposé — à valider par l'équipe puis par l'encadrante (jalon 1).

---

## 1. Décision

> **Nous retenons Open Policy Agent (OPA), politiques écrites en Rego, déployé comme service REST dans Docker Compose.**
> Cedar est étudié comme alternative et présenté dans le rapport comme point de comparaison.

---

## 2. Ce que le moteur doit permettre (issu du cahier des charges)

| Besoin | Origine | Ce que cela impose au moteur |
|---|---|---|
| Décider sur le rôle, l'outil, les arguments et les quotas | F4 | Accès à des attributs arbitraires d'une requête JSON (montant, domaine d'un courriel, compteur d'appels) |
| Trois décisions : autoriser, refuser, escalader | F5 | Pouvoir rendre **plus que oui/non** |
| Journal avec la règle appliquée | F6 | Pouvoir renvoyer **l'identifiant de la règle** et une raison |
| Tests unitaires des politiques | F7 | Outil de test intégré, idéalement avec couverture |
| Déploiement par Docker Compose | F8, N1 | Image officielle, version figeable |
| Changer une politique sans toucher à l'agent | A3 | Rechargement des politiques sans redémarrer |
| Latence ajoutée mesurée et raisonnable | A2 | Évaluation rapide, appel simple depuis la passerelle |
| Coût nul | N4 | Logiciel libre, exécution locale |
| Hors périmètre : nouveau langage, vérification formelle | §3 | La vérification formelle n'est **pas** un critère de choix |

---

## 3. Comparaison détaillée

| Critère | OPA / Rego | Cedar |
|---|---|---|
| **Nature** | Moteur de politiques généraliste (projet diplômé de la CNCF) | Langage et moteur spécialisés dans l'autorisation (créé par AWS, libre) |
| **Forme des décisions (F5)** | Sortie JSON libre : on renvoie directement `{"decision": "allow" \| "deny" \| "escalate", ...}` | Allow / Deny uniquement ; l'escalade doit être simulée (ex. une action ou des politiques dédiées « nécessite validation » évaluées en second temps) |
| **Règle appliquée (F6)** | Renvoyée explicitement dans la décision (`rule_id`, `reason`) | La réponse liste les identifiants des politiques déterminantes — bien, mais sans raison libre |
| **Conditions sur les arguments (F4)** | Accès direct à tout le JSON d'entrée (`input.args.montant`) | Via `context` ou attributs de ressource, à déclarer dans un schéma |
| **Quotas (F4)** | Compteur fourni par la passerelle dans `input.context` | Idem (compteur dans `context`) — égalité |
| **Tests (F7)** | `opa test` intégré, mot-clé `with` pour simuler entrée et données, **couverture** (`--coverage`) | Tests à écrire via la CLI ou un SDK ; pas de cadre de test unitaire aussi intégré |
| **Déploiement (F8, N1)** | Image Docker officielle `openpolicyagent/opa`, API REST prête (`POST /v1/data/...`) | Bibliothèque Rust ; en Python via des liaisons non officielles, ou un serveur tiers ; service REST à construire |
| **Changement à chaud (A3)** | `--watch` ou bundles : nouvelle politique prise en compte sans redémarrage | À implémenter dans notre propre service |
| **Latence (A2)** | Un appel HTTP local en plus de l'évaluation ; cache possible côté passerelle | Évaluation très rapide, et sans appel réseau si intégrée dans la passerelle |
| **Journal natif** | Journaux de décision intégrés (*decision logs*) en complément de notre journal | Non fourni, à faire nous-mêmes |
| **Lisibilité** | Rego demande un temps d'apprentissage (logique déclarative) | Très lisible (`permit` / `forbid` / `when`) |
| **Sûreté du langage** | Typage optionnel (annotations de schéma) | Typage par schéma, validation stricte, analyse formelle possible |
| **Documentation et exemples** | Très abondants, playground en ligne | Bonne documentation, communauté plus petite |
| **Coût (N4)** | Libre (Apache 2.0) | Libre (Apache 2.0) |

---

## 4. Grille de décision pondérée

Notes de 1 (faible) à 5 (excellent), pondérées selon les exigences du cahier des charges.

| Critère | Poids | OPA | Cedar |
|---|---|---|---|
| Trois décisions et règle appliquée (F5, F6) | 20 | 5 | 3 |
| Tests unitaires intégrés (F7) | 15 | 5 | 3 |
| Déploiement Docker / service prêt (F8, N1) | 15 | 5 | 2 |
| Modification à chaud sans toucher à l'agent (A3) | 15 | 5 | 3 |
| Latence ajoutée (A2) | 10 | 4 | 5 |
| Expressivité sur arguments et quotas (F4) | 10 | 5 | 4 |
| Courbe d'apprentissage (7 séances) | 10 | 3 | 4 |
| Sûreté du langage / analyse | 5 | 3 | 5 |
| **Total pondéré (sur 500)** | **100** | **465** | **330** |

Détail : OPA = 20×5 + 15×5 + 15×5 + 15×5 + 10×4 + 10×5 + 10×3 + 5×3 = 465 ; Cedar = 20×3 + 15×3 + 15×2 + 15×3 + 10×5 + 10×4 + 10×4 + 5×5 = 330.

---

## 5. Justification (texte à reprendre dans la note de cadrage)

> Nous avons retenu **Open Policy Agent** car il répond directement aux exigences du cahier des charges sans développement supplémentaire : il renvoie une décision JSON libre, ce qui permet d'exprimer nativement les trois issues **autoriser / refuser / escalader** accompagnées de la règle appliquée (F5, F6) ; il fournit un cadre de **tests unitaires avec mesure de couverture** (F7) ; il est distribué en **image Docker officielle** exposant une API REST (F8, N1) ; et il **recharge les politiques à chaud**, ce qui permet de démontrer une modification de politique sans toucher au code de l'agent (A3).
> Cedar offre un langage plus lisible, typé et analysable, mais son modèle binaire Allow/Deny rend l'escalade moins naturelle et il aurait fallu construire nous-mêmes le service de décision et le rechargement. La vérification formelle, point fort de Cedar, est hors périmètre du projet.
> Le coût principal d'OPA — un appel réseau supplémentaire — sera **mesuré** (médiane et 95e centile, A2) et réduit si nécessaire par un cache des décisions répétées.

---

## 6. Risques liés au choix et parades

| Risque | Parade |
|---|---|
| Rego difficile à prendre en main | Commencer par 5 règles simples testées (§13 du cahier des charges) ; fiche d'autoformation ; playground OPA |
| Politiques ambiguës (deux règles contradictoires) | Structure unique : ensembles `refus` / `escalade` + `decision` avec `else` → priorité refus > escalade > autorisation, refus par défaut |
| Latence de l'appel HTTP à OPA | Mesure dès la séance 5 ; cache des décisions sans quota ; OPA sur le même réseau Docker |
| OPA indisponible | Passerelle en refus par défaut (*fail-closed*) + *healthcheck* Docker |
| Image non reproductible | Version figée dans `docker-compose.yml` (testé avec OPA 1.22.4) |

---

## 7. Mise en œuvre retenue

- Image : `openpolicyagent/opa:1.22.4` (version figée).
- Lancement : `opa run --server --addr :8181 --watch /policies`.
- Point d'entrée interrogé par la passerelle : `POST /v1/data/mcp/authz/decision`.
- Fichiers : `policies/authz.rego` (règles), `policies/data.json` (rôles, outils, plafonds, quotas), `policies/authz_test.rego` (tests).
- Format de la décision :
  ```json
  { "decision": "allow | deny | escalate", "rule_id": "R04", "reason": "montant supérieur au plafond" }
  ```
- Tests : `opa test /policies -v --coverage`, lancés par `make test`.
