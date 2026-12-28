# Texturas de los edificios para los gráficos altos: paja, veta de madera y piedra, sin color propio (el color lo pone cada pieza).
# Uso: python3 herramientas/preparar-obra.py CARPETA src/recursos . En CARPETA van, en 1K y JPG, thatch_roof_angled, white_oak_veneer y rock_01 (color, y relieve con "_n").
import sys
import numpy as np
from PIL import Image, ImageFilter
base, sal = sys.argv[1:3]
for origen, nombre, fuerza in (('thatch_roof_angled', 'paja', 0.17), ('white_oak_veneer', 'veta', 0.16), ('rock_01', 'piedra', 0.15)):
    g = Image.open(f'{base}/{origen}.jpg').convert('L').resize((512, 512), Image.LANCZOS)
    ancho = Image.new('L', (1536, 1536)); [ancho.paste(g, (x * 512, y * 512)) for x in range(3) for y in range(3)]  # se repite para que el borde también empalme
    a, liso = np.asarray(g, float), np.asarray(ancho.filter(ImageFilter.GaussianBlur(60)).crop((512, 512, 1024, 1024)), float)
    d = a - liso; d = 0.5 + d / d.std() * fuerza  # sin manchas grandes, con el promedio justo en el medio
    Image.fromarray((np.clip(d, 0, 1) * 255).astype('uint8')).convert('RGB').save(f'{sal}/{nombre}.webp', quality=78, method=6)
    if nombre != 'veta': Image.open(f'{base}/{origen}_n.jpg').convert('RGB').resize((512, 512), Image.LANCZOS).save(f'{sal}/{nombre}_n.webp', quality=78, method=6)
