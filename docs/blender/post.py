"""Post-process raw Cycles PNGs into the final WebP set + contact sheet. Pillow + numpy only."""
import os, sys, json, io
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
R = os.path.join(HERE, 'renders')  # rendus bruts (PNG), à côté des scripts
D = os.path.join(HERE, 'sortie')  # WebP finals : à comparer puis copier dans assets/img/3d/
os.makedirs(D, exist_ok=True)
SCENES = {'hero': ('hero-jour', 'hero-fil'), 'hero-m': ('hero-jour-m', 'hero-fil-m'), 'dessus': ('dessus-jour', 'dessus-fil')}
INGS = ['tomate', 'basilic', 'olive', 'champignon', 'poivron', 'mozzarella', 'oignon', 'piment']
WIRE_BG = (3, 18, 14)
report = {}


def save_webp(im, name, q, limit, **kw):
    path = os.path.join(D, name + '.webp')
    while True:
        im.save(path, 'WEBP', quality=q, method=6, **kw)
        kb = os.path.getsize(path) / 1024
        if kb <= limit or q <= 50:
            break
        q -= 4
    report[name + '.webp'] = (im.size, round(kb, 1), q)
    print(name, im.size, round(kb, 1), 'KB q', q)


def vignette(a, strength):
    h, w = a.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    r = np.sqrt(((x - w / 2) / (w / 2)) ** 2 + ((y - h / 2) / (h / 2)) ** 2) / 1.414
    return a * (1 - strength * np.clip((r - 0.45) / 0.55, 0, 1) ** 2)[..., None]


def beauty(src, name, vig):
    p = os.path.join(R, src + '_beauty.png')
    if not os.path.exists(p):
        return
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32) / 255
    # gentle S-curve + saturation, then vignette toward the dark backdrop
    a = np.clip(a, 0, 1)
    a = a + 0.10 * (a - 0.5) * (1 - np.abs(2 * a - 1))
    g = a.mean(axis=2, keepdims=True)
    a = np.clip(g + (a - g) * 1.08, 0, 1)
    a = vignette(a, vig)
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    save_webp(im, name, 92, 350)


def bloom_rgb(a, radii=((2.0, 0.55), (9.0, 0.45), (30.0, 0.30))):
    base = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    out = a.copy()
    for rad, k in radii:
        b = np.asarray(base.filter(ImageFilter.GaussianBlur(rad))).astype(np.float32) / 255
        out = 1 - (1 - out) * (1 - np.clip(b * k, 0, 1))
    return out


def wire(src, name):
    p = os.path.join(R, src + '_wire.png')
    if not os.path.exists(p):
        return
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32) / 255
    bgc = np.array(WIRE_BG, np.float32) / 255
    sig = np.clip(a - bgc, 0, 1)           # light above the flat ground
    sig = bloom_rgb(sig)
    out = bgc + sig * (1 - bgc)
    im = Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8))
    save_webp(im, name, 88, 350)


