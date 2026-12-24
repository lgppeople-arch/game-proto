#!/usr/bin/env python3
"""그림을 게임 공용 고해상도 도트로 바꾼다. 규칙은 docs/VISUAL_RULES.md.

사용법: pip install numpy opencv-python-headless && python3 tools/pixel-art.py
public/ui 의 원본을 읽어 public/pixel 에 실제 도트 크기(배경 800x450, 인물 278x431)로 저장한다.
"""
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
UI, OUT = ROOT / "public/ui", ROOT / "public/pixel"
SCENE, GIRL = (800, 450), (278, 431)


def grade(im, amount=1.0):
    """모든 그림의 분위기를 맞춘다: 그늘은 푸른 보라, 밝은 곳은 따뜻하게, 채도와 대비는 조금 높게."""
    a = im.astype("f4") / 255
    y = a @ np.array([.114, .587, .299], "f4")
    a = y[..., None] + (a - y[..., None]) * (1 + .16 * amount)
    a = a + amount * (.10 * (a - .5) * (1 - np.abs(2 * a - 1)))
    shade, light = ((1 - y) ** 2)[..., None], (y ** 2)[..., None]
    a = a + amount * (shade * np.array([.050, -.006, .012], "f4") + light * np.array([-.030, .004, .018], "f4"))
    return (a.clip(0, 1) * 255).round().astype("u1")


def to_lab(im):
    return cv2.cvtColor(im.astype("f4") / 255, cv2.COLOR_BGR2LAB)


def palette(lab, k):
    pts = lab.reshape(-1, 3)
    pts = pts[np.random.default_rng(0).choice(len(pts), min(40000, len(pts)), replace=False)]
    cv2.setRNGSeed(1)
    return cv2.kmeans(pts, k, None, (3, 25, .2), 1, cv2.KMEANS_PP_CENTERS)[2]


def shrink(im, size):
    """붓 자국을 면으로 정리하고 줄인 뒤 윤곽을 세운다."""
    im = cv2.resize(cv2.bilateralFilter(im, 9, 26, 9), size, interpolation=cv2.INTER_AREA)
    return cv2.addWeighted(im, 1.55, cv2.GaussianBlur(im, (0, 0), 1.0), -.55, 0)


