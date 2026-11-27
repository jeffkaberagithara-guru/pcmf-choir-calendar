from pathlib import Path
import base64
import shutil
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
SOURCE = PUBLIC / "PCMF Logo.png"
ICONS = PUBLIC / "icons"
ICONS.mkdir(parents=True, exist_ok=True)

source_bytes = SOURCE.read_bytes()
source = Image.open(SOURCE).convert("RGBA")
size = source.size[0]

exact_copies = [
    PUBLIC / "pcmf-logo-fitted.png",
    PUBLIC / "pcmf-logo-fitted-light.png",
]
for path in exact_copies:
    shutil.copyfile(SOURCE, path)
    print(f"wrote {path}")

encoded = base64.b64encode(source_bytes).decode("ascii")
svg = (
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
    f'width="{size}" height="{size}" viewBox="0 0 {size} {size}">'
    f'<image width="{size}" height="{size}" '
    f'href="data:image/png;base64,{encoded}" '
    f'xlink:href="data:image/png;base64,{encoded}"/>'
    "</svg>\n"
)
for path in (PUBLIC / "pcmf-logo.svg", PUBLIC / "favicon.svg"):
    path.write_text(svg, encoding="utf-8")
    print(f"wrote {path}")

icon_sizes = [
    ("favicon-16.png", 16),
    ("favicon-32.png", 32),
    ("favicon-48.png", 48),
    ("apple-touch-icon.png", 180),
    ("icon-192.png", 192),
    ("icon-512.png", 512),
    ("icon-maskable-512.png", 512),
]
for name, target in icon_sizes:
    path = ICONS / name
    source.resize((target, target), Image.Resampling.LANCZOS).save(path, optimize=True)
    print(f"wrote {path}")

apple_icon = PUBLIC / "apple-icon.png"
source.resize((180, 180), Image.Resampling.LANCZOS).save(apple_icon, optimize=True)
print(f"wrote {apple_icon}")

favicon = PUBLIC / "favicon.ico"
source.save(favicon, format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])
print(f"wrote {favicon}")
