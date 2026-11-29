"""Test de fumée : un client MCP liste les outils et appelle consulter_dossier.

Lancement : docker compose run --rm mcp-smoke
Code de sortie 0 si tout est conforme, 1 sinon.
"""

import asyncio
import os
import sys

from mcp import Client

URL = os.environ.get("MCP_SERVER_URL", "http://mcp-tools:8000/mcp")


async def main() -> int:
    erreurs = []
    async with Client(URL) as client:
        outils = await client.list_tools()
        noms = [t.name for t in outils.tools]
        print("Outils exposés :", noms)
        if "consulter_dossier" not in noms:
            erreurs.append("consulter_dossier absent")

        ok = await client.call_tool("consulter_dossier", {"dossier_id": "D-1003"})
        print("consulter_dossier(D-1003) :", ok.structured_content)
        if ok.is_error or not ok.structured_content or ok.structured_content.get("dossier_id") != "D-1003":
            erreurs.append("appel valide en échec")

        inconnu = await client.call_tool("consulter_dossier", {"dossier_id": "D-9999"})
        print("consulter_dossier(D-9999) : erreur =", inconnu.is_error, "|", inconnu.content[0].text)
        if not inconnu.is_error:
            erreurs.append("un dossier inconnu aurait dû renvoyer une erreur")

    print("RÉSULTAT :", "OK" if not erreurs else f"ÉCHEC {erreurs}")
    return 0 if not erreurs else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
