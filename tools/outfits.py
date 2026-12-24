#!/usr/bin/env python3
"""리아의 옷과 머리 장식을 만든다. 규칙은 docs/VISUAL_RULES.md.

사용법: pip install numpy opencv-python-headless && python3 tools/outfits.py
tools/art/girl-young-cut.png 위에 옷을 그린 뒤, 옷 부분만 public/pixel 에 투명 그림(278x431)으로 저장한다.
옷감의 주름과 그늘은 원래 그림의 밝기를 그대로 쓰므로 자세와 표정이 바뀌지 않는다.
좌표는 모두 오려낸 인물(444x689) 기준이다.
"""
import importlib.util
from pathlib import Path
import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("pixel_art", HERE / "pixel-art.py")
px = importlib.util.module_from_spec(spec)
spec.loader.exec_module(px)

LINE = "2e1f24"
UP = 4  # 새로 그리는 모양은 네 배로 그려서 줄인다


def bgr(h):
    return np.array([int(h[i:i + 2], 16) for i in (4, 2, 0)], "f4")


def smooth(pts, closed=True, n=10):
    """점들을 지나는 부드러운 곡선."""
    p = np.array(pts, "f4")
    q = np.vstack([p[-1:], p, p[:2]]) if closed else np.vstack([p[:1], p, p[-1:]])
    out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed:
        out.append(p[-1])
    return np.array(out, "f4")