def cutout(name):
    pf = os.path.join(R, 'ing_%s_beauty.png' % name); pm = os.path.join(R, 'ing_%s_beauty_matte.png' % name)
    if not (os.path.exists(pf) and os.path.exists(pm)):
        return
    f = np.asarray(Image.open(pf).convert('RGBA')).astype(np.float32) / 255
    m = np.asarray(Image.open(pm).convert('RGBA')).astype(np.float32) / 255
    af, ao = f[..., 3], np.minimum(m[..., 3], f[..., 3])
    sh = np.clip((af - ao - 0.06) / 0.94, 0, 1) * 0.55
    na = np.clip(ao + sh, 0, 1)
    prem = f[..., :3] * ao[..., None]          # object colour only, shadow is black
    # bbox of everything visible
    ys, xs = np.where(na > 0.012)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    ys, xs = np.where(ao > 0.5)
    ox0, ox1, oy0, oy1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    # scale so that the object itself spans ~80 % (720 px) but everything (shadow) fits in 880
    s = min(1.0, 720 / max(ox1 - ox0, oy1 - oy0), 880 / max(x1 - x0, y1 - y0))
    tr = dict(box=[int(x0), int(y0), int(x1), int(y1)], scale=float(s))
    json.dump(tr, open(os.path.join(R, 'ing_%s_fit.json' % name), 'w'))
    rgba = np.dstack([prem, na])
    im = fit(rgba, tr)
    obj_frac = max(ox1 - ox0, oy1 - oy0) * s / 900
    print(name, 'box', tr, 'frame-edge-touch', x0 == 0 or y0 == 0 or x1 == na.shape[1] or y1 == na.shape[0])
    save_webp(im, name, 86, 120, alpha_quality=92)
    report[name + '.webp'] += (round(obj_frac, 2),)
    # wire twin
    pw = os.path.join(R, 'ing_%s_wire.png' % name)
    if os.path.exists(pw):
        w = np.asarray(Image.open(pw).convert('RGBA')).astype(np.float32) / 255
        wp = w[..., :3] * w[..., 3:4]
        wa = w[..., 3]
        # glow in premultiplied space
        pim = Image.fromarray((np.clip(np.dstack([wp, wa]), 0, 1) * 255).astype(np.uint8), 'RGBA')
        for rad, k in ((3.0, 0.55), (12.0, 0.40)):
            b = np.asarray(pim.filter(ImageFilter.GaussianBlur(rad))).astype(np.float32) / 255
            wp = 1 - (1 - wp) * (1 - b[..., :3] * k)
            wa = 1 - (1 - wa) * (1 - b[..., 3] * k)
        im = fit(np.dstack([wp, wa]), tr)
        save_webp(im, name + '-fil', 80, 120, alpha_quality=55)


def fit(rgba_premult, tr):
    x0, y0, x1, y1 = tr['box']; s = tr['scale']
    c = rgba_premult[y0:y1, x0:x1]
    im = Image.fromarray((np.clip(c, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')  # premultiplied
    w, h = max(1, round((x1 - x0) * s)), max(1, round((y1 - y0) * s))
    if s < 1.0:
        im = im.resize((w, h), Image.LANCZOS)
    cv = Image.new('RGBA', (900, 900), (0, 0, 0, 0))
    cv.paste(im, ((900 - im.size[0]) // 2, (900 - im.size[1]) // 2))
    a = np.asarray(cv).astype(np.float32) / 255
    al = a[..., 3:4]
    rgb = np.where(al > 1e-4, a[..., :3] / np.maximum(al, 1e-4), 0)
    return Image.fromarray((np.clip(np.dstack([rgb, al]), 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')


for src, (b, w) in SCENES.items():
    beauty(src, b, 0.55 if src != 'dessus' else 0.35)
    wire(src, w)
for n in INGS:
    cutout(n)
json.dump(report, open(os.path.join(R, 'report.json'), 'w'), indent=1)

# ---------------------------------------------------------------- contact sheet
files = sorted(f for f in os.listdir(D) if f.endswith('.webp'))
order = [f for f in ['hero-jour.webp', 'hero-fil.webp', 'dessus-jour.webp', 'dessus-fil.webp', 'hero-jour-m.webp', 'hero-fil-m.webp'] if f in files]
order += [f for f in files if f not in order]
CW, CH, PAD = 480, 360, 12
cols = 4
rows = (len(order) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (CW + PAD) + PAD, rows * (CH + 28 + PAD) + PAD), (40, 40, 40))
dr = ImageDraw.Draw(sheet)
for i, f in enumerate(order):
    im = Image.open(os.path.join(D, f))
    x = PAD + (i % cols) * (CW + PAD); y = PAD + (i // cols) * (CH + 28 + PAD)
    cell = Image.new('RGB', (CW, CH), (238, 238, 238) if im.mode == 'RGBA' and '-fil' not in f else (6, 36, 29))
    t = im.copy(); t.thumbnail((CW, CH), Image.LANCZOS)
    if t.mode == 'RGBA':
        cell.paste(t, ((CW - t.size[0]) // 2, (CH - t.size[1]) // 2), t)
    else:
        cell.paste(t, ((CW - t.size[0]) // 2, (CH - t.size[1]) // 2))
    sheet.paste(cell, (x, y))
    dr.text((x, y + CH + 6), '%s  %dx%d  %.0f KB' % (f, im.size[0], im.size[1], os.path.getsize(os.path.join(D, f)) / 1024), fill=(230, 230, 230))
sheet.save(os.path.join(R, 'sheet.png'))
print('sheet', sheet.size)
