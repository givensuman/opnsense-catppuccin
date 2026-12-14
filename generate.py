#!/usr/bin/env python3
"""Generate a Catppuccin theme for every flavor and accent from src/theme.

Usage: python3 -I generate.py [out-dir]    (default: dist/themes)

In CSS, JavaScript and SVG files, @name@ becomes a hex colour and @name-rgb@
becomes "r,g,b". @accent@ is the accent colour of the theme being built. In PNG
files the two marker colours of the template images are replaced by theme
colours.
"""

import re
import shutil
import struct
import sys
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TEMPLATE = ROOT / "src" / "theme"
THEMES = ROOT / "dist" / "themes"

# https://github.com/catppuccin/palette
FLAVORS = {
    "latte": {
        "rosewater": "dc8a78",
        "flamingo": "dd7878",
        "pink": "ea76cb",
        "mauve": "8839ef",
        "red": "d20f39",
        "maroon": "e64553",
        "peach": "fe640b",
        "yellow": "df8e1d",
        "green": "40a02b",
        "teal": "179299",
        "sky": "04a5e5",
        "sapphire": "209fb5",
        "blue": "1e66f5",
        "lavender": "7287fd",
        "text": "4c4f69",
        "subtext1": "5c5f77",
        "subtext0": "6c6f85",
        "overlay2": "7c7f93",
        "overlay1": "8c8fa1",
        "overlay0": "9ca0b0",
        "surface2": "acb0be",
        "surface1": "bcc0cc",
        "surface0": "ccd0da",
        "base": "eff1f5",
        "mantle": "e6e9ef",
        "crust": "dce0e8",
    },
    "frappe": {
        "rosewater": "f2d5cf",
        "flamingo": "eebebe",
        "pink": "f4b8e4",
        "mauve": "ca9ee6",
        "red": "e78284",
        "maroon": "ea999c",
        "peach": "ef9f76",
        "yellow": "e5c890",
        "green": "a6d189",
        "teal": "81c8be",
        "sky": "99d1db",
        "sapphire": "85c1dc",
        "blue": "8caaee",
        "lavender": "babbf1",
        "text": "c6d0f5",
        "subtext1": "b5bfe2",
        "subtext0": "a5adce",
        "overlay2": "949cbb",
        "overlay1": "838ba7",
        "overlay0": "737994",
        "surface2": "626880",
        "surface1": "51576d",
        "surface0": "414559",
        "base": "303446",
        "mantle": "292c3c",
        "crust": "232634",
    },
    "macchiato": {
        "rosewater": "f4dbd6",
        "flamingo": "f0c6c6",
        "pink": "f5bde6",
        "mauve": "c6a0f6",
        "red": "ed8796",
        "maroon": "ee99a0",
        "peach": "f5a97f",
        "yellow": "eed49f",
        "green": "a6da95",
        "teal": "8bd5ca",
        "sky": "91d7e3",
        "sapphire": "7dc4e4",
        "blue": "8aadf4",
        "lavender": "b7bdf8",
        "text": "cad3f5",
        "subtext1": "b8c0e0",
        "subtext0": "a5adcb",
        "overlay2": "939ab7",
        "overlay1": "8087a2",
        "overlay0": "6e738d",
        "surface2": "5b6078",
        "surface1": "494d64",
        "surface0": "363a4f",
        "base": "24273a",
        "mantle": "1e2030",
        "crust": "181926",
    },
    "mocha": {
        "rosewater": "f5e0dc",
        "flamingo": "f2cdcd",
        "pink": "f5c2e7",
        "mauve": "cba6f7",
        "red": "f38ba8",
        "maroon": "eba0ac",
        "peach": "fab387",
        "yellow": "f9e2af",
        "green": "a6e3a1",
        "teal": "94e2d5",
        "sky": "89dceb",
        "sapphire": "74c7ec",
        "blue": "89b4fa",
        "lavender": "b4befe",
        "text": "cdd6f4",
        "subtext1": "bac2de",
        "subtext0": "a6adc8",
        "overlay2": "9399b2",
        "overlay1": "7f849c",
        "overlay0": "6c7086",
        "surface2": "585b70",
        "surface1": "45475a",
        "surface0": "313244",
        "base": "1e1e2e",
        "mantle": "181825",
        "crust": "11111b",
    },
}
# The accents are used for links, focus, primary buttons and the logo.
# Colours that are used as text, or as a fill under text, and so must be readable.
ACCENTS = tuple(FLAVORS["latte"])[:14]


def rgb(h):
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def hex_(c):
    return "".join("%02x" % round(x) for x in c)


def mix(a, b, t):
    """t = 0 gives a, t = 1 gives b."""
    return hex_(x + (y - x) * t for x, y in zip(rgb(a), rgb(b), strict=True))


