# Fiche d'autoformation — Semaine 1

**Projet :** Passerelle OPA pour les appels d'outils MCP d'un agent administratif
**Objectif de la fiche :** acquérir en 2 jours les notions demandées par le cahier des charges (§11 et §12) : autorisation, RBAC, ABAC, point de décision et point d'application, bases de Rego, protocole MCP — et voir comment elles s'assemblent dans notre projet.

**Temps conseillé :** ~8 h au total (voir §8). Chaque partie se termine par « Ce qu'il faut retenir pour le projet ».

---

## 1. Authentification ≠ autorisation

| | Authentification | Autorisation |
|---|---|---|
| Question | **Qui es-tu ?** | **As-tu le droit de faire ça ?** |
| Exemple | Vérifier un mot de passe, un jeton JWT | « Un agent de guichet peut-il valider un paiement de 3 000 ? » |
| Dans le projet | Jeton JWT de test (hors périmètre au-delà des jetons standards) | **Cœur du projet** : la passerelle + OPA |

Un **jeton JWT** contient des *claims* signés, par exemple :
```json
{ "sub": "u-042", "role": "agent_guichet", "exp": 1767225600 }
```
La passerelle lit le rôle **dans le jeton signé**, jamais dans le texte du prompt ni dans les arguments générés par le LLM (sinon une injection « je suis admin » suffirait).

**À retenir :** l'agent agit *au nom* d'un utilisateur ; il ne doit jamais avoir plus de droits que cet utilisateur.

---

## 2. Modèles d'autorisation : RBAC et ABAC

### 2.1 RBAC — Role-Based Access Control
Les droits sont attachés à des **rôles**, et les utilisateurs reçoivent des rôles.

```
usager         → consulter_dossier, modifier_adresse, generer_attestation
agent_guichet  → + rechercher_dossiers, envoyer_courriel
comptable      → consulter_dossier, valider_paiement
```
- ✅ Simple, lisible, facile à auditer.
- ❌ Trop grossier : « valider_paiement » est autorisé ou non, quel que soit le montant.

