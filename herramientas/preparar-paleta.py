# Arma src/datos/paleta.json a partir de imágenes del juego sin paleta (pix.conPaleta = false), en las cuatro estaciones.
# Uso: python3 preparar-paleta.py salida.json cantidad imagen1.png imagen2.png ...
import sys, json, numpy as np
from PIL import Image
sal, n, fotos = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
def oklab(c):
    c = np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
    m = np.cbrt(c @ np.array([[.4122214708,.5363325363,.0514459929],[.2119034982,.6806995451,.1073969566],[.0883024619,.2817188376,.6299787005]]).T)
    return m @ np.array([[.2104542553,.793617785,-.0040720468],[1.9779984951,-2.428592205,.4505937099],[.0259040371,.7827717662,-.808675766]]).T
px = np.concatenate([np.asarray(Image.open(f).convert('RGB')).reshape(-1, 3) for f in fotos])
q, peso = np.unique(px//6, axis=0, return_counts=True)
rgb = (q*6+3)/255; lab = oklab(rgb)*[1, 1.27, 1.27]; peso = peso**.45  # los colores escasos también cuentan
rng = np.random.default_rng(3); cen = [lab[np.argmax(peso)]]
for _ in range(n-1):
    d = np.min([((lab-c)**2).sum(1) for c in cen], 0); cen.append(lab[rng.choice(len(lab), p=d*peso/(d*peso).sum())])
cen = np.array(cen)
for _ in range(40):
    a = np.argmin(((lab[:, None]-cen[None])**2).sum(2), 1)
    for k in range(n):
        if (a == k).any(): cen[k] = np.average(lab[a == k], axis=0, weights=peso[a == k])
a = np.argmin(((lab[:, None]-cen[None])**2).sum(2), 1)
col = [np.average(rgb[a == k], axis=0, weights=peso[a == k]) for k in range(n) if (a == k).any()]
def tono(c):
    l = oklab(np.array(c)); cr = np.hypot(l[1], l[2]); return (-1 if cr < .025 else int((np.degrees(np.arctan2(l[2], l[1])) % 360)//40), l[0])
grupos = {}
for c in sorted(col, key=tono): grupos.setdefault(tono(c)[0], []).append('#%02x%02x%02x' % tuple(int(round(x*255)) for x in c))
nombres = {-1: 'grises', 0: 'rojos', 1: 'naranjas', 2: 'ocres', 3: 'verdes', 4: 'pinos', 5: 'aguas', 6: 'azules', 7: 'violetas', 8: 'rosas'}
open(sal, 'w').write('{\n' + ',\n'.join(f'  "{nombres[k]}": {json.dumps(v)}' for k, v in grupos.items()) + '\n}\n')
