#!/usr/bin/env python3
"""Generate high-resolution desktop icons and Microsoft Store MSIX visual assets for CloudTime."""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
TAURI_ICONS = ROOT / "src-tauri" / "icons"
MSIX_ASSETS = ROOT / "packaging" / "msix" / "Assets"


def lerp_color(c1, c2, t: float):
    return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(len(c1)))


def draw_cloud_mascot(size: int, bg_color=None, pad_ratio: float = 0.12) -> Image.Image:
    ss = 4
    w = h = size * ss
    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    if bg_color is not None:
        bg_layer = Image.new("RGBA", (w, h), bg_color)
        canvas = bg_layer

    # Build cloud mask on supersampled grid
    mask = Image.new("L", (w, h), 0)
    md = ImageDraw.Draw(mask)

    usable = w * (1 - 2 * pad_ratio)
    ox = (w - usable) / 2
    oy = (h - usable) / 2

    def pt(nx: float, ny: float, nr: float):
        cx = ox + (nx / 200.0) * usable
        cy = oy + (ny / 200.0) * usable
        r = (nr / 200.0) * usable
        md.ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)

    pt(100, 100, 52)
    pt(100, 58, 40)
    pt(66, 74, 36)
    pt(134, 74, 36)
    pt(60, 110, 38)
    pt(140, 110, 38)
    pt(82, 138, 38)
    pt(118, 138, 38)

    # Diagonal linear gradient (#A79BFF -> #355BFF)
    grad = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = grad.load()
    c_start = (167, 155, 255, 255)
    c_end = (53, 91, 255, 255)
    denom = max(1, (w - 1) + (h - 1))
    # Build fast 1D gradient row lookup instead of slow Python loops when huge,
    # keeping size reasonable (<= 2480px)
    for y in range(h):
        for x in range(w):
            t = (x + y) / denom
            px[x, y] = lerp_color(c_start, c_end, t)

    cloud_rgba = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    cloud_rgba.paste(grad, (0, 0), mask)
    canvas = Image.alpha_composite(canvas, cloud_rgba)

    # Eyes: white rounded vertical bars | |
    ed = ImageDraw.Draw(canvas)
    for ex in (76, 108):
        x0 = ox + (ex / 200.0) * usable
        y0 = oy + (76 / 200.0) * usable
        x1 = ox + ((ex + 16) / 200.0) * usable
        y1 = oy + ((76 + 44) / 200.0) * usable
        radius = (8 / 200.0) * usable
        ed.rounded_rectangle([x0, y0, x1, y1], radius=radius, fill=(255, 255, 255, 255))

    return canvas.resize((size, size), Image.Resampling.LANCZOS)


def draw_wide_tile(width: int, height: int) -> Image.Image:
    bg = Image.new("RGBA", (width, height), (21, 29, 46, 255))
    draw = ImageDraw.Draw(bg)
    # Subtle geometric accent blocks
    accent_r = max(8, height // 10)
    draw.rounded_rectangle(
        [int(width * 0.06), int(height * 0.16), int(width * 0.20), int(height * 0.84)],
        radius=accent_r,
        fill=(45, 212, 191, 36),
    )
    draw.rounded_rectangle(
        [int(width * 0.80), int(height * 0.16), int(width * 0.94), int(height * 0.84)],
        radius=accent_r,
        fill=(76, 107, 255, 42),
    )
    emblem_size = int(height * 0.78)
    emblem = draw_cloud_mascot(emblem_size, bg_color=None, pad_ratio=0.06)
    bg.alpha_composite(emblem, ((width - emblem_size) // 2, (height - emblem_size) // 2))
    return bg


def main():
    TAURI_ICONS.mkdir(parents=True, exist_ok=True)
    MSIX_ASSETS.mkdir(parents=True, exist_ok=True)

    # Tauri desktop icons (transparent squircle/cloud)
    for sz in (32, 128, 256, 512):
        img = draw_cloud_mascot(sz, bg_color=None, pad_ratio=0.08)
        img.save(TAURI_ICONS / f"{sz}x{sz}.png")
        if sz == 256:
            img.save(TAURI_ICONS / "128x128@2x.png")
        if sz == 512:
            img.save(TAURI_ICONS / "icon.png")

    icon_base = draw_cloud_mascot(256, bg_color=None, pad_ratio=0.08)
    icon_base.save(
        TAURI_ICONS / "icon.ico",
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )

    # Microsoft Store MSIX visual assets
    tile_bg = (21, 29, 46, 255)  # #151D2E dark navy
    store_specs = {
        "StoreLogo.png": 50,
        "StoreLogo.scale-200.png": 100,
        "Square44x44Logo.png": 44,
        "Square44x44Logo.scale-200.png": 88,
        "Square71x71Logo.png": 71,
        "Square71x71Logo.scale-200.png": 142,
        "Square150x150Logo.png": 150,
        "Square150x150Logo.scale-200.png": 300,
        "Square310x310Logo.png": 310,
        "Square310x310Logo.scale-200.png": 620,
    }
    for name, sz in store_specs.items():
        draw_cloud_mascot(sz, bg_color=tile_bg, pad_ratio=0.18).save(MSIX_ASSETS / name)

    # Unplated taskbar / app list icons
    draw_cloud_mascot(48, bg_color=None, pad_ratio=0.08).save(
        MSIX_ASSETS / "Square44x44Logo.targetsize-48_altform-unplated.png"
    )
    draw_cloud_mascot(256, bg_color=None, pad_ratio=0.08).save(
        MSIX_ASSETS / "Square44x44Logo.targetsize-256_altform-unplated.png"
    )

    # Wide 310x150 tiles
    draw_wide_tile(310, 150).save(MSIX_ASSETS / "Wide310x150Logo.png")
    draw_wide_tile(620, 300).save(MSIX_ASSETS / "Wide310x150Logo.scale-200.png")

    print("Generated icons and MSIX store assets cleanly.")


if __name__ == "__main__":
    main()
