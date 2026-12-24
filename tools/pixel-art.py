#!/usr/bin/env python3
"""그림을 게임 공용 16색 도트로 바꾼다. 규칙은 docs/VISUAL_RULES.md.

사용법: pip install pillow numpy && python3 tools/pixel-art.py
public/ui 의 원본을 읽어 public/pixel 에 실제 도트 크기(배경 640x360)로 저장한다.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
UI, OUT = ROOT / "public/ui", ROOT / "public/pixel"
PALETTE = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in (
    "0d0b1e 1f1b45 3a3a78 6a5f94 7a3b52 b0523f d0864f f2c79a "
    "ded6cc fffaf0 8a6a50 4a3432 2f6b62 6fae83 6c9bd2 a79f9c").split()], "f4")
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .47
WEIGHT = np.array([.55, .9, .45])


def pixelate(im, size, spread=30, bright=1.0):
    alpha = im.getchannel("A").resize(size, Image.BOX) if im.mode == "RGBA" else None
    im = im.convert("RGB").resize(size, Image.LANCZOS)
    for tool, k in ((ImageEnhance.Color, 1.15), (ImageEnhance.Contrast, 1.12), (ImageEnhance.Brightness, bright)):
        im = tool(im).enhance(k)
    a = np.asarray(im).astype("f4")
    h, w = a.shape[:2]
    a += np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w, None] * spread
    out = Image.fromarray(PALETTE[(((a[:, :, None] - PALETTE) * WEIGHT) ** 2).sum(-1).argmin(-1)].astype("u1"))
    if alpha is not None:
        out.putalpha(alpha.point(lambda v: 255 if v > 128 else 0))
    return out


def relight(im, mask, cool, warm):
    a = np.asarray(im.convert("RGB")).astype("f4") * (np.array(cool) * (1 - mask) + np.array(warm) * mask)
    out = Image.fromarray(a.clip(0, 255).astype("u1"))
    if im.mode == "RGBA":
        out.putalpha(im.getchannel("A"))
    return out


def fireplace(im, cx=.65, cy=.62, r=.2):
    y, x = np.mgrid[:im.height, :im.width]
    return np.exp(-(((x - cx * im.width) / (r * im.width)) ** 2 + ((y - cy * im.height) / (r * im.height * 1.4)) ** 2))[..., None]


def cover(im, w=16, h=9):
    """가운데를 16:9로 자른다."""
    nw, nh = min(im.width, im.height * w // h), min(im.height, im.width * h // w)
    x, y = (im.width - nw) // 2, (im.height - nh) // 2
    return im.crop((x, y, x + nw, y + nh))


def face(im, mood):
    """도트 위에서 입과 눈만 고쳐 표정을 만든다. 좌표는 222x344 인물 그림 기준."""
    im, dark = im.copy(), im.getpixel((100, 69))
    line = im.getpixel((104, 105))
    skin = im.crop((108, 84, 124, 92))

    def erase(x0, y0, x1, y1):
        for y in range(y0, y1):
            for x in range(x0, x1):
                im.putpixel((x, y), skin.getpixel(((x - 108) % 16, (y - 84) % 8)))

    if mood in ("calm", "sad", "tired"):
        erase(102, 102, 121, 110)
        for x in range(106, 118):
            bend = .09 * (x - 112) ** 2 if mood == "sad" else 0
            im.putpixel((x, round(105 + .2 * (x - 106) + bend)), line)
    if mood in ("blink", "tired"):
        for x0, y0, x1, y1, slope in ((87, 67, 109, 85, .12), (128, 77, 145, 93, .12)):
            erase(x0, y0, x1, y1)
            mid = (x0 + x1 - 1) / 2
            for x in range(x0 + 1, x1 - 1):
                y = round(y0 + 13 + slope * (x - mid) - .045 * (x - mid) ** 2)
                im.putpixel((x, y), dark)
                im.putpixel((x, y + 1), dark)
    return im


def save(im, name):
    if im.mode == "RGB":
        im = im.quantize(16, dither=Image.Dither.NONE)
    im.save(OUT / f"{name}.png", optimize=True)


def main():
    OUT.mkdir(exist_ok=True)
    for name in "pm-act-sword pm-act-magic pm-act-grace pm-act-job pm-rare-stargaze pm-vac-forest pm-vac-beach pm-festival-bg pm-crest camp-bg bg-elf".split():
        save(pixelate(cover(Image.open(UI / f"{name}.jpg")), (640, 360), bright=1.15 if name == "camp-bg" else 1.0), name)
    room = Image.open(UI / "pm-room-bg.jpg").convert("RGB")
    save(pixelate(room, (640, 360), bright=.85), "pm-room-bg")
    night = relight(room, fireplace(room), (.30, .36, .62), (1.15, .72, .42))
    save(pixelate(night, (640, 360), bright=1.15), "pm-room-night")

    girl = Image.open(ROOT / "tools/art/girl-young-cut.png")
    girl = girl.crop(girl.getchannel("A").getbbox())
    size = (222, 344)
    glow = ((np.mgrid[:girl.height, :girl.width][1] / girl.width) ** 1.6)[..., None]
    for tag, base in (("day", pixelate(girl, size, 18)),
                      ("night", pixelate(relight(girl, glow, (.40, .45, .72), (1.1, .78, .55)), size, 22, 1.1))):
        for mood in ("smile", "calm", "sad", "tired", "blink"):
            save(face(base, mood), f"girl-{tag}-{mood}")


if __name__ == "__main__":
    main()