def contrast(a, b):
    def lum(h):
        c = [x / 255 for x in rgb(h)]
        r, g, b_ = (x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
        return 0.2126 * r + 0.7152 * g + 0.0722 * b_

    hi, lo = sorted((lum(a), lum(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


def toward(colour, target, against, ratio=4.5):
    """Move colour towards target only as far as needed to reach the contrast ratio."""
    for step in range(101):
        c = mix(colour, target, step / 100)
        if contrast(c, against) >= ratio:
            return c
    return target


def palette(flavor, accent):
    p = dict(FLAVORS[flavor])
    light = flavor == "latte"
    # Surfaces. Latte uses its lighter shades so that coloured text stays readable.
    p["raised"] = p["mantle"] if light else p["surface0"]  # inputs, striped rows
    p["hover"] = p["crust"] if light else p["surface1"]
    p["border"] = p["surface0"]
    p["line"] = p["surface0"] if light else p["surface1"]
    # Ends of the scale: the far end from the background is where text moves to.
    far = "000000" if light else "ffffff"
    for name in ACCENTS:
        p[name] = toward(p[name], far, p["line"])
    p["muted"] = toward(p["subtext0"], p["text"], p["line"])
    p["muted-fill"] = p["surface0"] if light else p["surface1"]
    # Softer accent fills for wide areas, with normal text on top.
    for name in (accent, "red"):
        p[name + "-deep"] = toward(mix(p[name], p["base"], 0.55), p["base"], p["text"])
    p["ink-dark"] = p["text"] if light else p["crust"]
    p["ink-light"] = p["base"] if light else p["text"]
    p["accent"], p["accent-deep"] = p[accent], p[accent + "-deep"]
    return p


def read_png(data):
    """Return width, height and pixel bytes of an 8-bit RGBA, non-interlaced PNG."""
    pos, idat, head = 8, b"", None
    while pos < len(data):
        n, kind = struct.unpack(">I4s", data[pos : pos + 8])
        body = data[pos + 8 : pos + 8 + n]
        if kind == b"IHDR":
            head = struct.unpack(">IIBBBBB", body)
        elif kind == b"IDAT":
            idat += body
        pos += n + 12
    if head is None:
        raise ValueError("template PNG has no IHDR chunk")
    w, h, depth, ctype, _, _, interlace = head
    if (depth, ctype, interlace) != (8, 6, 0):
        raise ValueError("template PNG must be 8-bit RGBA, non-interlaced")
    raw, stride = zlib.decompress(idat), w * 4
    out, prev = bytearray(), bytearray(stride)
    for y in range(h):
        f, line = raw[y * (stride + 1)], bytearray(raw[y * (stride + 1) + 1 : (y + 1) * (stride + 1)])
        for i in range(stride):
            a = line[i - 4] if i >= 4 else 0
            b, c = prev[i], prev[i - 4] if i >= 4 else 0
            if f == 1:
                line[i] = (line[i] + a) & 255
            elif f == 2:
                line[i] = (line[i] + b) & 255
            elif f == 3:
                line[i] = (line[i] + (a + b) // 2) & 255
            elif f == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[i] = (line[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        out += line
        prev = line
    return w, h, out


def write_png(w, h, pixels):
    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))

    raw = b"".join(b"\0" + bytes(pixels[y * w * 4 : (y + 1) * w * 4]) for y in range(h))
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )


def recolour_png(path, p):
    name = path.name
    if name == "caret.png":
        swaps = {(255, 255, 255): rgb(p["text"])}
    else:
        swaps = {(247, 118, 142): rgb(p["accent"]), (192, 202, 245): rgb(p["text"])}
    w, h, px = read_png(path.read_bytes())
    for i in range(0, len(px), 4):
        new = swaps.get((px[i], px[i + 1], px[i + 2]))
        if new:
            px[i : i + 3] = bytes(new)
    path.write_bytes(write_png(w, h, px))


def build(flavor, accent, out):
    name = "catppuccin-%s-%s" % (flavor, accent)
    dst = out / name
    shutil.copytree(TEMPLATE, dst)
    p = palette(flavor, accent)
    values = {k: "#" + v for k, v in p.items()}
    values.update({k + "-rgb": ",".join(map(str, rgb(v))) for k, v in p.items()})
    values.update({"base-hex": p["base"], "theme": name, "flavor": flavor.replace("frappe", "Frappé").title()})

    def sub(m):
        if m[1] not in values:
            raise KeyError("unknown token @%s@" % m[1])
        return values[m[1]]

    for f in sorted(dst.rglob("*")):
        if f.suffix in (".css", ".js") or f.name == "icon-logo.svg":
            text = f.read_bytes().decode("utf-8", "surrogateescape")
            f.write_bytes(re.sub(r"@([a-z0-9-]+)@", sub, text).encode("utf-8", "surrogateescape"))
        elif f.suffix == ".png":
            recolour_png(f, p)


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else THEMES
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("catppuccin-*"):
        shutil.rmtree(old)
    for flavor in FLAVORS:
        for accent in ACCENTS:
            build(flavor, accent, out)
    print("wrote %d themes to %s" % (len(FLAVORS) * len(ACCENTS), out))


if __name__ == "__main__":
    main()
