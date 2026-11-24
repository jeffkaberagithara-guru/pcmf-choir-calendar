"""Generate the PCMF Choir PWA icon set offline. Requires Pillow."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

FOREST = (23, 59, 50)
IVORY = (247, 245, 239)
GOLD = (193, 139, 71)


def font(size: int):
    candidates = [
        "C:/Windows/Fonts/georgiab.ttf",
        "C:/Windows/Fonts/timesbd.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    ]
    for candidate in candidates:
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


def draw_icon(size: int, maskable: bool = False) -> Image.Image:
    image = Image.new("RGBA", (size, size), FOREST + (255,))
    draw = ImageDraw.Draw(image)
    inset = int(size * (0.18 if maskable else 0.10))
    pad = int(size * 0.085)
    draw.rounded_rectangle(
        [pad, pad, size - pad, size - pad],
        radius=int(size * 0.075),
        outline=IVORY + (210,),
        width=max(2, size // 128),
    )
    draw.line(
        [(pad + inset // 2, pad + int(size * 0.24)), (size - pad - inset // 2, pad + int(size * 0.24))],
        fill=GOLD + (255,),
        width=max(2, size // 180),
    )
    text = "P"
    face = font(int(size * 0.40))
    box = draw.textbbox((0, 0), text, font=face)
    width = box[2] - box[0]
    height = box[3] - box[1]
    draw.text(
        ((size - width) / 2 - box[0], (size - height) / 2 - box[1] + size * 0.045),
        text,
        font=face,
        fill=IVORY + (255,),
    )
    dot = max(3, size // 64)
    cx, cy = size / 2 + width * 0.52, size / 2 + size * 0.10
    draw.ellipse([cx - dot, cy - dot, cx + dot, cy + dot], fill=GOLD + (255,))
    return image


for name, size, maskable in [
    ("icon-192.png", 192, False),
    ("icon-512.png", 512, False),
    ("icon-maskable-512.png", 512, True),
    ("apple-touch-icon.png", 180, False),
    ("favicon-32.png", 32, False),
]:
    draw_icon(size, maskable).save(OUT / name, optimize=True)
    print(f"wrote {OUT / name}")