def snap(im, colors):
    """정해진 색으로 묶고, 이웃과 색이 하나도 같지 않은 외톨이 점을 없앤다."""
    h, w = im.shape[:2]
    idx = cv2.flann_Index(colors, dict(algorithm=0)).knnSearch(to_lab(im).reshape(-1, 3), 1)[0].reshape(h, w)
    p = np.pad(idx, 1, "edge")
    near = np.stack([p[1 + dy:h + 1 + dy, 1 + dx:w + 1 + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dx or dy])
    gap = ((colors[near] - colors[idx][None]) ** 2).sum(-1).argmin(0)
    idx = np.where((near == idx).any(0), idx, np.take_along_axis(near, gap[None], 0)[0])
    return (cv2.cvtColor(colors[idx].astype("f4"), cv2.COLOR_LAB2BGR) * 255).round().clip(0, 255).astype("u1")


def cover(im):
    h, w = im.shape[:2]
    nw, nh = min(w, h * 16 // 9), min(h, w * 9 // 16)
    x, y = (w - nw) // 2, (h - nh) // 2
    return im[y:y + nh, x:x + nw]


def tint(im, mask, cool, warm):
    """mask가 0이면 cool, 1이면 warm 빛(파랑, 초록, 빨강 순서)."""
    return (im * (np.array(cool) * (1 - mask) + np.array(warm) * mask)).clip(0, 255).astype("u1")


def scene(name, im, k=96):
    im = shrink(im, SCENE)
    cv2.imwrite(str(OUT / f"{name}.png"), snap(im, palette(to_lab(im), k)), [cv2.IMWRITE_PNG_COMPRESSION, 9])


def stroke(im, pts, color, width):
    """부드러운 선. 양 끝은 가늘게."""
    big = cv2.resize(im, None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC)
    n = len(pts) - 1
    for i in range(n):
        t = max(2, round(4 * width * (.45 + .55 * np.sin(np.pi * (i + .5) / n))))
        a, b = (tuple(int(round(v * 4)) for v in p) for p in (pts[i], pts[i + 1]))
        cv2.line(big, a, b, color, t, cv2.LINE_AA)
    return cv2.resize(big, (im.shape[1], im.shape[0]), interpolation=cv2.INTER_AREA)


def face(im, mood):
    """원본 그림에서 눈과 입만 고쳐 표정을 만든다. 좌표는 오려낸 인물(444x689) 기준."""
    out = im.astype("f4")

    def skin(shape, at, soft=1.2):
        nonlocal out
        mask = np.zeros(im.shape[:2], "u1")
        cv2.fillPoly(mask, [np.array(shape)], 255)
        mask = cv2.GaussianBlur(mask, (0, 0), soft)[..., None] / 255
        x, y = at
        out = out * (1 - mask) + np.median(im[y - 5:y + 6, x - 5:x + 6].reshape(-1, 3), 0) * mask

    lash, lip, fold = (34, 32, 58), (62, 80, 150), (110, 140, 205)
    if mood in ("blink", "tired"):
        skin([(168, 141), (180, 132), (200, 129), (216, 134), (222, 146), (220, 160), (208, 171), (190, 172), (176, 165), (168, 152)], (234, 160))
        skin([(254, 164), (260, 152), (272, 148), (283, 151), (291, 158), (293, 172), (284, 185), (272, 190), (258, 186), (253, 176)], (240, 165))
        out = out.clip(0, 255).astype("u1")
        for cx, cy, half in ((196, 157, 23), (272, 176, 17)):
            xs = np.linspace(-half, half, 14)
            out = stroke(out, [(cx + x, cy + .14 * x + 7 * (1 - (x / half) ** 2)) for x in xs], lash, 4.2)
            out = stroke(out, [(cx + .8 * x, cy - 13 + .14 * x - 3 * (1 - (x / half) ** 2)) for x in xs], fold, 1.8)
        out = stroke(out, [(174, 154), (170, 157), (167, 158)], lash, 2.4)
        out = stroke(out, [(288, 178), (291, 180), (293, 180)], lash, 2.4)
        out = out.astype("f4")
    if mood in ("calm", "sad", "tired"):
        skin([(202, 203), (212, 204), (226, 211), (243, 211), (243, 222), (226, 222), (204, 214)], (222, 200))
        bend = -5 if mood == "sad" else 1
        xs = np.linspace(-11, 11, 10)
        out = stroke(out.clip(0, 255).astype("u1"), [(222 + x, 213 + .2 * x + bend * (1 - (x / 11) ** 2)) for x in xs], lip, 2.4)
    return out.clip(0, 255).astype("u1")


def rim(alpha, dx, dy, width=5):
    """빛이 오는 쪽 가장자리만 밝힌다."""
    moved = cv2.warpAffine(alpha, np.float32([[1, 0, dx], [0, 1, dy]]), alpha.shape[::-1])
    edge = (alpha.astype("f4") - moved).clip(0, 255) / 255
    return cv2.GaussianBlur(edge, (0, 0), width / 2)[..., None]


def girl():
    src = cv2.imread(str(ROOT / "tools/art/girl-young-cut.png"), cv2.IMREAD_UNCHANGED)
    ys, xs = np.where(src[..., 3] > 0)
    src = src[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    base, alpha = src[..., :3].copy(), src[..., 3]
    # 투명한 곳의 색이 가장자리로 번지지 않게 가까운 색으로 채운다
    solid = cv2.erode(alpha, np.ones((3, 3)))
    base = cv2.inpaint(base, ((solid < 250) & (cv2.dilate(alpha, np.ones((9, 9))) > 0)).astype("u1") * 255, 3, cv2.INPAINT_TELEA)
    cut = np.where(cv2.resize(alpha, GIRL, interpolation=cv2.INTER_AREA) > 128, 255, 0).astype("u1")
    right = ((np.mgrid[:src.shape[0], :src.shape[1]][1] / src.shape[1]) ** 1.5)[..., None]
    lights = {
        "day": lambda im: (tint(grade(im), 1 - right, (.84, .84, .88), (1.02, 1.03, 1.05)) + 70 * rim(alpha, 5, 3)).clip(0, 255).astype("u1"),
        "night": lambda im: (tint(grade(im), right, (.98, .68, .66), (.60, .90, 1.20)) + rim(alpha, -7, 2) * np.array([50, 120, 235])).clip(0, 255).astype("u1"),
    }
    for tag, light in lights.items():
        colors = None
        for mood in ("smile", "calm", "sad", "tired", "blink"):
            im = shrink(light(face(base, mood)), GIRL)
            if colors is None:
                colors = palette(to_lab(im)[cut > 0], 200)
            cv2.imwrite(str(OUT / f"girl-{tag}-{mood}.png"), np.dstack([snap(im, colors), cut]), [cv2.IMWRITE_PNG_COMPRESSION, 9])


def main():
    OUT.mkdir(exist_ok=True)
    for name in "pm-act-sword pm-act-magic pm-act-grace pm-act-job pm-rare-stargaze pm-vac-forest pm-vac-beach pm-festival-bg pm-crest camp-bg bg-elf".split():
        scene(name, grade(cover(cv2.imread(str(UI / f"{name}.jpg")))))
    # 열 살 리아의 활동 그림. tools/art에 act-*.jpg를 넣으면 함께 바뀐다
    for path in sorted((ROOT / "tools/art").glob("act-*.jpg")):
        scene(path.stem, grade(cover(cv2.imread(str(path)))))
    room = cover(cv2.imread(str(UI / "pm-room-bg.jpg")))
    scene("pm-room-bg", grade(room))
    y, x = np.mgrid[:room.shape[0], :room.shape[1]].astype("f4")
    h, w = room.shape[:2]
    fire = np.exp(-(((x - .65 * w) / (.24 * w)) ** 2 + ((y - .64 * h) / (.34 * h)) ** 2))[..., None]
    moon = .5 * np.exp(-(((x - .17 * w) / (.12 * w)) ** 2 + ((y - .38 * h) / (.3 * h)) ** 2))[..., None]
    night = tint(room, fire, (.62, .37, .31), (.50, .82, 1.28))
    scene("pm-room-night", grade((night + room * moon * np.array([.55, .35, .22])).clip(0, 255).astype("u1")), 112)
    girl()


if __name__ == "__main__":
    main()
