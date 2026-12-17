"""Dessine les icônes de remplacement de Sentinelle Alerte (alerte urgente, météo).
Même géométrie que l'icône normale : carré arrondi plein, épingle blanche.
Usage : python3 dessiner.py <dossier res>"""
import math, sys, os
import cairocffi as cairo

BLEU = (29/255, 86/255, 165/255)
ROUGE_FOND = (198/255, 40/255, 40/255)
ROUGE_POINT = (211/255, 47/255, 47/255)
METEO = (2/255, 119/255, 189/255)
BLANC = (1, 1, 1)
TAILLES = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}


def fond(cr, couleur):
    r = 41
    cr.new_path()
    cr.arc(192 - r, r, r, -math.pi / 2, 0)
    cr.arc(192 - r, 192 - r, r, 0, math.pi / 2)
    cr.arc(r, 192 - r, r, math.pi / 2, math.pi)
    cr.arc(r, r, r, math.pi, 3 * math.pi / 2)
    cr.close_path()
    cr.set_source_rgb(*couleur)
    cr.fill()


def epingle(cr, cx, cy, rayon, pointe):
    # cercle de centre (cx, cy) raccordé par deux tangentes à la pointe (cx, pointe)
    d = pointe - cy
    a = math.asin(rayon / d)          # angle entre l'axe et la tangente
    t = math.pi / 2 - a               # angle du point de tangence depuis la verticale
    cr.new_path()
    cr.move_to(cx, pointe)
    cr.arc(cx, cy, rayon, math.pi / 2 + t, math.pi / 2 - t + 2 * math.pi)
    cr.close_path()


def nuage(cr, x, y, s):
    cr.new_path()
    cr.arc(x - 0.55 * s, y + 0.05 * s, 0.42 * s, 0, 2 * math.pi)
    cr.new_sub_path()
    cr.arc(x, y - 0.22 * s, 0.6 * s, 0, 2 * math.pi)
    cr.new_sub_path()
    cr.arc(x + 0.6 * s, y + 0.08 * s, 0.4 * s, 0, 2 * math.pi)
    cr.new_sub_path()
    cr.rectangle(x - 0.55 * s, y + 0.05 * s, 1.15 * s, 0.43 * s)


def icone(variante, taille):
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, taille, taille)
    cr = cairo.Context(surf)
    cr.scale(taille / 192, taille / 192)
    if variante == "alerte":
        fond(cr, ROUGE_FOND)
        epingle(cr, 95.5, 77, 38, 151)
        cr.set_source_rgb(*BLANC)
        cr.fill()
        # point d'exclamation dans la tête de l'épingle
        cr.set_source_rgb(*ROUGE_FOND)
        cr.new_path()
        cr.move_to(89.5, 52); cr.line_to(101.5, 52); cr.line_to(99, 86); cr.line_to(92, 86); cr.close_path()
        cr.fill()
        cr.arc(95.5, 97, 6.5, 0, 2 * math.pi)
        cr.fill()
    else:  # météo
        fond(cr, METEO)
        epingle(cr, 80, 68, 33, 133)
        cr.set_source_rgb(*BLANC)
        cr.fill()
        cr.set_source_rgb(*ROUGE_POINT)
        cr.arc(80, 68, 14, 0, 2 * math.pi)
        cr.fill()
        # nuage détouré de la couleur du fond pour se détacher de l'épingle
        nuage(cr, 128, 114, 30)
        cr.set_source_rgb(*METEO)
        cr.set_line_width(12)
        cr.set_line_join(cairo.LINE_JOIN_ROUND)
        cr.stroke_preserve()
        cr.set_source_rgb(*BLANC)
        cr.fill()
        # gouttes de pluie
        cr.set_line_cap(cairo.LINE_CAP_ROUND)
        cr.set_line_width(6)
        for gx in (113, 130, 147):
            cr.move_to(gx, 143); cr.line_to(gx - 5, 158)
        cr.stroke()
    return surf


if __name__ == "__main__":
    res = sys.argv[1]
    for d, t in TAILLES.items():
        for v in ("alerte", "meteo"):
            dossier = os.path.join(res, "mipmap-" + d)
            os.makedirs(dossier, exist_ok=True)
            icone(v, t).write_to_png(os.path.join(dossier, "ic_launcher_" + v + ".png"))
