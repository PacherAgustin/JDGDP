# Achica las texturas y arma las que faltan. Se corre a mano. Ver herramientas/LEEME.md.
import sys, numpy as np
from PIL import Image
base, sal = sys.argv[1], sys.argv[2]
tex = f'{base}/src/tex/'
def guarda(im, n, q=80): im.save(f'{sal}/{n}.webp', quality=q, method=6)
def abre(p, t): return Image.open(p).convert('RGB').resize((t, t), Image.LANCZOS)

guarda(abre(tex+'leafy_grass.jpg', 1024), 'pasto', 72)
guarda(abre(tex+'forest_leaves_02.jpg', 1024), 'bosque', 72)
guarda(abre(tex+'ganges_river_pebbles.jpg', 1024), 'guijarros', 74)
guarda(abre(tex+'ganges_river_pebbles_n.jpg', 512), 'guijarros_n', 82)
guarda(abre(tex+'forrest_ground_01_n.jpg', 512), 'suelo_n', 82)
guarda(abre(tex+'bark_brown_02.jpg', 512), 'corteza', 80)
guarda(abre(tex+'bark_brown_02_n.jpg', 512), 'corteza_n', 82)
for m, n in (('rock_moss_set_02','roca'), ('dead_tree_trunk','caido'), ('tree_stump_01','tocon')):
    guarda(abre(f'{base}/src/{m}/textures/{m}_diff_1k.jpg', 1024 if n == 'roca' else 512), n, 78)
    guarda(abre(f'{base}/src/{m}/textures/{m}_nor_gl_1k.jpg', 512), n+'_n', 82)

# Atlas de hojas: 2 x 2 especies, con el color extendido más allá del borde para que no aparezcan halos.
atlas = Image.new('RGBA', (1024, 1024))
hojas = f'{base}/node_modules/@dgreenheck/ez-tree/src/lib/assets/leaves/'
for i, n in enumerate(('oak', 'ash', 'aspen', 'pine')):
    im = Image.open(hojas+n+'_color.png').convert('RGBA').resize((512, 512), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32) / 255
    rgb, al = a[..., :3], a[..., 3:]
    lleno, peso = rgb*al, al.copy()
    for r in (2, 6, 20, 60):
        g = np.exp(-2*(np.pi*r)**2*(np.fft.fftfreq(512)[:, None]**2 + np.fft.fftfreq(512)[None]**2))[..., None]
        def b(x): return np.real(np.fft.ifft2(np.fft.fft2(x, axes=(0, 1))*g, axes=(0, 1)))
        bl, bp = b(lleno), b(peso)
        lleno = np.where(peso > .02, lleno, bl); peso = np.where(peso > .02, peso, bp)
    fin = np.clip(np.where(al > .6, rgb, lleno/np.maximum(peso, 1e-4)), 0, 1)
    if n == 'aspen':  # viene amarilla de otoño: se pasa a verde neutro y el juego la tiñe según la estación
        l = fin @ np.array([.3, .55, .15]); fin = np.clip(np.stack([l*.72, l*.95, l*.42], -1), 0, 1)
    im = Image.fromarray((np.concatenate([fin, al], -1)*255).astype(np.uint8), 'RGBA')
    atlas.paste(im, ((i % 2)*512, (i//2)*512))
atlas.save(f'{sal}/hojas.webp', quality=82, method=6, exact=True, alpha_quality=90)

# Ondas del agua: relieve que se repite sin que se note la unión.
N = 256; rng = np.random.default_rng(7)
f = np.fft.fftfreq(N)*N; kx, ky = np.meshgrid(f, f); k = np.hypot(kx, ky); k[0, 0] = 1
esp = np.fft.fft2(rng.standard_normal((N, N))) * np.exp(-((np.log(k)-np.log(9))**2)/.55) / k**.6
h = np.real(np.fft.ifft2(esp)); h /= h.std()
gx = (np.roll(h, -1, 1)-np.roll(h, 1, 1)); gy = (np.roll(h, -1, 0)-np.roll(h, 1, 0)); e = 2.2/np.hypot(gx, gy).std()
n = np.stack([-gx*e*.35, -gy*e*.35, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
guarda(Image.fromarray(((n*.5+.5)*255).astype(np.uint8)), 'ondas_n', 90)
