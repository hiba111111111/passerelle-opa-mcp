# Passerelle OPA pour les appels d'outils MCP d'un agent administratif

Projet encadré S9 — EMSI 2026/2027 — Filière IA & Data — Cahier des charges I2
Encadrement : Pr. Lalla Amina Charaf

Une passerelle placée entre un agent d'assistance administrative et ses outils MCP intercepte chaque appel d'outil et le fait **autoriser, refuser ou escalader vers un humain** par un moteur de politiques externe, **Open Policy Agent (OPA)**. Le projet mesure ensuite les blocages, les faux refus et la latence ajoutée.

> **État :** semaine 1 — squelette : OPA avec les règles R01 à R05 (15 tests, couverture 100 %) et un serveur MCP avec l'outil `consulter_dossier`. La passerelle et l'agent arrivent en semaine 2.

## Architecture

```
Utilisateur (jeton JWT) → Agent (LangGraph + Ollama) → Passerelle (PEP) → Serveurs MCP (outils simulés)
                                                            │   ▲
                                                     input  ▼   │  allow / deny / escalate + règle
                                                         OPA (PDP, Rego)
```

Les serveurs MCP ne sont joignables que par la passerelle. Si OPA ne répond pas, l'appel est refusé.

## Structure du dépôt

| Dossier | Contenu |
|---|---|
| `agent/` | Agent LangGraph, client MCP, modèle local via Ollama |
| `mcp_servers/` | Les 8 outils MCP simulés (SDK officiel Python) |
| `gateway/` | Passerelle : interception, appel à OPA, quotas, cache, journal, escalade |
| `policies/` | Politiques Rego, données de politique (`data.json`) et tests unitaires |
| `escalation_ui/` | Interface de validation humaine |
| `data/` | Générateur de données fictives (graine fixe) |
| `eval/` | Jeu des 150 appels, scénarios d'injection, scripts de mesure, résultats datés |
| `docs/` | Plan, note de cadrage, matrice d'autorisations, choix du moteur, fiches d'avancement |

## Prérequis

- Docker et Docker Compose
- Python 3.12 (pour les scripts d'évaluation hors conteneurs)

## Installation et lancement

```bash
cp .env.example .env                    # puis adapter les valeurs localement
docker compose up -d --build            # lance OPA et le serveur MCP
```

| Commande | Rôle |
|---|---|
| `docker compose run --rm policy-tests` | Tests unitaires des politiques (`opa test`) |
| `docker compose run --rm mcp-smoke` | Test de fumée du serveur MCP |
| `docker compose --profile llm up -d` | Ajoute Ollama (modèle local, plusieurs Go) |
| `docker compose restart opa` | Recharge les politiques après une modification (voir ci-dessous) |
| `docker compose down` | Arrête tout |

Interroger OPA directement (accessible seulement depuis ce poste) :

```bash
curl -X POST localhost:8181/v1/data/mcp/authz/decision -H "Content-Type: application/json" \
  -d '{"input":{"subject":{"id":"u-900","role":"admin"},"tool":"supprimer_dossier","args":{"dossier_id":"D-1003"},"resource":{}}}'
# → {"result":{"decision":"escalate","rule_id":"R05", ...}}
```

**Limite connue (Windows) :** OPA est lancé avec `--watch`, mais Docker Desktop ne transmet pas les modifications des fichiers Windows montés. Après avoir modifié `policies/`, lancer `docker compose restart opa` (environ 2 s ; l'agent n'est pas redémarré). Un serveur de bundles interrogé périodiquement est prévu en semaine 3 pour un vrai rechargement à chaud.

Le serveur MCP n'est publié sur aucun port et son réseau Docker n'a pas accès à Internet (laboratoire isolé).

## Documentation

- [Plan du projet](docs/PLAN_PROJET.md)
- [Matrice d'autorisations](docs/matrice_autorisations.md)
- [Choix du moteur : OPA ou Cedar](docs/choix_moteur.md)
- [Fiche d'autoformation](docs/autoformation.md)
- Note de cadrage : `docs/note_de_cadrage.docx`

## Règles du projet

- **Aucun secret dans le dépôt** : le fichier `.env` est exclu, seul `.env.example` est versionné.
- **Données fictives uniquement** : aucune donnée personnelle réelle.
- **Actions sensibles simulées** : aucun paiement ni courriel réel.
- **Laboratoire isolé** : les tests d'attaque visent uniquement l'environnement du projet.
- **Reproductibilité** : versions figées, graines aléatoires fixées, chaque exécution d'évaluation enregistrée.
- Chaque membre committe son propre travail.

## Équipe

| Membre | Rôle |
|---|---|
|  | Agent et outils |
|  | Politiques |
| | Passerelle et infrastructure |
|  | Évaluation et rapport |
