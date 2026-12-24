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


def brush(im, pts, widths, color, alpha=1.0, blur=0):
    """굵기가 변하는 붓 선. pts를 지나는 곡선을 8배로 그려 부드럽게 얹는다."""
    pts, n = np.array(pts, "f4"), 40
    at = np.linspace(0, len(pts) - 1, n)
    if len(pts) == 3:  # 세 점이면 가운데 점을 지나는 둥근 곡선
        t = np.linspace(0, 1, n)[:, None]
        mid = 2 * pts[1] - (pts[0] + pts[2]) / 2
        line = (1 - t) ** 2 * pts[0] + 2 * t * (1 - t) * mid + t ** 2 * pts[2]
    else:
        line = np.stack([np.interp(at, range(len(pts)), pts[:, i]) for i in (0, 1)], 1)
    wide = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(widths)), widths) / 2
    way = np.gradient(line, axis=0)
    side = np.stack([-way[:, 1], way[:, 0]], 1) / np.linalg.norm(way, axis=1, keepdims=True) * wide[:, None]
    x0, y0 = np.floor(line.min(0) - 20).astype(int)
    x1, y1 = np.ceil(line.max(0) + 20).astype(int)
    mask = np.zeros(((y1 - y0) * 8, (x1 - x0) * 8), "u1")
    cv2.fillPoly(mask, [((np.concatenate([line + side, (line - side)[::-1]]) - (x0, y0)) * 8).round().astype("i4")], 255)
    mask = cv2.resize(mask, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA).astype("f4") / 255
    if blur:
        mask = cv2.GaussianBlur(mask, (0, 0), blur)
    m, out = mask[..., None] * alpha, im.astype("f4")
    out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1 - m) + np.array(color, "f4") * m
    return out


# 눈의 자리 (오려낸 인물 444x689 기준): 덮을 곳, 피부색을 가져올 곳, 감은 눈의 선(바깥, 가운데, 안쪽), 반쯤 뜬 눈의 선, 속눈썹
EYES = [
    dict(cover=[(167, 145), (176, 136), (195, 131), (214, 136), (223, 147), (221, 161), (208, 172), (190, 173), (176, 167), (168, 155)], skin=(234, 160),
         shut=[(169, 155), (193, 167), (218, 161)], half=[(170, 154), (194, 146), (219, 156)], out=-1),
    dict(cover=[(253, 164), (260, 153), (272, 149), (283, 151), (290, 158), (291, 172), (283, 186), (271, 190), (258, 187), (252, 176)], skin=(240, 165),
         shut=[(290, 178), (274, 184), (256, 174)], half=[(290, 172), (274, 161), (255, 169)], out=1),
]
LASH, LIP = (40, 38, 62), (62, 80, 150)


def face(im, mood):
    """원본 그림에서 눈과 입만 고쳐 표정을 만든다.
    smile 웃음, calm 보통, sad 슬픔, tired 졸려서 반쯤 감은 눈, blink 웃으며 감은 눈, shut 편히 감은 눈."""
    out = im.astype("f4")

    def paint(shape, at, soft, shade=1.0):
        nonlocal out
        mask = np.zeros(im.shape[:2], "u1")
        cv2.fillPoly(mask, [np.array(shape, "i4")], 255)
        mask = cv2.GaussianBlur(mask, (0, 0), soft)[..., None] / 255
        x, y = at
        out = out * (1 - mask) + np.median(im[y - 5:y + 6, x - 5:x + 6].reshape(-1, 3), 0) * shade * mask

    for eye in EYES:
        o = eye["out"]
        if mood in ("blink", "shut"):
            paint(eye["cover"], eye["skin"], 1.4)
            a, m, z = (np.array(p, "f4") for p in eye["shut"])
            if mood == "blink":  # 웃을 때는 위로 둥글게 휜다
                m = m - (0, 17 if o < 0 else 15)
                a, z = a + (0, 5), z + (0, 3)
            out = brush(out, [a - (0, 5), m - (0, 6), z - (0, 5)], [4, 12, 5], (128, 160, 226), .5, 3)  # 눈꺼풀 그늘
            out = brush(out, [a + (3 * -o, -13), m - (0, 17), z - (0, 12)], [.6, 1.8, .6], (120, 150, 212), .75)  # 쌍꺼풀
            out = brush(out, [a, m, z], [3.4, 5.4, 5.0, 3.4, 1.2], LASH)
            out = brush(out, [a + (2 * -o, 0), a + (3 * o, -1), a + (6 * o, -4)], [3.4, 2.2, .5], LASH)  # 눈꼬리
            for k, long in ((.12, 6), (.26, 5)):  # 아래로 내려온 속눈썹
                root = (1 - k) * a + k * z + (m - (a + z) / 2) * 4 * k * (1 - k)
                fall = -.35 if mood == "blink" else 1
                out = brush(out, [root, root + (2 * o, long * .5 * fall), root + (4.5 * o, long * fall)], [2.4, 1.6, .4], LASH)
        elif mood == "tired":
            a, m, z = (np.array(p, "f4") for p in eye["half"])
            t = np.linspace(0, 1, 16)[:, None]
            lid = (1 - t) ** 2 * a + 2 * t * (1 - t) * (2 * m - (a + z) / 2) + t ** 2 * z
            top = [p for p in eye["cover"] if p[1] < m[1] + 4]
            top = sorted(top, key=lambda p: p[0], reverse=lid[0, 0] < lid[-1, 0])
            paint([*lid.round().astype(int).tolist(), *top], eye["skin"], .9, .97)
            out = brush(out, [a - (0, 4), m - (0, 5), z - (0, 4)], [4, 9, 4], (128, 160, 226), .45, 2.5)
            out = brush(out, [a + (2 * -o, -10), m - (0, 11), z - (0, 9)], [.6, 2, .6], (112, 142, 206), .8)
            out = brush(out, [a, m, z], [3.6, 6.2, 5.8, 4.0, 1.6], LASH)
            out = brush(out, [a + (2 * -o, 0), a + (3 * o, 0), a + (6 * o, -2)], [3.6, 2.2, .5], LASH)
            out = brush(out, [a + (3 * -o, 2), m + (0, 5), z + (0, 2)], [2, 5, 2], (70, 70, 90), .35, 1.5)  # 눈동자에 지는 그늘
    if mood in ("calm", "sad", "tired", "shut"):
        paint([(202, 203), (212, 204), (226, 211), (243, 211), (243, 222), (226, 222), (204, 214)], (222, 200), 1.2)
        bend = {"sad": -5, "tired": -2}.get(mood, 2)
        out = brush(out, [(211, 211), (222, 213.5 + bend), (233, 215.5)], [1, 2.8, 2.4, .8], LIP)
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
        for mood in ("smile", "calm", "sad", "tired", "blink", "shut"):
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