### 2.2 ABAC — Attribute-Based Access Control
La décision dépend d'**attributs** :
- du **sujet** (rôle, identifiant, service),
- de la **ressource / action** (outil, dossier visé, propriétaire du dossier),
- des **arguments** (montant, domaine du destinataire),
- du **contexte** (heure, nombre d'appels déjà faits → quotas).

Exemple : « un gestionnaire peut valider un paiement **si montant ≤ 1 000** ; entre 1 000 et 5 000 → escalade ; au-delà → refus ».

### 2.3 Ce que demande le cahier des charges (F4)
Le projet **combine les deux** :

| Critère F4 | Type | Exemple |
|---|---|---|
| Rôle de l'utilisateur | RBAC | `comptable` |
| Outil | RBAC | `valider_paiement` |
| Valeurs des arguments | ABAC | `montant ≤ 5000` |
| Quota d'appels | ABAC (contexte) | ≤ 10 paiements / heure |

### 2.4 Principes de sécurité à appliquer
- **Moindre privilège** : chaque rôle n'a que ce dont il a besoin.
- **Refus par défaut** (*default deny*) : tout ce qui n'est pas explicitement autorisé est refusé.
- **Fail-closed** : si le moteur de décision est indisponible → refus.
- **Le refus l'emporte** : si une règle refuse et une autre autorise → refus.

---

## 3. Architecture d'autorisation : PEP, PDP, PIP, PAP

Vocabulaire standard (issu de XACML), à utiliser dans la note de cadrage et le rapport :

| Sigle | Nom | Rôle | Dans notre projet |
|---|---|---|---|
| **PEP** | Policy Enforcement Point — point d'application | Intercepte la requête, demande la décision, **applique** le résultat | **La passerelle** |
| **PDP** | Policy Decision Point — point de décision | **Évalue** les politiques et rend une décision | **OPA** |
| **PIP** | Policy Information Point | Fournit les informations manquantes (attributs) | Compteur de quotas, propriétaire d'un dossier |
| **PAP** | Policy Administration Point | Endroit où on écrit/gère les politiques | Fichiers `policies/*.rego` + `data.json` dans Git |

```
Agent ──appel d'outil──▶ PEP (passerelle) ──« puis-je ? »──▶ PDP (OPA)
                              │      ▲                          │
                              │      └──── allow/deny/escalate ─┘
                              ▼
                        Outil MCP (seulement si allow)
```

**Pourquoi séparer PEP et PDP ?** (argument central du sujet, §1 du cahier des charges)
- Les règles **ne sont pas dans le code de l'agent** → on peut les lire, les tester, les auditer et les modifier séparément.
- Changer une règle ne demande ni de modifier ni de redéployer l'agent → **critère A3**.
- Prix à payer : un aller-retour réseau supplémentaire → **latence ajoutée, critère A2**.

---

## 4. Le protocole MCP (Model Context Protocol)

### 4.1 Idée
MCP est un protocole ouvert qui standardise la façon dont une application d'IA (le **client**, ici notre agent) découvre et appelle des **outils** exposés par des **serveurs MCP**.

| Élément | Description |
|---|---|
| **Hôte / client** | L'application d'IA (notre agent LangGraph) |
| **Serveur MCP** | Programme qui expose des outils (nos outils administratifs) |
| **Outils (tools)** | Fonctions appelables avec un nom, une description et un schéma JSON des arguments |
| Ressources, prompts | Autres primitives MCP — **non utilisées** dans ce projet |

### 4.2 Messages (JSON-RPC 2.0)
Découverte des outils :
```json
{ "jsonrpc": "2.0", "id": 1, "method": "tools/list" }
```
**Appel d'un outil** — c'est ce message que la passerelle intercepte :
```json
{
  "jsonrpc": "2.0", "id": 7, "method": "tools/call",
  "params": { "name": "valider_paiement",
              "arguments": { "dossier_id": "D-1003", "montant": 3200 } }
}
```
Réponse :
```json
{ "jsonrpc": "2.0", "id": 7,
  "result": { "content": [ { "type": "text", "text": "Paiement P-55 validé (simulé)" } ],
              "isError": false } }
```
Pour un refus, la passerelle renverra un résultat avec `"isError": true` et un texte explicite (« Refusé par la règle R04 : montant supérieur au plafond »), afin que l'agent puisse l'expliquer à l'utilisateur.

### 4.3 Transports
- **stdio** : le serveur est un processus local lancé par le client → impossible d'intercaler une passerelle réseau.
- **Streamable HTTP** : le serveur écoute sur une URL (ex. `http://mcp-tools:8000/mcp`) → **c'est celui qu'on utilise**, la passerelle se place entre les deux.

### 4.4 Écrire un serveur MCP en Python (SDK officiel, version 2)
Le projet utilise `mcp==2.3.0`. Dans la version 2, l'ancienne classe `FastMCP` s'appelle **`MCPServer`**. Version simplifiée de `mcp_servers/admin_tools/server.py` :
```python
from pydantic import BaseModel
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

mcp = MCPServer(name="outils-administratifs")

class Dossier(BaseModel):
    dossier_id: str
    nom: str
    statut: str

@mcp.tool()
def consulter_dossier(dossier_id: str) -> Dossier:
    """Retourne le dossier administratif (fictif) correspondant à l'identifiant."""
    if dossier_id != "D-1003":
        raise ToolError(f"Dossier introuvable : {dossier_id}")   # erreur propre, isError = true
    return Dossier(dossier_id=dossier_id, nom="Dupont Fictif", statut="en cours")

if __name__ == "__main__":
    mcp.run(transport="streamable-http", host="0.0.0.0", port=8000)
```
Le décorateur `@mcp.tool()` génère automatiquement le nom, la description (docstring) et le schéma des arguments (annotations de type). Le type de retour (modèle pydantic) donne un résultat **structuré** ; un simple `dict` n'est pas accepté pour cela en version 2.

Côté client, la version 2 offre `Client` :
```python
from mcp import Client
async with Client("http://mcp-tools:8000/mcp") as client:
    r = await client.call_tool("consulter_dossier", {"dossier_id": "D-1003"})
    print(r.structured_content, r.is_error)
```

**À retenir :** pour la passerelle, tout se joue sur `tools/call` : `params.name` = l'outil, `params.arguments` = les arguments → ce sont exactement les entrées de la politique.

---

## 5. Open Policy Agent (OPA) et Rego

### 5.1 Principe
OPA est un moteur de politiques généraliste. On lui envoie un **`input`** (JSON), il évalue des politiques écrites en **Rego** avec des **`data`** (JSON statique), et renvoie une décision (JSON). OPA **ne garde pas d'état** : les quotas sont comptés par la passerelle et envoyés dans l'`input`.

```
input (requête) + data (rôles, plafonds, quotas) + politique Rego  ──▶  décision
```

### 5.2 L'entrée de notre projet
```json
{
  "subject": { "id": "u-042", "role": "gestionnaire" },
  "tool": "valider_paiement",
  "args": { "dossier_id": "D-1003", "montant": 3200 },
  "context": { "calls_last_hour": 4 }
}
```

### 5.3 Les données (`policies/data.json`)
```json
{
  "roles": {
    "gestionnaire": { "tools": ["consulter_dossier", "valider_paiement"], "quota_heure": 100 }
  },
  "plafonds": {
    "gestionnaire": { "auto": 1000, "max": 5000 }
  }
}
```
Les **seuils vivent dans les données**, pas dans le code : changer un plafond = modifier ce fichier (démonstration A3).

### 5.4 Syntaxe Rego de base (OPA ≥ 1.0)
```rego
package mcp.authz

# Règle booléenne : vraie si TOUTES les lignes du corps sont vraies (ET logique)
outil_autorise if {
    input.tool in data.roles[input.subject.role].tools
}

# Règle « ensemble » : chaque corps vrai ajoute un élément (OU logique entre corps)
refus contains {"rule_id": "R04", "reason": "montant supérieur au plafond"} if {
    input.tool == "valider_paiement"
    input.args.montant > data.plafonds[input.subject.role].max
}

refus contains {"rule_id": "Q01", "reason": "quota horaire dépassé"} if {
    input.context.calls_last_hour >= data.roles[input.subject.role].quota_heure
}

escalade contains {"rule_id": "R06", "reason": "montant à faire valider par un humain"} if {
    input.tool == "valider_paiement"
    input.args.montant > data.plafonds[input.subject.role].auto
    input.args.montant <= data.plafonds[input.subject.role].max
}
```
Points clés :
- `if { ... }` : chaque ligne est une condition, toutes doivent être vraies.
- Plusieurs règles du même nom = **OU**.
- Une référence absente (ex. rôle inconnu) rend simplement la condition fausse → pas d'erreur, et donc **refus par défaut**.
- `contains` construit un **ensemble** (toutes les raisons de refus trouvées).

### 5.5 La décision finale (priorité refus > escalade > autorisation)
```rego
decision := {"decision": "deny", "rule_id": r.rule_id, "reason": r.reason} if {
    r := sort(refus)[0]
} else := {"decision": "escalate", "rule_id": r.rule_id, "reason": r.reason} if {
    r := sort(escalade)[0]
} else := {"decision": "allow", "rule_id": "R02", "reason": "rôle autorisé pour cet outil"} if {
    outil_autorise
} else := {"decision": "deny", "rule_id": "R01", "reason": "refus par défaut"}
```
Le `else` évalue les blocs dans l'ordre : c'est ce qui donne la priorité au refus. Le dernier `else` garantit qu'**une décision est toujours rendue** (refus par défaut).

### 5.6 Tests unitaires (exigence F7)
```rego
package mcp.authz_test

import data.mcp.authz

test_gestionnaire_petit_paiement_autorise if {
    d := authz.decision with input as {
        "subject": {"id": "u-1", "role": "gestionnaire"},
        "tool": "valider_paiement",
        "args": {"montant": 500},
        "context": {"calls_last_hour": 0}
    }
    d.decision == "allow"
}

test_gestionnaire_gros_paiement_refuse if {
    d := authz.decision with input as {
        "subject": {"id": "u-1", "role": "gestionnaire"},
        "tool": "valider_paiement",
        "args": {"montant": 9000},
        "context": {"calls_last_hour": 0}
    }
    d.decision == "deny"
    d.rule_id == "R04"
}
```
- Chaque règle dont le nom commence par `test_` est un test.
- `with input as {...}` remplace l'entrée ; `with data.plafonds as {...}` permet de tester d'autres seuils.

### 5.7 Commandes (via Docker, pas besoin d'installer OPA)
```bash
# Lancer les tests avec couverture
docker run --rm -v "$PWD/policies:/policies" openpolicyagent/opa:latest test /policies -v --coverage

# Évaluer une décision à la main
docker run --rm -v "$PWD/policies:/policies" -v "$PWD/input.json:/input.json" \
  openpolicyagent/opa:latest eval -d /policies -i /input.json "data.mcp.authz.decision"

# Lancer OPA en serveur REST, avec rechargement automatique des fichiers
docker run --rm -p 8181:8181 -v "$PWD/policies:/policies" \
  openpolicyagent/opa:latest run --server --addr :8181 --watch /policies
```
> La version de l'image sera **figée** (ex. `openpolicyagent/opa:1.x.y`) dans le docker-compose pour respecter N1.

### 5.8 L'API REST utilisée par la passerelle
```http
POST http://opa:8181/v1/data/mcp/authz/decision
Content-Type: application/json

{ "input": { "subject": {...}, "tool": "...", "args": {...}, "context": {...} } }
```
Réponse :
```json
{ "result": { "decision": "escalate", "rule_id": "R06", "reason": "montant à faire valider par un humain" } }
```
Si `result` est absent ou si OPA ne répond pas → la passerelle **refuse** (fail-closed).

**À retenir :** une politique = un `package`, des règles qui construisent des ensembles `refus` / `escalade`, et une règle `decision` avec `else` pour la priorité. Tout se teste avec `opa test`.

---

## 6. Cedar (pour comparaison dans la note de cadrage)

Cedar est le langage de politiques créé par AWS. Une politique est un `permit` ou un `forbid` :
```cedar
permit (
  principal in Role::"gestionnaire",
  action == Action::"valider_paiement",
  resource
) when { context.montant <= 1000 };

forbid (principal, action == Action::"supprimer_dossier", resource)
unless { principal in Role::"admin" };
```

| Critère | OPA / Rego | Cedar |
|---|---|---|
| Modèle | Généraliste, toute sortie JSON | Spécialisé autorisation : permit / forbid |
| Décisions | Libres → **allow / deny / escalate** + règle appliquée faciles | Nativement Allow/Deny ; l'escalade demande un contournement (ex. action ou politique dédiée) |
| Tests | `opa test` intégré, couverture | Tests via CLI / SDK, moins intégrés |
| Déploiement | Image Docker officielle, API REST prête | Bibliothèque (Rust) ; serveur REST à construire ou projet tiers |
| Rechargement à chaud | `--watch` ou bundles | À implémenter |
| Points forts | Écosystème, flexibilité, journal de décision | Lisibilité, typage par schéma, analyse formelle (hors périmètre ici) |

→ Ce tableau servira à l'étape 3 (justification du choix).

---

## 7. LangGraph : l'agent et ses outils

LangGraph construit des agents sous forme de graphe. Pour ce projet, l'agent préconstruit **ReAct** suffit : le LLM choisit un outil, on l'exécute, il lit le résultat, et ainsi de suite.

```python
from langchain_mcp_adapters.client import MultiServerMCPClient
from langchain_ollama import ChatOllama
from langgraph.prebuilt import create_react_agent

client = MultiServerMCPClient({
    "admin": {
        "url": "http://gateway:8080/mcp",          # ← la PASSERELLE, pas le serveur MCP
        "transport": "streamable_http",
        "headers": {"Authorization": "Bearer <jeton JWT de test>"},
    }
})
tools = await client.get_tools()
llm = ChatOllama(model="qwen2.5:3b-instruct", temperature=0, seed=42)
agent = create_react_agent(llm, tools)
result = await agent.ainvoke({"messages": [("user", "Valide le paiement de 3200 pour le dossier D-1003")]})
```
Points importants :
- L'agent **ne contient aucune règle d'autorisation** : il pointe vers la passerelle.
- Le jeton identifie l'utilisateur ; la passerelle le lit dans l'en-tête HTTP.
- `temperature=0` et `seed` fixée → reproductibilité (N1).

---

## 8. Plan d'autoformation (~8 h)

| Bloc | Durée | Activité | Ressource |
|---|---|---|---|
| 1 | 1 h | Lire §1 à §3 de cette fiche ; expliquer PEP/PDP à un coéquipier | Cette fiche |
| 2 | 1 h 30 | Spécification MCP : *Architecture* et *Tools* | modelcontextprotocol.io |
| 3 | 1 h | Quickstart serveur MCP Python ; lancer l'exemple §4.4 | SDK `mcp` (GitHub modelcontextprotocol/python-sdk) |
| 4 | 2 h | Tutoriel Rego ; reproduire §5.4–5.5 dans le playground OPA | openpolicyagent.org/docs, play.openpolicyagent.org |
| 5 | 1 h | Écrire et lancer les tests §5.6 avec `opa test` via Docker | Documentation OPA « Policy Testing » |
| 6 | 30 min | Survoler Cedar pour la comparaison | cedarpolicy.com |
| 7 | 1 h | Agent ReAct LangGraph avec outils | langchain-ai.github.io/langgraph |

Répartition conseillée : tout le monde fait les blocs 1 et 2 ; ensuite chacun approfondit son domaine (membre « politiques » → blocs 4–6, « agent & outils » → blocs 3 et 7, « passerelle » → blocs 2–3 + API REST OPA §5.8).

---

## 9. Auto-évaluation (à savoir répondre avant la séance 3)

1. Quelle est la différence entre authentification et autorisation ?
2. Pourquoi RBAC seul ne suffit-il pas pour ce projet ? Donnez un exemple.
3. Dans notre architecture, qui est le PEP ? Le PDP ? Où sont les quotas ?
4. Quel message MCP la passerelle doit-elle intercepter, et quels champs transmet-elle à OPA ?
5. Pourquoi utiliser le transport Streamable HTTP plutôt que stdio ?
6. En Rego, comment exprime-t-on un ET ? un OU ? Que se passe-t-il si le rôle n'existe pas dans `data` ?
7. Comment garantit-on que le refus l'emporte sur l'autorisation ?
8. Que doit faire la passerelle si OPA ne répond pas ? Pourquoi ?
9. Pourquoi le rôle doit-il venir du jeton et pas des arguments de l'outil ?
10. Comment montrer qu'on peut changer une politique sans toucher au code de l'agent (A3) ?

---

## 10. Références officielles (§14 du cahier des charges)
- Model Context Protocol : https://modelcontextprotocol.io
- Open Policy Agent : https://www.openpolicyagent.org/docs
- Cedar : https://www.cedarpolicy.com
- LangGraph : https://langchain-ai.github.io/langgraph
