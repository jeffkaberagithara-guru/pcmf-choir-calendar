from pathlib import Path
import base64
import struct
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
SOURCE = PUBLIC / "PCMF Logo.png"
FITTED = PUBLIC / "pcmf-logo-fitted.png"
FITTED_LIGHT = PUBLIC / "pcmf-logo-fitted-light.png"
ICONS = PUBLIC / "icons"
ICONS.mkdir(parents=True, exist_ok=True)

PORCELAIN = (244, 240, 232, 255)
AUBERGINE = (43, 34, 51, 255)
MOONLIGHT = (243, 239, 231, 255)
CANVAS_SIZE = 320
FILL = 0.96
EDGE_PADDING = 2

source = Image.open(SOURCE).convert("RGBA")

alpha = source.getchannel("A")
left, top, right, bottom = alpha.getbbox() or (0, 0, source.width, source.height)
left = max(0, left - EDGE_PADDING)
top = max(0, top - EDGE_PADDING)
right = min(source.width, right + EDGE_PADDING)
bottom = min(source.height, bottom + EDGE_PADDING)
cropped = source.crop((left, top, right, bottom))

max_side = round(CANVAS_SIZE * FILL)
scale = min(max_side / cropped.width, max_side / cropped.height)
fitted_width = max(1, round(cropped.width * scale))
fitted_height = max(1, round(cropped.height * scale))
resized = cropped.resize((fitted_width, fitted_height), Image.Resampling.LANCZOS)

fitted = Image.new("RGBA", (CANVAS_SIZE, CANVAS_SIZE), (0, 0, 0, 0))
fitted.alpha_composite(resized, (
    (CANVAS_SIZE - fitted_width) // 2,
    (CANVAS_SIZE - fitted_height) // 2,
))
fitted.save(FITTED, optimize=True)

fitted_light = fitted.copy()
light_pixels = fitted_light.load()
for y in range(fitted_light.height):
    for x in range(fitted_light.width):
        red, green, blue, alpha = light_pixels[x, y]
        if alpha == 0:
            continue
        luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255
        if luminance < 0.32:
            light_pixels[x, y] = (MOONLIGHT[0], MOONLIGHT[1], MOONLIGHT[2], alpha)
fitted_light.save(FITTED_LIGHT, optimize=True)

encoded = base64.b64encode(FITTED.read_bytes()).decode("ascii")
source_width, source_height = fitted.size


def render(size: int, maskable: bool = False) -> Image.Image:
    image = Image.new("RGBA", (size, size), PORCELAIN)
    inset = int(size * 0.14) if maskable else int(size * 0.04)
    available = size - inset * 2
    scale = min(available / source_width, available / source_height)
    width = max(1, round(source_width * scale))
    height = max(1, round(source_height * scale))
    icon_logo = fitted.resize((width, height), Image.Resampling.LANCZOS)
    left = (size - width) // 2
    top = (size - height) // 2
    image.alpha_composite(icon_logo, (left, top))
    if not maskable and size >= 32:
        draw = ImageDraw.Draw(image)
        radius = max(4, size // 8)
        draw.rounded_rectangle(
            [2, 2, size - 3, size - 3],
            radius=radius,
            outline=AUBERGINE,
            width=max(1, size // 64),
        )
    return image


def bmp_icon_payload(image: Image.Image) -> bytes:
    width, height = image.size
    header = struct.pack(
        "<IiiHHIIiiII",
        40, width, height * 2, 1, 32, 0, width * height * 4, 0, 0, 0, 0,
    )
    pixels = bytearray()
    for y in reversed(range(height)):
        for x in range(width):
            red, green, blue, alpha = image.getpixel((x, y))
            pixels.extend((blue, green, red, alpha))
    mask = bytes(((width + 31) // 32) * 4 * height)
    return header + bytes(pixels) + mask


def write_ico(path: Path, images: list[Image.Image]) -> None:
    header = struct.pack("<HHH", 0, 1, len(images))
    offset = 6 + 16 * len(images)
    entries = bytearray()
    payload = bytearray()
    for image in images:
        data = bmp_icon_payload(image)
        width = 0 if image.width >= 256 else image.width
        height = 0 if image.height >= 256 else image.height
        entries.extend(struct.pack("<BBBBHHII", width, height, 0, 0, 1, 32, len(data), offset))
        payload.extend(data)
        offset += len(data)
    path.write_bytes(header + bytes(entries) + bytes(payload))


logo_svg = (
    f'<svg xmlns="http://www.w3.org/2000/svg" width="{source_width}" height="{source_height}" '
    f'viewBox="0 0 {source_width} {source_height}">'
    f'<image width="{source_width}" height="{source_height}" href="data:image/png;base64,{encoded}"/>'
    "</svg>\n"
)
(PUBLIC / "pcmf-logo.svg").write_text(logo_svg, encoding="utf-8")

favicon_svg = (
    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">'
    '<rect width="64" height="64" rx="14" fill="#F4F0E8"/>'
    '<rect x="1" y="1" width="62" height="62" rx="13" fill="none" stroke="#2B2233" stroke-width="2"/>'
    f'<image x="3" y="3" width="58" height="58" href="data:image/png;base64,{encoded}"/>'
    "</svg>\n"
)
(PUBLIC / "favicon.svg").write_text(favicon_svg, encoding="utf-8")

for name, size, maskable in [
    ("favicon-16.png", 16, False),
    ("favicon-32.png", 32, False),
    ("favicon-48.png", 48, False),
    ("apple-touch-icon.png", 180, False),
    ("icon-192.png", 192, False),
    ("icon-512.png", 512, False),
    ("icon-maskable-512.png", 512, True),
]:
    render(size, maskable).save(ICONS / name, optimize=True)
    print(f"wrote {ICONS / name}")

render(180).save(PUBLIC / "apple-icon.png", optimize=True)
print(f"wrote {PUBLIC / 'apple-icon.png'}")

write_ico(PUBLIC / "favicon.ico", [render(16), render(32), render(48)])
print(f"wrote {PUBLIC / 'favicon.ico'}")
print(f"wrote {FITTED}")
print(f"wrote {FITTED_LIGHT}")
print(f"wrote {PUBLIC / 'pcmf-logo.svg'}")
print(f"wrote {PUBLIC / 'favicon.svg'}")
