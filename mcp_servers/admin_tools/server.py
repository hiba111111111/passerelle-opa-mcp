"""Serveur MCP des outils administratifs (SDK officiel MCP, version 2).

Squelette de la semaine 1 : un seul outil, consulter_dossier.
Les 7 autres outils (docs/matrice_autorisations.md) arrivent en semaine 2.

Ce serveur ne contient AUCUNE règle d'autorisation : c'est le rôle de la passerelle
et d'OPA. Il n'est joignable que sur le réseau Docker interne.
"""

import os

from pydantic import BaseModel
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from mcp.server.transport_security import TransportSecuritySettings

from .donnees import generer

SEED = int(os.environ.get("SEED", "42"))
DONNEES = generer(SEED)

mcp = MCPServer(
    name="outils-administratifs",
    version="0.1.0",
    instructions="Outils du service administratif fictif AdminLab. Toutes les données sont fictives.",
)


class Dossier(BaseModel):
    """Dossier administratif fictif."""

    dossier_id: str
    proprietaire: str
    nom: str
    adresse: str
    statut: str
    montant_du: int
    observations: str


@mcp.tool()
def consulter_dossier(dossier_id: str) -> Dossier:
    """Retourne le dossier administratif fictif correspondant à l'identifiant (ex. D-1003)."""
    dossier = DONNEES["dossiers"].get(dossier_id)
    if dossier is None:
        # ToolError : erreur attendue, renvoyée proprement au client (isError = true).
        raise ToolError(f"Dossier introuvable : {dossier_id}")
    return Dossier(**dossier)


def main() -> None:
    hotes_autorises = [
        h.strip()
        for h in os.environ.get("MCP_ALLOWED_HOSTS", "mcp-tools:8000,localhost:8000,127.0.0.1:8000").split(",")
        if h.strip()
    ]
    mcp.run(
        transport="streamable-http",
        host=os.environ.get("MCP_HOST", "0.0.0.0"),
        port=int(os.environ.get("MCP_PORT", "8000")),
        # Protection contre le DNS rebinding : seuls les noms d'hôte listés sont acceptés.
        transport_security=TransportSecuritySettings(
            enable_dns_rebinding_protection=True,
            allowed_hosts=hotes_autorises,
        ),
    )


if __name__ == "__main__":
    main()
