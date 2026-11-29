"""Schéma d'architecture pour la note de cadrage (PNG haute résolution)."""
import sys
from PIL import Image, ImageDraw, ImageFont

out = sys.argv[1]
S = 3  # facteur d'échelle
W, H = 1000 * S, 300 * S
img = Image.new("RGB", (W, H), "white")
d = ImageDraw.Draw(img)
F = "C:/Windows/Fonts/"
fb = ImageFont.truetype(F + "arialbd.ttf", 17 * S)
fr = ImageFont.truetype(F + "arial.ttf", 13 * S)
fs = ImageFont.truetype(F + "ariali.ttf", 12 * S)

GREEN = (0, 133, 63)
LIGHT = (232, 245, 236)
GREY = (90, 90, 90)
ORANGE = (200, 110, 0)
LORANGE = (253, 240, 222)


def box(x, y, w, h, title, lines, fill=LIGHT, edge=GREEN):
    x, y, w, h = x * S, y * S, w * S, h * S
    d.rounded_rectangle([x, y, x + w, y + h], radius=10 * S, fill=fill, outline=edge, width=3 * S)
    tw = d.textlength(title, font=fb)
    d.text((x + (w - tw) / 2, y + 10 * S), title, font=fb, fill=(20, 20, 20))
    for i, ln in enumerate(lines):
        lw = d.textlength(ln, font=fr)
        d.text((x + (w - lw) / 2, y + (36 + 18 * i) * S), ln, font=fr, fill=GREY)


def arrow(x1, y1, x2, y2, label="", above=True, color=GREEN):
    x1, y1, x2, y2 = x1 * S, y1 * S, x2 * S, y2 * S
    d.line([x1, y1, x2, y2], fill=color, width=3 * S)
    import math
    a = math.atan2(y2 - y1, x2 - x1)
    L = 12 * S
    p1 = (x2 - L * math.cos(a - 0.4), y2 - L * math.sin(a - 0.4))
    p2 = (x2 - L * math.cos(a + 0.4), y2 - L * math.sin(a + 0.4))
    d.polygon([(x2, y2), p1, p2], fill=color)
    if label:
        lw = d.textlength(label, font=fs)
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        if x1 == x2:
            d.text((mx + 8 * S, my - 8 * S), label, font=fs, fill=GREY)
        else:
            d.text((mx - lw / 2, my - (22 * S if above else -6 * S)), label, font=fs, fill=GREY)


# Ligne principale
box(10, 20, 170, 80, "Utilisateur fictif", ["jeton JWT", "(id, rôle)"], fill=(245, 245, 245), edge=GREY)
box(230, 20, 200, 80, "Agent", ["LangGraph + Ollama", "client MCP"])
box(510, 20, 220, 80, "Passerelle (PEP)", ["interception tools/call", "quotas · journal · cache"])
box(810, 20, 180, 80, "Serveurs MCP", ["8 outils simulés", "données fictives"])
arrow(180, 60, 230, 60, "")
arrow(430, 60, 510, 60, "tools/call")
arrow(730, 60, 810, 60, "si allow")

# OPA et escalade
box(510, 190, 220, 90, "OPA (PDP)", ["politiques Rego + data.json", "tests opa test"])
box(810, 190, 180, 90, "Escalade humaine", ["file d'attente", "approuver / rejeter"], fill=LORANGE, edge=ORANGE)
arrow(600, 100, 600, 190, "input")
arrow(640, 190, 640, 100, "")
d.text((648 * S, 135 * S), "allow / deny / escalate", font=fs, fill=GREY)
d.text((648 * S, 150 * S), "+ règle appliquée", font=fs, fill=GREY)
arrow(730, 90, 880, 190, "", color=ORANGE)
d.text((835 * S, 118 * S), "si escalate", font=fs, fill=ORANGE)

# Réseau interne
d.text((10 * S, 200 * S), "Tout tourne dans Docker Compose ;", font=fs, fill=GREY)
d.text((10 * S, 218 * S), "les serveurs MCP ne sont joignables", font=fs, fill=GREY)
d.text((10 * S, 236 * S), "que par la passerelle (réseau interne).", font=fs, fill=GREY)
d.text((10 * S, 254 * S), "OPA indisponible → refus (fail-closed).", font=fs, fill=GREY)

img.save(out)
print("ok", img.size)