class Doll:
    def __init__(self):
        src = cv2.imread(str(HERE / "art/girl-young-cut.png"), cv2.IMREAD_UNCHANGED)
        ys, xs = np.where(src[..., 3] > 0)
        src = src[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        self.h, self.w = src.shape[:2]
        self.alpha = src[..., 3].copy()
        solid = cv2.erode(self.alpha, np.ones((3, 3)))
        ring = ((solid < 250) & (cv2.dilate(self.alpha, np.ones((9, 9))) > 0)).astype("u1") * 255
        self.base = cv2.inpaint(src[..., :3].copy(), ring, 3, cv2.INPAINT_TELEA)
        self.yy, self.xx = np.mgrid[:self.h, :self.w].astype("f4")
        self.light = cv2.cvtColor(self.base, cv2.COLOR_BGR2GRAY).astype("f4") / 255
        self.masks()
        # 끈을 뺀 옷감의 밝기. 끈이 없는 옷에 쓴다
        gone = cv2.dilate(self.lace.astype("u1"), np.ones((9, 9)))
        self.plain = cv2.inpaint((self.light * 255).astype("u1"), gone, 5, cv2.INPAINT_TELEA).astype("f4") / 255
        self.gone = (gone > 0) & (self.cloth | self.lace)
        self.reset()

    def masks(self):
        on = self.alpha > 8
        neck = self.poly([(122, 262), (134, 278), (150, 291), (172, 301), (206, 308), (212, 316), (226, 316), (229, 305), (240, 298), (246, 285), (246, 272), (236, 266), (222, 240), (150, 238)])
        left = self.poly([(50, 551), (57, 536), (72, 522), (98, 510), (109, 512), (112, 530), (138, 553), (165, 572), (205, 579), (226, 588), (243, 604), (241, 613), (233, 613), (245, 643), (240, 647), (231, 641), (222, 649), (206, 651), (191, 650), (150, 613), (120, 588), (92, 572)])
        right = self.poly([(316, 539), (333, 536), (347, 524), (353, 535), (366, 566), (380, 588), (426, 608), (444, 630), (444, 668), (390, 668), (390, 642), (362, 624), (345, 590)])
        # 턱 아래로 내려온 머리카락은 옷보다 앞에 있다
        hair = (self.yy < 263) & ~neck
        hair |= self.poly([(270, 240), (298, 240), (292, 264), (284, 262)])
        belt = self.poly([(129, 507), (160, 514), (232, 519), (275, 511), (276, 505), (300, 503), (300, 526), (289, 538), (295, 590), (289, 600), (279, 594), (273, 541), (235, 545), (170, 537), (129, 529)])
        lace = self.poly([(200, 316), (216, 318), (224, 312), (238, 313), (240, 320), (258, 335), (259, 349), (248, 353), (257, 384), (250, 391), (238, 362), (224, 357), (225, 392), (217, 394), (214, 362), (199, 357), (197, 345), (206, 326)])
        lace &= self.light < .62
        slit = self.poly([(108, 622), (112, 618), (108, 689), (78, 689)])
        self.belt, self.lace, self.slit, self.arm_l, self.arm_r, self.hair = belt, lace & on, slit, left & on, right & on, hair & on
        self.cloth = on & (self.yy > 258) & ~neck & ~left & ~right & ~belt & ~lace & ~hair & ~slit

    def reset(self):
        self.only = None  # 정해 두면 그 안에만 그려진다 (옷 밖으로 삐져나가는 무늬를 막는다)
        self.im, self.mask = self.base.astype("f4"), np.zeros((self.h, self.w), "f4")

    def poly(self, pts, curve=False):
        m = np.zeros((self.h, self.w), "u1")
        cv2.fillPoly(m, [np.round(smooth(pts) if curve else np.array(pts, "f4")).astype("i4")], 255)
        return m > 0

    def put(self, color, a):
        a = np.clip(a, 0, 1).astype("f4")
        if self.only is not None:
            a = a * self.only
        self.im = self.im * (1 - a[..., None]) + color * a[..., None]
        self.mask = np.maximum(self.mask, a)

    def ramp(self, colors, lo=.22, hi=.92, light=None):
        """원래 그림의 밝기를 새 옷감의 어두운 색부터 밝은 색까지로 바꾼다."""
        t = np.clip(((self.light if light is None else light) - lo) / (hi - lo), 0, 1)
        stops = np.linspace(0, 1, len(colors))
        c = np.array([bgr(x) for x in colors])
        return np.dstack([np.interp(t, stops, c[:, i]) for i in range(3)]).astype("f4")

    def dye(self, where, colors, **k):
        self.put(self.ramp(colors, **k), cv2.GaussianBlur(where.astype("f4"), (0, 0), .7) if where.any() else where)

    def cover(self, m):
        """머리카락과 손이 앞에 오도록 뺀다."""
        return m * (1 - cv2.GaussianBlur((self.hair | self.arm_l | self.arm_r).astype("f4"), (0, 0), .6))

    def shape(self, pts, color, line=LINE, width=2.2, curve=True, shade=0, behind=False, folds=False, closed=True):
        """새 모양 하나. shade는 아래로 갈수록 어두워지는 정도, folds면 원래 옷 주름이 비친다."""
        p = smooth(pts, closed) if curve else np.array(pts, "f4")
        big = np.zeros((self.h * UP, self.w * UP), "u1")
        q = [np.round((p + .5) * UP).astype("i4")]
        cv2.fillPoly(big, q, 255, cv2.LINE_AA)
        fill = cv2.resize(big, (self.w, self.h), interpolation=cv2.INTER_AREA) / 255
        c = np.ones((self.h, self.w, 3), "f4") * bgr(color)
        if folds:
            c *= np.clip(.42 + .72 * self.light, .5, 1.06)[..., None]
        if shade:
            y0, y1 = p[:, 1].min(), p[:, 1].max()
            c *= (1.06 - shade * np.clip((self.yy - y0) / max(1, y1 - y0), 0, 1))[..., None]
        keep = self.cover if behind else (lambda m: m)
        self.put(c, keep(fill))
        if width:
            self.stroke(p, line, width, closed=closed, behind=behind, raw=True)

    def stroke(self, pts, color=LINE, width=2, closed=False, behind=False, raw=False, a=1.0):
        p = np.array(pts, "f4") if raw else smooth(pts, closed)
        big = np.zeros((self.h * UP, self.w * UP), "u1")
        cv2.polylines(big, [np.round((p + .5) * UP).astype("i4")], closed, 255, max(1, round(width * UP)), cv2.LINE_AA)
        m = cv2.resize(big, (self.w, self.h), interpolation=cv2.INTER_AREA) / 255 * a
        self.put(np.ones((self.h, self.w, 3), "f4") * bgr(color), self.cover(m) if behind else m)

    def dot(self, x, y, r, color, line=None, lw=1.4):
        t = np.linspace(0, 2 * np.pi, 20, endpoint=False)
        p = np.stack([x + r * np.cos(t), y + r * np.sin(t)], 1)
        self.shape(p, color, line or LINE, lw if line else 0, curve=False)

    def star(self, x, y, r, color, line=None, points=4, inner=.36, turn=0.0, lw=1.6):
        t = np.arange(points * 2) * np.pi / points - np.pi / 2 + turn
        rr = np.where(np.arange(points * 2) % 2, r * inner, r)
        self.shape(np.stack([x + rr * np.cos(t), y + rr * np.sin(t)], 1), color, line or LINE, lw if line else 0, curve=False)

    def leaf(self, x, y, ang, size, color, line=LINE, lw=1.4):
        d, n = np.array([np.cos(ang), np.sin(ang)]), np.array([-np.sin(ang), np.cos(ang)])
        o = np.array([x, y])
        self.shape([o, o + d * size * .5 + n * size * .26, o + d * size, o + d * size * .5 - n * size * .26], color, line, lw)
        self.stroke([o, o + d * size * .8], line, .9, raw=True, a=.6)


# ---- 자주 쓰는 자리
CUFF_L = [(4, 486), (12, 474), (30, 474), (96, 480), (112, 505), (110, 517), (74, 520), (56, 534), (60, 566), (30, 562), (12, 520)]
CUFF_R = [(300, 500), (330, 482), (342, 468), (356, 492), (352, 520), (334, 538), (312, 540)]
TORSO = [(122, 262), (112, 285), (124, 350), (122, 420), (104, 462), (122, 508), (300, 508), (304, 480), (298, 440), (302, 350), (290, 290), (262, 268), (250, 262)]
NECK = [(124, 268), (138, 284), (156, 296), (178, 304), (206, 310), (220, 326), (230, 310), (242, 300), (249, 286), (248, 270)]
SKIRT = [(128, 528), (300, 528), (360, 689), (50, 689)]


def trim(d, lines):
    """옷감 위에만 그리는 장식 선. lines는 (점들, 색, 굵기)."""
    d.only = cv2.GaussianBlur((d.cloth | d.slit).astype("f4"), (0, 0), .6)
    for pts, color, width in lines:
        d.stroke(pts, color, width)
    d.only = None


def neckline(d, color, width, dy=3):
    d.stroke([(x, y + dy) for x, y in NECK[:5]], color, width, behind=True)
    d.stroke([(x, y + dy) for x, y in NECK[6:]], color, width, behind=True)


def bow(d, x, y, s, color, dark, line=LINE, tail=True, turn=0.0):
    r = lambda pts: [(x + s * (a * np.cos(turn) - b * np.sin(turn)), y + s * (a * np.sin(turn) + b * np.cos(turn))) for a, b in pts]
    if tail:
        d.shape(r([(-2, 3), (-9, 16), (-14, 30), (-7, 27), (-3, 32), (2, 14)]), dark, line)
        d.shape(r([(2, 3), (10, 14), (17, 26), (10, 26), (8, 32), (-1, 14)]), dark, line)
    d.shape(r([(0, 0), (-9, -10), (-21, -12), (-24, 0), (-20, 10), (-9, 7)]), color, line)
    d.shape(r([(0, 0), (9, -10), (21, -12), (24, 0), (20, 10), (9, 7)]), color, line)
    d.stroke(r([(-4, 0), (-12, -3), (-18, -3)]), dark, 1.8 * s)
    d.stroke(r([(4, 0), (12, -3), (18, -3)]), dark, 1.8 * s)
    d.shape(r([(-5, -5), (5, -5), (6, 5), (-5, 6)]), color, line)


# ---- 옷
def training(d):
    d.dye(d.cloth, ["2c1d22", "7c5f50", "c9b18f", "eadcbd", "f7eed6"])
    vest = d.poly(TORSO) & d.cloth
    skirt = d.poly(SKIRT) & d.cloth
    d.dye(skirt, ["191a24", "2f3f47", "4d676a", "6d8a86", "93ab9f"])
    d.dye(vest, ["1f1417", "4b2a22", "7d4a31", "a96c43", "cf965f"], hi=.98)
    d.dye(d.lace, ["1c1216", "3a2320", "6a4430"])
    # 가죽 조끼의 솔기와 못
    neckline(d, "5a3324", 7, 5)
    neckline(d, "d9a869", 1.3, 9)
    d.stroke([(130, 300), (140, 350), (138, 420), (126, 470)], "4b2a22", 2.4)
    d.stroke([(284, 296), (290, 350), (286, 420), (292, 480)], "4b2a22", 2.4)
    for y in range(372, 500, 22):
        d.stroke([(205, y), (240, y + 6)], "3a2320", 3, raw=True)
        d.dot(204, y, 3.2, "d8b06a", LINE)
        d.dot(241, y + 6, 3.2, "d8b06a", LINE)
    d.dye(d.belt, ["170f12", "3a2320", "5d3626", "8c5a39", "d8b37a"], lo=.1, hi=.7)
    # 손목을 감은 가죽끈
    wrap = d.poly([(48, 552), (74, 518), (112, 512), (158, 566), (128, 596), (92, 575)]) & d.arm_l
    d.dye(wrap, ["1f1417", "5b3626", "8f5c3c", "b98556"], lo=.3, hi=.95)
    for a, b in (((82, 566), (106, 520)), ((99, 577), (123, 538)), ((116, 588), (140, 552))):
        d.stroke([a, b], LINE, 1.8, raw=True)
    wrap = d.poly([(316, 539), (353, 524), (374, 580), (345, 592)]) & d.arm_r
    d.dye(wrap, ["1f1417", "5b3626", "8f5c3c", "b98556"], lo=.3, hi=.95)
    for a, b in (((325, 556), (360, 543)), ((336, 574), (368, 561))):
        d.stroke([a, b], LINE, 1.8, raw=True)


def apron(d):
    d.dye(d.cloth, ["1d1f2e", "35506b", "5b83a0", "84aec2", "b5d3d8"])
    d.dye(d.lace, ["1d1f2e", "2f3f5c", "3d567c"])
    linen = ["3a2f3a", "a08f8c", "dccfbd", "f5ecd9", "fffaf0"]
    bib = d.poly([(152, 352), (274, 352), (282, 430), (296, 508), (128, 508), (142, 440)]) & (d.cloth | d.lace)
    front = d.poly([(132, 540), (300, 530), (322, 640), (326, 689), (118, 689), (116, 640)]) & d.cloth
    d.dye(bib | front, linen)
    d.dye(d.belt, linen, lo=.08, hi=.55)
    for a, b in (((152, 353), (133, 276)), ((274, 353), (268, 276))):
        d.stroke([a, ((a[0] + b[0]) / 2 - 1, (a[1] + b[1]) / 2), b], LINE, 14, behind=True)
        d.stroke([a, ((a[0] + b[0]) / 2 - 1, (a[1] + b[1]) / 2), b], "efe4d0", 10.5, behind=True)
    d.stroke([(152, 352), (212, 356), (274, 352)], LINE, 2.4, raw=True)
    d.stroke([(155, 361), (212, 365), (272, 361)], "c98a6a", 2, raw=True)
    d.stroke([(152, 352), (142, 440), (129, 506)], LINE, 2)
    d.stroke([(274, 352), (282, 430), (296, 506)], LINE, 2)
    d.stroke([(300, 545), (320, 640), (325, 689)], LINE, 2, behind=True)
    # 약초를 꽂은 주머니
    for x, y, a, c in ((196, 416, -1.9, "7fa05c"), (206, 413, -1.5, "95b56a"), (218, 416, -1.1, "6d9160")):
        d.leaf(x, y + 6, a, 30, c)
    d.dot(204, 387, 5, "f0c15a", LINE)
    d.dot(225, 393, 4.4, "e98d74", LINE)
    d.shape([(182, 414), (236, 416), (234, 458), (209, 466), (184, 455)], "eadcc6", curve=False, shade=.12)
    d.stroke([(184, 422), (235, 424)], "c98a6a", 2, raw=True)


def school(d):
    d.dye(d.cloth, ["12131f", "222d4c", "35466f", "4d6391", "7c93b8"])
    cuffs = (d.poly(CUFF_L) | d.poly(CUFF_R)) & d.cloth
    d.dye(cuffs, ["3a3340", "a59ba0", "e2dacd", "f8f2e6", "ffffff"])
    d.dye(d.belt, ["170f12", "4a2320", "7b3a2e", "ab5b40", "e6c27a"], lo=.1, hi=.7)
    d.dye(d.gone, ["12131f", "222d4c", "35466f", "4d6391", "7c93b8"], light=d.plain)
    d.shape([(123, 264), (140, 284), (160, 297), (184, 306), (210, 312), (222, 330), (214, 352), (168, 346), (124, 322), (100, 292)], "f3ebdd", behind=True, curve=False, shade=.12)
    d.shape([(249, 268), (249, 286), (242, 301), (230, 312), (223, 330), (240, 350), (268, 338), (287, 306), (276, 278)], "f3ebdd", behind=True, curve=False, shade=.12)
    d.stroke([(110, 294), (128, 315), (170, 337), (209, 343)], "35466f", 2.4, behind=True)
    d.stroke([(278, 304), (262, 330), (242, 341)], "35466f", 2.4, behind=True)
    bow(d, 222, 336, 1.05, "b8433f", "86292f")
    for y in (430, 462, 492):
        d.dot(222, y, 4.6, "e8c67c", LINE)
    for x0, x1 in ((150, 118), (196, 184), (246, 256), (292, 326)):
        d.stroke([(x0, 548), (x1, 689)], "1a2038", 2.2, raw=True, behind=True, a=.75)
    trim(d, [([(60, 658), (200, 670), (370, 658)], "e9dcc4", 4)])


def festival(d):
    d.dye(d.cloth, ["3a2a33", "a98f86", "e5d3ba", "faf0dc", "fffdf4"])
    skirt = d.poly(SKIRT) & d.cloth
    d.dye(skirt, ["1c2320", "2c5246", "437a5f", "67a079", "a3cc9a"])
    bodice = d.poly([(134, 372), (176, 352), (214, 372), (256, 354), (298, 372), (300, 508), (126, 508), (116, 462)]) & d.cloth
    d.dye(bodice, ["22101a", "6e1f2e", "a83238", "cf5044", "ee8a68"])
    d.dye(d.belt, ["2a1a18", "7a4a20", "c08a34", "efc766", "fff0b4"], lo=.1, hi=.7)
    d.dye(d.lace, ["22101a", "8c2632", "c1423f"])
    d.stroke([(134, 372), (176, 353), (213, 373), (256, 355), (298, 372)], LINE, 5)
    d.stroke([(134, 372), (176, 353), (213, 373), (256, 355), (298, 372)], "f0c766", 3)
    for i, y in enumerate((398, 422, 446, 470)):
        d.stroke([(196, y), (230, y + 18)], "f6dc93", 2.4, raw=True)
        d.stroke([(230, y), (196, y + 18)], "f6dc93", 2.4, raw=True)
        d.dot(195, y, 2.8, "f0c766", LINE)
        d.dot(231, y, 2.8, "f0c766", LINE)
    for x, y in ((156, 402), (152, 446), (270, 402), (268, 446)):
        for k in range(5):
            d.dot(x + 7 * np.cos(k * 1.257), y + 7 * np.sin(k * 1.257), 4, "f7e3b4")
        d.dot(x, y, 3.4, "e79a3c")
    # 치맛단 수놓기
    trim(d, [([(50, 652), (200, 668), (370, 652)], "b83a3c", 17)])
    trim(d, [([(50, 642), (200, 658), (370, 642)], "f0c766", 2.6)])
    trim(d, [([(50, 662), (200, 678), (370, 662)], "f0c766", 2.6)])
    for x in range(112, 346, 22):
        y = 659 + 9 * (1 - ((x - 215) / 130) ** 2)
        if not (d.arm_l | d.arm_r)[int(min(y, 688)), x]:
            d.star(x, y, 6.5, "ffeebb", points=4, inner=.45)
    for m, w in ((CUFF_L, 0), (CUFF_R, 0)):
        d.dye(d.poly(m) & d.cloth, ["3a2a33", "c2a79a", "f4e6d0", "fffaf0"])
    trim(d, [([(10, 480), (40, 474), (98, 484)], "c1423f", 3.4)])
    trim(d, [([(306, 497), (330, 485), (344, 470)], "c1423f", 3.4)])


def silk(d):
    d.dye(d.cloth, ["2b2140", "655a92", "9d93c8", "cfc8ea", "ffffff"], lo=.26, hi=.9)
    lit = np.clip((cv2.GaussianBlur(d.light, (0, 0), 3) - .8) / .1, 0, 1) * d.cloth
    d.put(np.ones_like(d.im) * bgr("fff6ff"), lit * .4)
    d.dye(d.belt, ["2a1a28", "8a5a34", "d1a04c", "f5d98c", "fff6d0"], lo=.1, hi=.6)
    d.dye(d.gone, ["2b2140", "655a92", "9d93c8", "cfc8ea", "ffffff"], lo=.26, hi=.9, light=d.plain)
    sleeve = d.poly([(0, 470), (30, 350), (70, 296), (112, 285), (126, 400), (104, 520), (40, 566)]) & d.cloth
    d.dye(sleeve, ["3b2e52", "8379ae", "bdb5dd", "e9e4f6", "ffffff"], lo=.26, hi=.9)
    neckline(d, LINE, 11, 5)
    neckline(d, "f1cf7e", 8, 5)
    neckline(d, "b98238", 1.4, 5)
    # 금실 덩굴
    vine = [(222, 334), (214, 372), (226, 410), (214, 448), (224, 496)]
    d.stroke(vine, "e6bd62", 2.6)
    for i, (x, y) in enumerate(((217, 352), (218, 384), (223, 404), (219, 430), (215, 458), (220, 482))):
        d.leaf(x, y, .35 if i % 2 else np.pi - .35, 24, "f1cf7e", "a9742f", 1.2)
    d.shape([(222, 316), (234, 330), (222, 346), (210, 330)], "5fb6c9", "8a5a26", 3, curve=False)
    d.star(219, 326, 5, "e9fbff")
    trim(d, [([(50, 658), (200, 672), (370, 656)], "e6bd62", 3)])
    trim(d, [([(50, 646), (200, 660), (370, 644)], "e6bd62", 1.6)])
    for m in (CUFF_L, CUFF_R):
        d.dye(d.poly(m) & d.cloth, ["3b2e52", "a58ec0", "e2d2ee", "fff6ff"])
    trim(d, [([(10, 480), (40, 474), (98, 484)], "e6bd62", 3.4)])
    trim(d, [([(306, 497), (330, 485), (344, 470)], "e6bd62", 3.4)])


CAPE = [(124, 262), (92, 280), (62, 306), (40, 350), (24, 404), (70, 424), (128, 428), (180, 414), (218, 384), (256, 408), (304, 414), (330, 402), (318, 350), (302, 306), (278, 278), (250, 266), (249, 286), (240, 302), (222, 318), (206, 310), (170, 302), (142, 286)]


def cape(d, colors, line=LINE):
    p = smooth(CAPE, True, 6)
    m = d.poly(p)
    light = np.clip(d.light, .45, 1) * m + .7 * (~m)
    light = cv2.GaussianBlur(np.where(d.lace | (d.light < .4), .72, light).astype("f4"), (0, 0), 3)
    light = light - .16 * np.clip((d.yy - 330) / 90, 0, 1) + .05 * np.sin(d.xx / 11 + d.yy / 60)
    d.put(d.ramp(colors, lo=.35, hi=.95, light=light), d.cover(cv2.GaussianBlur(m.astype("f4"), (0, 0), .7)))
    d.stroke(p, line, 2.6, closed=True, behind=True, raw=True)
    return CAPE[4:12]


def star(d):
    d.dye(d.cloth, ["0f0d1c", "1d1b40", "2f2f66", "474c8f", "7a86c4"])
    d.dye(d.belt, ["15121f", "4d5168", "8d93ad", "cfd5e6", "ffffff"], lo=.1, hi=.6)
    trim(d, [([(50, 652), (200, 668), (370, 652)], "e8c878", 4)])
    for x, y, r in ((150, 470, 7), (270, 450, 8), (186, 556, 9), (262, 600, 11), (150, 640, 8), (305, 640, 7), (222, 440, 5), (232, 690, 9), (54, 440, 6), (322, 430, 6), (208, 484, 6)):
        if d.cloth[min(y, 688), x]:
            d.star(x, y, r, "f6df9a")
    for x, y in ((170, 496), (250, 486), (240, 560), (290, 560), (166, 600), (130, 662), (280, 668), (84, 452), (40, 470), (285, 480)):
        d.dot(x, y, 1.9, "cfd8ff")
    hem = cape(d, ["0f0d1c", "24255a", "3b428a", "5a68b8", "98a8e6"])
    d.stroke([(x, y - 9) for x, y in hem], "e8c878", 3.4, behind=True)
    for x, y, r in ((74, 372, 9), (120, 340, 6), (150, 388, 8), (282, 372, 9), (270, 326, 5), (100, 400, 5), (190, 352, 5), (306, 388, 5)):
        d.star(x, y, r, "fff0bd")
    d.stroke([(198, 322), (222, 330), (244, 318)], "cfd5e6", 2.4)
    d.star(222, 334, 15, "f6df9a", LINE, points=5, inner=.48)


def winter(d):
    d.dye(d.cloth, ["1f1620", "4d3340", "7d5560", "a87f7f", "d3b2a4"])
    d.dye(d.belt, ["170f12", "3a2320", "5d3626", "8c5a39", "d8b37a"], lo=.1, hi=.7)
    fur = ["7d6f78", "cbbdb8", "f1e8dd", "ffffff"]
    d.dye((d.poly(CUFF_L) | d.poly(CUFF_R)) & d.cloth, fur, lo=.3)
    hem = cape(d, ["2a0f1c", "6a1f30", "9c323c", "c4524c", "e68a70"])
    rng = np.random.default_rng(4)

    def fluff(path, r, n):
        q = smooth(path, False, 24)
        pick = q[np.linspace(0, len(q) - 1, n).astype(int)]
        for x, y in pick:
            d.shape([(x + (r + 2.2) * np.cos(t) * k, y + (r + 2.2) * np.sin(t) * k) for t, k in zip(np.linspace(0, 6.28, 9, endpoint=False), rng.uniform(.85, 1.15, 9))], LINE, width=0, behind=True)
        for c, s, off in (("d6c8c2", 1, 0), ("f4ece2", .8, -.12), ("ffffff", .42, -.3)):
            for x, y in pick:
                d.shape([(x + r * s * np.cos(t) * k + off * r, y + r * s * np.sin(t) * k + off * r) for t, k in zip(np.linspace(0, 6.28, 9, endpoint=False), rng.uniform(.78, 1.2, 9))], c, width=0, behind=True)
    fluff(hem, 9, 34)
    fluff([(126, 268), (142, 288), (170, 303), (204, 313), (222, 324)], 14, 13)
    fluff([(222, 324), (240, 309), (252, 288), (252, 270)], 13, 8)
    for x, y in ((212, 372), (232, 380)):
        d.stroke([(222, 332), (x, y)], LINE, 5, raw=True)
        d.stroke([(222, 332), (x, y)], "e8d6b6", 2.6, raw=True)
        d.dot(x, y + 6, 8, "f4ece2", LINE)
    d.dot(222, 332, 8, "e8c06a", LINE)


# ---- 머리 장식
BAND = [(104, 116), (118, 82), (146, 52), (184, 34), (224, 28), (264, 38), (298, 64), (320, 100)]


def ribbon_new(d):
    bow(d, 131, 92, 1.35, "3f5fae", "2a3f7c", turn=-.5)


def ribbon_old(d):
    bow(d, 131, 92, 1.3, "46547f", "2f3858", turn=-.5)
    d.only = d.mask.copy()
    for x, y, r in ((128, 136, 7), (150, 122, 6), (102, 104, 7), (157, 68, 7)):
        d.dot(x, y, r + 2.5, "9a6040")
        d.dot(x, y, r, "2a2024")
    d.only = None


def flower(d):
    q = smooth(BAND, False, 12)
    d.stroke(BAND, LINE, 8)
    d.stroke(BAND, "5f8450", 5)
    for i in range(2, len(q) - 2, 5):
        a = np.arctan2(*(q[i + 1] - q[i - 1])[::-1])
        d.leaf(*q[i], a + (1.0 if i % 2 else -1.0), 21, "7fa862" if i % 3 else "5f8b52")
    for k, i in enumerate(range(5, len(q) - 3, 10)):
        x, y = q[i]
        c, core = (("fff7ea", "f0b545"), ("f0a3a0", "f7e08a"), ("b7b2ec", "f7e08a"))[k % 3]
        r = 8 if k % 2 else 9.5
        for t in range(5):
            d.dot(x + r * np.cos(t * 1.257 + k), y + r * np.sin(t * 1.257 + k), r * .72, c, LINE, 1.3)
        for t in range(5):
            d.dot(x + r * .8 * np.cos(t * 1.257 + k), y + r * .8 * np.sin(t * 1.257 + k), r * .6, c)
        d.dot(x, y, r * .5, core)


def crown(d):
    q = smooth(BAND, False, 12)
    # 밀 이삭과 단풍잎을 번갈아 세운다
    for i in range(4, len(q) - 3, 9):
        a = np.arctan2(*(q[i + 1] - q[i - 1])[::-1]) - np.pi / 2
        lean = a + (i / len(q) - .5) * .5
        v = np.array([np.cos(lean), np.sin(lean)])
        if (i // 9) % 2:
            for turn in (-.75, .75, 0):
                d.leaf(*q[i], lean + turn, 27, ("d9682f", "b8402f")[turn == 0], "5a2418")
        else:
            for j in range(3):
                for side in (-1, 1):
                    d.leaf(*(q[i] + v * (3 + 6 * j)), lean + side * .6, 13, "f6d47c", "7a4f1e", 1.6)
            d.leaf(*(q[i] + v * 20), lean, 13, "fbe29a", "7a4f1e", 1.6)
    d.stroke(BAND, LINE, 11)
    d.stroke(BAND, "c98f3d", 8)
    d.stroke([(x, y - 1.5) for x, y in BAND], "f6d47c", 2.4)
    for i in range(8, len(q) - 3, 18):
        d.dot(*q[i], 5.2, "c5402f", LINE)
        d.dot(q[i][0] - 1.6, q[i][1] - 1.8, 1.6, "ffd9b0")


def pin(d):
    d.stroke([(112, 148), (150, 116)], LINE, 7, raw=True)
    d.stroke([(112, 148), (150, 116)], "c6cede", 4, raw=True)
    d.star(136, 126, 21, "e9eefb", LINE, points=5, inner=.5, turn=-.3, lw=2.4)
    d.star(136, 126, 11, "a9b8dc", points=5, inner=.5, turn=-.3)
    d.dot(136, 126, 3.6, "fff4c8")
    for x, y in ((112, 150), (108, 164)):
        d.dot(x, y, 4, "e9eefb", LINE)


def beret(d):
    d.shape([(92, 98), (84, 66), (108, 28), (160, 6), (222, 2), (278, 12), (318, 44), (330, 84), (316, 98), (268, 62), (212, 54), (150, 70), (112, 102)], "a8423f", width=2.8, shade=.32)
    d.stroke([(112, 48), (158, 26), (214, 20)], "cf6a5b", 7, a=.7)
    d.stroke([(284, 34), (306, 58), (316, 82)], "7c2b33", 5, a=.6)
    d.stroke([(98, 100), (112, 101), (150, 70), (212, 54), (268, 62), (316, 99)], LINE, 9)
    trim(d, [([(100, 99), (112, 100), (150, 69), (212, 53), (268, 61), (315, 97)], "7c2b33", 5.6)])
    d.stroke([(216, 6), (220, 1)], LINE, 7, raw=True)


OUTFITS = [training, apron, school, festival, silk, star, winter]
WEARS = [ribbon_old, ribbon_new, flower, crown, pin, beret]


def save(d, name):
    """낮과 밤의 빛을 입히고 도트로 줄인 뒤, 새로 그린 부분만 남긴다."""
    total = np.maximum(d.alpha.astype("f4"), d.mask * 255)
    im = d.im.clip(0, 255).astype("u1")
    cut = cv2.resize(d.mask, px.GIRL, interpolation=cv2.INTER_AREA) > .42
    right = ((d.xx / d.w) ** 1.5)[..., None]
    total = total.clip(0, 255).astype("u1")
    looks = {
        "day": px.tint(px.grade(im), 1 - right, (.84, .84, .88), (1.02, 1.03, 1.05)) + 70 * px.rim(total, 5, 3),
        "night": px.tint(px.grade(im), right, (.98, .68, .66), (.60, .90, 1.20)) + px.rim(total, -7, 2) * np.array([50, 120, 235]),
    }
    for tag, look in looks.items():
        small = px.shrink(look.clip(0, 255).astype("u1"), px.GIRL)
        out = px.snap(small, px.palette(px.to_lab(small)[cut], 120))
        out[~cut] = 0
        cv2.imwrite(str(px.OUT / f"{name}-{tag}.png"), np.dstack([out, cut.astype("u1") * 255]), [cv2.IMWRITE_PNG_COMPRESSION, 9])


def main():
    d = Doll()
    for kind, items in (("outfit", OUTFITS), ("wear", WEARS)):
        for draw in items:
            d.reset()
            draw(d)
            save(d, f"{kind}-{draw.__name__}")


if __name__ == "__main__":
    main()
