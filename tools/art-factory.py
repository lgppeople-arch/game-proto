#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = [
#   "google-genai>=3.8.0",
#   "numpy",
#   "opencv-python-headless",
# ]
# ///
"""아르카디아의 딸: 나노 바나나 대량 그림 생성·후처리 팩토리.

사용 예:
  uv run tools/art-factory.py status
  uv run tools/art-factory.py prep-refs
  uv run tools/art-factory.py generate --priority 1 --dry-run
  uv run tools/art-factory.py generate --only 6,8,9 --process
  uv run tools/art-factory.py generate --priority 3 --model gemini-nano-banana-2.1 --process
  uv run tools/art-factory.py import-inbox
  uv run tools/art-factory.py process --all
  uv run tools/art-factory.py sheet --priority 1

환경 변수:
  .env 또는 셸에 GEMINI_API_KEY 를 설정하면 generate 명령이 나노 바나나 API 를 직접 호출한다.
"""
from __future__ import annotations

import argparse
import base64
import importlib.util
import json
import os
import re
import shutil
import sys
import time
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
ART_DIR = ROOT / "tools/art"
CATALOG_PATH = ART_DIR / "catalog.json"
REFS_DIR = ART_DIR / "refs"
RAW_DIR = ART_DIR / "raw"
INBOX_DIR = ART_DIR / "inbox"
SHEETS_DIR = ART_DIR / "sheets"
PIXEL_DIR = ROOT / "public/pixel"
MANIFEST_PATH = ROOT / "src/daughter/data/artManifest.js"

# 표준 2:3 초록 배경(#00B140) 위 서 있는 리아 기준 배치 (girl-day-calm.png 278x431 의 2배)
STANDING_CANVAS = (660, 990)  # 정확히 2:3
STANDING_SCALE = 2
STANDING_X0 = (STANDING_CANVAS[0] - 278 * STANDING_SCALE) // 2  # 52
STANDING_Y0 = STANDING_CANVAS[1] - 431 * STANDING_SCALE         # 128
CHROMA_BGR = (64, 177, 0)  # #00B140
ITEM_SIZE = 96

# 1K 기준 공식 대략 단가(USD) — --dry-run 예상 비용 안내용
PRICE_ESTIMATE = {
    "gemini-nano-banana-2.1": {"1K": 0.0336, "2K": 0.0504, "4K": 0.113},
    "gemini-nano-banana-3": {"1K": 0.067, "2K": 0.10, "4K": 0.18},
    "gemini-3-pro-image": {"1K": 0.134, "2K": 0.134, "4K": 0.24},
    "gemini-3.1-flash-lite-image": {"1K": 0.02, "2K": 0.03, "4K": 0.06},
}

PRIORITY_LABELS = {
    1: "1순위 활동 그림",
    2: "2순위 이야기의 큰 장면",
    3: "3순위 사건 배경",
    4: "4순위 이미 나오는 친구",
    5: "5순위 물건 시트",
    6: "6순위 옷과 머리 장식",
    7: "7순위 엔딩",
    8: "확정 뒤 첫해의 다섯 아이",
}


def load_pixel_module():
    spec = importlib.util.spec_from_file_location("px", ROOT / "tools/pixel-art.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def load_dotenv():
    env_path = ROOT / ".env"
    if not env_path.exists():
        return
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


def load_catalog():
    return json.loads(CATALOG_PATH.read_text(encoding="utf-8"))


def build_prompt(cat: dict, item: dict, transparent: bool = False) -> str:
    if "prompt" in item:
        text = item["prompt"]
    else:
        tpl = cat["templates"][item["template"]]
        text = tpl.format(scene=item["scene"], count=item.get("count", 8))
    if transparent:
        text = text.replace(
            "배경은 무늬 없는 진한 초록색(#00B140) 한 가지. 바닥 그림자도 넣지 마.",
            "배경은 완전히 투명하게 비우고, 바닥 그림자나 흰 테두리도 넣지 마.",
        ).replace(
            "배경은 무늬 없는 진한 초록색(#00B140) 한 가지. 칸막이와 그림자는 넣지 마.",
            "배경은 완전히 투명하게 비우고, 칸막이나 그림자는 넣지 마.",
        )
    return text


def raw_candidates(item: dict) -> list[Path]:
    num = item["num"]
    iid = item["id"]
    out = []
    for ext in ("png", "jpg", "jpeg", "webp"):
        out.append(RAW_DIR / f"{num:02d}-{iid}.{ext}")
    if item["kind"] == "activity":
        for ext in ("jpg", "png", "jpeg"):
            out.append(ART_DIR / f"{iid}.{ext}")
    return out


def find_raw(item: dict) -> Path | None:
    for p in raw_candidates(item):
        if p.exists():
            return p
    return None


def is_processed(item: dict) -> bool:
    kind, iid = item["kind"], item["id"]
    if kind in ("activity", "story", "bg", "ending"):
        return (PIXEL_DIR / f"{iid}.png").exists()
    if kind == "npc":
        return (PIXEL_DIR / f"npc-{iid}-day.png").exists() and (PIXEL_DIR / f"npc-{iid}-night.png").exists()
    if kind == "items":
        slots = [s for s in item["slots"] if s]
        return all((PIXEL_DIR / f"item-{s}.png").exists() for s in slots)
    if kind in ("outfit", "wear"):
        # 옷/장식은 기존 코드로 만든 파일이 이미 있으므로 raw 기준 완료 여부를 본다
        return find_raw(item) is not None and (PIXEL_DIR / f"{kind}-{iid}-day.png").exists()
    return False


def filter_items(cat: dict, args) -> list[dict]:
    items = cat["items"]
    if getattr(args, "only", None):
        wanted = set()
        for token in args.only.split(","):
            token = token.strip()
            if not token:
                continue
            if "-" in token and token.replace("-", "").isdigit():
                a, b = map(int, token.split("-", 1))
                wanted.update(range(a, b + 1))
            elif token.isdigit():
                wanted.add(int(token))
            else:
                wanted.add(token)
        return [it for it in items if it["num"] in wanted or it["id"] in wanted]

    out = []
    priorities = None
    if getattr(args, "priority", None):
        priorities = {int(x.strip()) for x in args.priority.split(",") if x.strip()}
    kinds = None
    if getattr(args, "kind", None):
        kinds = {x.strip() for x in args.kind.split(",") if x.strip()}

    for it in items:
        if it.get("pending") and not getattr(args, "include_pending", False) and (not priorities or 8 not in priorities):
            continue
        if priorities and it["priority"] not in priorities:
            continue
        if kinds and it["kind"] not in kinds:
            continue
        out.append(it)
    return out


# ---------------- 참고 이미지 준비 ----------------

def prep_refs(force: bool = False) -> dict[str, Path]:
    REFS_DIR.mkdir(parents=True, exist_ok=True)
    mapping = {
        "ria-pixel-1": PIXEL_DIR / "act-sword.png",
        "ria-pixel-2": PIXEL_DIR / "act-study.png",
        "room-pixel": PIXEL_DIR / "pm-room-bg.png",
    }
    paths: dict[str, Path] = {}
    for key, src in mapping.items():
        dst = REFS_DIR / f"{key}.png"
        if force or not dst.exists():
            if not src.exists():
                raise FileNotFoundError(f"참고 원본을 찾을 수 없습니다: {src}")
            shutil.copy2(src, dst)
        paths[key] = dst

    standing_dst = REFS_DIR / "ria-standing.png"
    layout_dst = REFS_DIR / "ria-standing-layout.json"
    if force or not standing_dst.exists() or not layout_dst.exists():
        girl_src = PIXEL_DIR / "girl-day-calm.png"
        if not girl_src.exists():
            raise FileNotFoundError(f"리아 스탠딩 원본을 찾을 수 없습니다: {girl_src}")
        girl = cv2.imread(str(girl_src), cv2.IMREAD_UNCHANGED)
        gh, gw = girl.shape[:2]
        scaled = cv2.resize(girl, (gw * STANDING_SCALE, gh * STANDING_SCALE), interpolation=cv2.INTER_NEAREST)
        canvas = np.full((STANDING_CANVAS[1], STANDING_CANVAS[0], 3), CHROMA_BGR, dtype=np.uint8)
        alpha = scaled[..., 3:4].astype("f4") / 255.0
        roi = canvas[STANDING_Y0:STANDING_Y0 + scaled.shape[0], STANDING_X0:STANDING_X0 + scaled.shape[1]].astype("f4")
        canvas[STANDING_Y0:STANDING_Y0 + scaled.shape[0], STANDING_X0:STANDING_X0 + scaled.shape[1]] = (
            scaled[..., :3].astype("f4") * alpha + roi * (1.0 - alpha)
        ).round().clip(0, 255).astype("u1")
        cv2.imwrite(str(standing_dst), canvas, [cv2.IMWRITE_PNG_COMPRESSION, 9])
        layout_dst.write_text(
            json.dumps(
                {
                    "canvas": list(STANDING_CANVAS),
                    "scale": STANDING_SCALE,
                    "box": [STANDING_X0, STANDING_Y0, scaled.shape[1], scaled.shape[0]],
                    "chroma_bgr": list(CHROMA_BGR),
                },
                indent=2,
            ),
            encoding="utf-8",
        )
    paths["ria-standing"] = standing_dst
    return paths


# ---------------- 후처리 (크로마키 · 인물 · 물건 시트 · 옷/장식) ----------------

def chroma_cutout(im: np.ndarray) -> np.ndarray:
    """초록 배경(#00B140)을 바깥 테두리에서부터 제거해 RGBA로 반환한다.
    이미 투명 채널이 있는 PNG면 그대로 정리하고, 안쪽 초록 눈·약초는 건드리지 않는다."""
    if im.ndim == 3 and im.shape[2] == 4:
        alpha = im[..., 3]
        if (alpha < 16).mean() > 0.05:
            out = im.copy()
            out[..., 3] = np.where(alpha < 16, 0, alpha)
            return out
        bgr = im[..., :3]
    else:
        bgr = im

    h, w = bgr.shape[:2]
    # 테두리 6px에서 배경 대표색 추정
    border = np.concatenate([
        bgr[:6, :].reshape(-1, 3),
        bgr[-6:, :].reshape(-1, 3),
        bgr[:, :6].reshape(-1, 3),
        bgr[:, -6:].reshape(-1, 3),
    ], axis=0).astype("f4")
    bg_bgr = np.median(border, axis=0)
    bg_hsv = cv2.cvtColor(bg_bgr.round().clip(0, 255).astype("u1").reshape(1, 1, 3), cv2.COLOR_BGR2HSV)[0, 0].astype("f4")

    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    b, g, r = bgr[..., 0].astype("f4"), bgr[..., 1].astype("f4"), bgr[..., 2].astype("f4")
    # 실제 테두리 크로마키(#00B140 고채도 초록)에만 반응하도록 좁혀, 자연스러운 초록 약초·치마·눈을 보호한다
    green_dom = g - np.maximum(r, b)
    dist = np.linalg.norm(bgr.astype("f4") - bg_bgr[None, None, :], axis=-1)
    hue_diff = np.minimum(np.abs(hsv[..., 0].astype("f4") - bg_hsv[0]), 180.0 - np.abs(hsv[..., 0].astype("f4") - bg_hsv[0]))
    is_green_like = (
        (dist < 46)
        | ((hue_diff <= 11) & (hsv[..., 1] >= 145) & (green_dom >= 58) & (r <= bg_bgr[2] + 45))
    )

    # 바깥 테두리와 연결된 초록 영역만 배경으로 flood-fill
    bg_mask = np.zeros((h, w), dtype=np.uint8)
    seed_mask = is_green_like.astype(np.uint8)
    num_labels, labels = cv2.connectedComponents(seed_mask, connectivity=4)
    border_labels = set(np.unique(labels[0, :])) | set(np.unique(labels[-1, :])) | set(np.unique(labels[:, 0])) | set(np.unique(labels[:, -1]))
    border_labels.discard(0)
    for lbl in border_labels:
        bg_mask[labels == lbl] = 255

    # 내부 닫힌 구멍(하프 줄 사이, 손잡이 안쪽 등) 중 크로마 초록에 가까운 틈새 제거
    pure_bg = (dist < 72) & (green_dom > 28) & (hsv[..., 1] >= 105) & (hue_diff <= 15)
    bg_mask[pure_bg] = 255

    fg_mask = cv2.bitwise_not(bg_mask)
    # 1) 경계 초록 번짐(despill) + 2) 김·유리·비닐처럼 반투명하게 #00B140(H≈71)와 섞인 픽셀의 크로마 초록 제거
    # 자연스러운 약초·나뭇잎은 따뜻한 노란-올리브 녹색(H < 54, hue_diff >= 17)이므로 손상되지 않는다.
    edge = cv2.dilate(bg_mask, np.ones((5, 5), np.uint8)) & fg_mask
    clean = bgr.copy().astype("f4")
    rb_max = np.maximum(clean[..., 2], clean[..., 0])
    chroma_spill = (fg_mask > 0) & (hue_diff <= 16) & (clean[..., 0] >= clean[..., 2] - 28) & (clean[..., 1] > rb_max + 6)
    spill = ((edge > 0) & (clean[..., 1] > rb_max + 6)) | chroma_spill
    clean[..., 1] = np.where(spill, np.minimum(clean[..., 1], rb_max), clean[..., 1])
    # 반투명 김(연한 청록)의 파란 기운도 살짝 눌러 깨끗한 흰 김으로 되돌림
    steam_tint = chroma_spill & (clean[..., 0] > clean[..., 2] + 4)
    clean[..., 0] = np.where(steam_tint, (clean[..., 0] + clean[..., 2]) * 0.5, clean[..., 0])

    # 축소 시 가장자리 초록 번짐 방지를 위해 배경 픽셀을 전경 색으로 메움
    clean_u8 = clean.round().clip(0, 255).astype("u1")
    halo = (bg_mask > 0) & (cv2.dilate(fg_mask, np.ones((11, 11), np.uint8)) > 0)
    clean_u8 = cv2.inpaint(clean_u8, halo.astype("u1") * 255, 3, cv2.INPAINT_TELEA)
    return np.dstack([clean_u8, fg_mask])


def process_scene(px, item: dict, raw_path: Path) -> list[Path]:
    im = cv2.imread(str(raw_path))
    if im is None:
        raise ValueError(f"이미지를 읽을 수 없습니다: {raw_path}")
    px.scene(item["id"], px.grade(px.cover(im)))
    if item["kind"] == "activity":
        dst_jpg = ART_DIR / f"{item['id']}.jpg"
        if raw_path.resolve() != dst_jpg.resolve():
            cv2.imwrite(str(dst_jpg), im, [cv2.IMWRITE_JPEG_QUALITY, 94])
    return [PIXEL_DIR / f"{item['id']}.png"]


def process_npc(px, item: dict, raw_path: Path) -> list[Path]:
    raw = cv2.imread(str(raw_path), cv2.IMREAD_UNCHANGED)
    if raw is None:
        raise ValueError(f"이미지를 읽을 수 없습니다: {raw_path}")
    rgba = chroma_cutout(raw)
    alpha = rgba[..., 3]
    ys, xs = np.where(alpha > 128)
    if len(xs) == 0:
        raise ValueError(f"배경 제거 후 전경이 비어 있습니다: {raw_path}")
    crop = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    ch, cw = crop.shape[:2]

    # 278x431(GIRL) 기준 캔버스에 2배 해상도로 먼저 배치한 뒤 pixel-art.py 와 동일한 낮/밤 조명 적용
    tw, th = px.GIRL[0] * 2, px.GIRL[1] * 2
    if item.get("animal"):
        max_w, max_h = int(tw * 0.78), int(th * 0.56)
    else:
        max_w, max_h = int(tw * 0.96), int(th * 0.98)
    scale = min(max_w / cw, max_h / ch)
    nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))
    resized = cv2.resize(crop, (nw, nh), interpolation=cv2.INTER_AREA)

    canvas = np.zeros((th, tw, 4), dtype=np.uint8)
    x0 = (tw - nw) // 2
    y0 = th - nh
    canvas[y0:y0 + nh, x0:x0 + nw] = resized

    base, a = canvas[..., :3].copy(), canvas[..., 3]
    solid = cv2.erode(a, np.ones((3, 3), np.uint8))
    base = cv2.inpaint(base, ((solid < 250) & (cv2.dilate(a, np.ones((9, 9), np.uint8)) > 0)).astype("u1") * 255, 3, cv2.INPAINT_TELEA)
    cut = np.where(cv2.resize(a, px.GIRL, interpolation=cv2.INTER_AREA) > 128, 255, 0).astype("u1")
    right = ((np.mgrid[:th, :tw][1] / tw) ** 1.5)[..., None]

    lights = {
        "day": (px.tint(px.grade(base), 1 - right, (.84, .84, .88), (1.02, 1.03, 1.05)) + 70 * px.rim(a, 5, 3)).clip(0, 255).astype("u1"),
        "night": (px.tint(px.grade(base), right, (.98, .68, .66), (.60, .90, 1.20)) + px.rim(a, -7, 2) * np.array([50, 120, 235])).clip(0, 255).astype("u1"),
    }
    outputs = []
    for tag, lit in lights.items():
        small = px.shrink(lit, px.GIRL)
        colors = px.palette(px.to_lab(small)[cut > 0], 200)
        out_img = np.dstack([px.snap(small, colors), cut])
        out_path = PIXEL_DIR / f"npc-{item['id']}-{tag}.png"
        cv2.imwrite(str(out_path), out_img, [cv2.IMWRITE_PNG_COMPRESSION, 9])
        outputs.append(out_path)
    return outputs


def process_item_sheet(px, item: dict, raw_path: Path) -> list[Path]:
    """4x2 물건 시트를 연결 요소 기준으로 자동 분리해 96x96 투명 도트 PNG로 저장한다."""
    raw = cv2.imread(str(raw_path), cv2.IMREAD_UNCHANGED)
    if raw is None:
        raise ValueError(f"이미지를 읽을 수 없습니다: {raw_path}")
    rgba = chroma_cutout(raw)
    h, w = rgba.shape[:2]
    fg = (rgba[..., 3] > 128).astype("u1")

    # 김·반짝임처럼 약간 떨어진 부속을 본체와 묶기 위해 소폭 팽창
    grouped = cv2.dilate(fg, np.ones((max(5, w // 180), max(5, w // 180)), np.uint8))
    num_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(grouped, connectivity=8)

    # 4x2 셀 중심 좌표
    cell_centers = [
        ((c + 0.5) * w / 4.0, (r + 0.5) * h / 2.0)
        for r in range(2) for c in range(4)
    ]
    cell_masks = [np.zeros((h, w), dtype=np.uint8) for _ in range(8)]
    min_area = max(40, int(w * h * 0.00015))
    for lbl in range(1, num_labels):
        area = stats[lbl, cv2.CC_STAT_AREA]
        if area < min_area:
            continue
        cx, cy = centroids[lbl]
        best = min(range(8), key=lambda i: (cx - cell_centers[i][0]) ** 2 + (cy - cell_centers[i][1]) ** 2)
        cell_masks[best][labels == lbl] = 255

    outputs = []
    for idx, slot_id in enumerate(item["slots"]):
        if not slot_id:
            continue
        mask = cell_masks[idx] & (fg * 255)
        ys, xs = np.where(mask > 0)
        if len(xs) == 0:
            # 폴백: 해당 격자 셀 자체에서 전경 추출
            r, c = divmod(idx, 4)
            x0, x1 = int(c * w / 4), int((c + 1) * w / 4)
            y0, y1 = int(r * h / 2), int((r + 1) * h / 2)
            sub_fg = fg[y0:y1, x0:x1]
            sy, sx = np.where(sub_fg > 0)
            if len(sx) == 0:
                print(f"  [경고] #{item['num']} 칸 {idx + 1}({slot_id})이 비어 있습니다.", file=sys.stderr)
                continue
            crop = rgba[y0 + sy.min():y0 + sy.max() + 1, x0 + sx.min():x0 + sx.max() + 1].copy()
        else:
            x0, x1 = xs.min(), xs.max() + 1
            y0, y1 = ys.min(), ys.max() + 1
            crop = rgba[y0:y1, x0:x1].copy()
            local_m = mask[y0:y1, x0:x1] == 0
            crop[local_m, 3] = 0

        ch, cw = crop.shape[:2]
        side = int(round(max(cw, ch) * 1.12))
        sq = np.zeros((side, side, 4), dtype=np.uint8)
        ox, oy = (side - cw) // 2, (side - ch) // 2
        sq[oy:oy + ch, ox:ox + cw] = crop

        bgr_sq, a_sq = sq[..., :3], sq[..., 3]
        solid = cv2.erode(a_sq, np.ones((3, 3), np.uint8))
        bgr_sq = cv2.inpaint(bgr_sq, ((solid < 250) & (cv2.dilate(a_sq, np.ones((7, 7), np.uint8)) > 0)).astype("u1") * 255, 3, cv2.INPAINT_TELEA)

        small = px.shrink(px.grade(bgr_sq), (ITEM_SIZE, ITEM_SIZE))
        cut = np.where(cv2.resize(a_sq, (ITEM_SIZE, ITEM_SIZE), interpolation=cv2.INTER_AREA) > 128, 255, 0).astype("u1")
        if (cut > 0).sum() > 20:
            colors = px.palette(px.to_lab(small)[cut > 0], min(64, int((cut > 0).sum())))
            snapped = px.snap(small, colors)
        else:
            snapped = small
        snapped[cut == 0] = 0
        out_path = PIXEL_DIR / f"item-{slot_id}.png"
        cv2.imwrite(str(out_path), np.dstack([snapped, cut]), [cv2.IMWRITE_PNG_COMPRESSION, 9])
        outputs.append(out_path)
    return outputs


def process_ria_overlay(px, item: dict, raw_path: Path) -> list[Path]:
    """서 있는 리아 그림에서 바뀐 옷/머리 장식만 정밀 정렬·추출해 278x431 투명 오버레이로 저장한다."""
    prep_refs(force=False)
    ref_im = cv2.imread(str(REFS_DIR / "ria-standing.png"))
    base_girl = cv2.imread(str(PIXEL_DIR / "girl-day-calm.png"), cv2.IMREAD_UNCHANGED)
    raw = cv2.imread(str(raw_path), cv2.IMREAD_UNCHANGED)
    if raw is None:
        raise ValueError(f"이미지를 읽을 수 없습니다: {raw_path}")

    rgba = chroma_cutout(raw)
    # 2:3 캔버스 크기로 맞춤
    resized = cv2.resize(rgba, STANDING_CANVAS, interpolation=cv2.INTER_AREA)

    # 얼굴 영역(기준 캔버스에서 x:170..450, y:190..440)으로 위치 정합 검사
    fx0, fy0, fx1, fy1 = 170, 190, 450, 440
    tpl = cv2.cvtColor(ref_im[fy0:fy1, fx0:fx1], cv2.COLOR_BGR2GRAY)
    search_pad = 36
    sx0, sy0 = max(0, fx0 - search_pad), max(0, fy0 - search_pad)
    sx1, sy1 = min(STANDING_CANVAS[0], fx1 + search_pad), min(STANDING_CANVAS[1], fy1 + search_pad)
    src_gray = cv2.cvtColor(resized[sy0:sy1, sx0:sx1, :3], cv2.COLOR_BGR2GRAY)
    res = cv2.matchTemplate(src_gray, tpl, cv2.TM_CCOEFF_NORMED)
    _, max_val, _, max_loc = cv2.minMaxLoc(res)
    dx = (sx0 + max_loc[0]) - fx0
    dy = (sy0 + max_loc[1]) - fy0
    if max_val < 0.72 or abs(dx) > 18 or abs(dy) > 18:
        print(f"  [주의] #{item['num']} {item['title']}: 기준 리아와 위치/얼굴 편차가 큽니다 (유사도 {max_val:.2f}, 이동 {dx:+d},{dy:+d}px). 결과를 눈으로 꼭 확인하세요.", file=sys.stderr)

    # 감지된 오차만큼 평행이동 보정
    M = np.float32([[1, 0, -dx], [0, 1, -dy]])
    aligned = cv2.warpAffine(resized, M, STANDING_CANVAS, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))

    # 리아 278x431 영역 잘라내기 (2배 크기: 556x862)
    gw, gh = px.GIRL[0] * STANDING_SCALE, px.GIRL[1] * STANDING_SCALE
    crop = aligned[STANDING_Y0:STANDING_Y0 + gh, STANDING_X0:STANDING_X0 + gw]
    small_rgba = cv2.resize(crop, px.GIRL, interpolation=cv2.INTER_AREA)

    # 기준 리아(girl-day-calm)와의 차이 마스크 계산
    base_rgb = base_girl[..., :3].astype("f4")
    base_a = base_girl[..., 3] > 128
    new_rgb = small_rgba[..., :3].astype("f4")
    new_a = small_rgba[..., 3] > 128
    diff = np.linalg.norm(new_rgb - base_rgb, axis=-1)

    changed = (new_a & (~base_a)) | (new_a & (diff > 26))
    yy, xx = np.mgrid[:px.GIRL[1], :px.GIRL[0]]
    if item["kind"] == "wear":
        # 머리 장식: 눈 윗선(y < 155)만 허용해 얼굴·옷 변형 차단
        changed &= (yy < 155)
    else:
        # 옷: 얼굴 중심(눈·코·입, y < 168 && 75 <= x <= 205)은 원본 표정 보호를 위해 제외
        face_protect = (yy < 168) & (xx >= 70) & (xx <= 205) & base_a
        changed &= ~face_protect
        changed &= (yy >= 135)

    # 노이즈 제거 및 부드러운 연결
    mask_u8 = (changed.astype("u1") * 255)
    mask_u8 = cv2.morphologyEx(mask_u8, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    mask_u8 = cv2.morphologyEx(mask_u8, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    cut = mask_u8 > 128

    # 2배 해상도 기준 낮/밤 조명 적용
    a_full = crop[..., 3]
    im_full = crop[..., :3]
    right = ((np.mgrid[:gh, :gw][1] / gw) ** 1.5)[..., None]
    looks = {
        "day": (px.tint(px.grade(im_full), 1 - right, (.84, .84, .88), (1.02, 1.03, 1.05)) + 70 * px.rim(a_full, 5, 3)).clip(0, 255).astype("u1"),
        "night": (px.tint(px.grade(im_full), right, (.98, .68, .66), (.60, .90, 1.20)) + px.rim(a_full, -7, 2) * np.array([50, 120, 235])).clip(0, 255).astype("u1"),
    }
    outputs = []
    for tag, lit in looks.items():
        small = px.shrink(lit, px.GIRL)
        if cut.sum() > 20:
            colors = px.palette(px.to_lab(small)[cut], min(120, int(cut.sum())))
            out = px.snap(small, colors)
        else:
            out = small
        out[~cut] = 0
        out_path = PIXEL_DIR / f"{item['kind']}-{item['id']}-{tag}.png"
        cv2.imwrite(str(out_path), np.dstack([out, cut.astype("u1") * 255]), [cv2.IMWRITE_PNG_COMPRESSION, 9])
        outputs.append(out_path)
    return outputs


def sync_manifest() -> tuple[list[str], list[str]]:
    """public/pixel 의 실제 item-*.png 와 npc-*-{day,night}.png 를 읽어 src/daughter/data/artManifest.js 를 갱신한다."""
    items = sorted(p.stem.removeprefix("item-") for p in PIXEL_DIR.glob("item-*.png"))
    npcs = sorted(
        p.stem.removeprefix("npc-").removesuffix("-day")
        for p in PIXEL_DIR.glob("npc-*-day.png")
        if (PIXEL_DIR / f"{p.stem.removesuffix('-day')}-night.png").exists()
    )
    content = (
        "// tools/art-factory.py 가 public/pixel 의 실제 파일에 맞춰 자동으로 관리한다.\n"
        "// 그림이 없는 항목은 자동으로 기존 아이콘(Game-icons)이나 빈 무대로 부드럽게 대체된다.\n"
        f"export const ITEM_ART = new Set({json.dumps(items, ensure_ascii=False)});\n"
        f"export const NPC_ART = new Set({json.dumps(npcs, ensure_ascii=False)});\n"
    )
    MANIFEST_PATH.write_text(content, encoding="utf-8")
    return items, npcs


def process_one(px, item: dict) -> list[Path]:
    raw_path = find_raw(item)
    if not raw_path:
        return []
    kind = item["kind"]
    if kind in ("activity", "story", "bg", "ending"):
        return process_scene(px, item, raw_path)
    if kind == "npc":
        return process_npc(px, item, raw_path)
    if kind == "items":
        return process_item_sheet(px, item, raw_path)
    if kind in ("outfit", "wear"):
        return process_ria_overlay(px, item, raw_path)
    return []


# ---------------- 나노 바나나 API 호출 ----------------

def generate_items(cat: dict, targets: list[dict], args):
    load_dotenv()
    refs = prep_refs(force=False)
    todo = [it for it in targets if args.force or not find_raw(it)]

    unit = PRICE_ESTIMATE.get(args.model, {}).get(args.size, 0.05)
    est = unit * len(todo)
    print(f"대상 {len(targets)}건 중 생성 필요 {len(todo)}건 (이미 있음 {len(targets) - len(todo)}건)")
    print(f"모델: {args.model} | 해상도: {args.size} | 예상 비용: 약 ${est:.2f} (장당 약 ${unit:.4f})")

    if args.dry_run:
        for it in todo:
            ref_names = ", ".join(it["refs"])
            print(f"  [DRY-RUN] #{it['num']:02d} ({it['kind']}) {it['id']} — {it['title']} [{it['aspect']}] refs=[{ref_names}]")
        return

    if not todo:
        print("모두 이미 원본이 있습니다. 다시 만들려면 --force 를 붙이세요.")
        return

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        print("오류: GEMINI_API_KEY 가 설정되어 있지 않습니다.", file=sys.stderr)
        print("Google AI Studio에서 API 키를 발급받아 프로젝트 루트의 .env 에 아래 한 줄을 추가하세요:", file=sys.stderr)
        print("  GEMINI_API_KEY=여기에_키_입력", file=sys.stderr)
        sys.exit(2)

    try:
        from google import genai
    except ImportError:
        print("오류: google-genai 패키지가 필요합니다. `uv run tools/art-factory.py ...` 로 실행해 주세요.", file=sys.stderr)
        sys.exit(2)

    client = genai.Client(api_key=api_key, http_options={"api_version": "v1beta", "timeout": 300_000})
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    px = load_pixel_module() if args.process else None

    ok, fail = 0, 0
    for idx, it in enumerate(todo, 1):
        use_transparent = bool(args.transparent and args.model == "gemini-nano-banana-3" and it["kind"] in ("npc", "items"))
        prompt = build_prompt(cat, it, transparent=use_transparent)

        contents: list[dict] = [{"type": "text", "text": prompt}]
        for rkey in it["refs"]:
            rpath = refs[rkey]
            b64 = base64.b64encode(rpath.read_bytes()).decode("utf-8")
            contents.append({"type": "image", "data": b64, "mime_type": "image/png"})

        response_format: dict = {
            "type": "image",
            "aspect_ratio": it["aspect"],
            "image_size": args.size,
        }
        if use_transparent:
            response_format["background"] = "transparent"
            response_format["mime_type"] = "image/png"
        elif args.model == "gemini-nano-banana-3":
            response_format["mime_type"] = "image/png"

        print(f"[{idx}/{len(todo)}] #{it['num']:02d} {it['title']} ({it['id']}) 생성 중...", flush=True)
        for attempt in range(1, 4):
            try:
                interaction = client.interactions.create(
                    model=args.model,
                    input=contents,
                    response_modalities=["image"],
                    response_format=response_format,
                    store=False,
                )
                out_img = interaction.output_image
                if not out_img or not out_img.data:
                    raise RuntimeError("응답에 이미지 데이터가 비어 있습니다.")
                mime = getattr(out_img, "mime_type", "") or "image/png"
                ext = "jpg" if "jpeg" in mime or "jpg" in mime else "png"
                out_path = RAW_DIR / f"{it['num']:02d}-{it['id']}.{ext}"
                out_path.write_bytes(base64.b64decode(out_img.data))
                print(f"  -> 저장 완료: {out_path.relative_to(ROOT)}")
                if px is not None:
                    made = process_one(px, it)
                    print(f"  -> 도트 변환 완료: {len(made)}개 파일")
                ok += 1
                break
            except Exception as exc:
                msg = str(exc)
                if "RESOURCE_EXHAUSTED" in msg or "429" in msg:
                    if attempt < 3:
                        wait = 10 * attempt
                        print(f"  [대기] 속도 제한(429), {wait}초 후 재시도 ({attempt}/3)...", file=sys.stderr)
                        time.sleep(wait)
                        continue
                    print(f"  [중단] 할당량 제한으로 안전 중단합니다. 지금까지 {ok}장 저장됨.", file=sys.stderr)
                    if px is not None:
                        sync_manifest()
                    sys.exit(1)
                if attempt < 3:
                    print(f"  [재시도 {attempt}/3] {msg}", file=sys.stderr)
                    time.sleep(3 * attempt)
                else:
                    print(f"  [실패] #{it['num']:02d} {it['title']}: {msg}", file=sys.stderr)
                    fail += 1
        if idx < len(todo) and args.delay > 0:
            time.sleep(args.delay)

    if px is not None:
        sync_manifest()
    print(f"생성 완료: 성공 {ok}건, 실패 {fail}건")


# ---------------- 수동 폴더 투입 (inbox) & 검수 시트 ----------------

def cmd_import_inbox(cat: dict, args):
    INBOX_DIR.mkdir(parents=True, exist_ok=True)
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    by_num = {it["num"]: it for it in cat["items"]}
    files = sorted(p for p in INBOX_DIR.iterdir() if p.is_file() and p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp"))
    if not files:
        print(f"비어 있습니다: {INBOX_DIR.relative_to(ROOT)} 폴더에 `06.png`, `08_outing.jpg` 식으로 번호를 붙여 넣어 주세요.")
        return

    px = load_pixel_module()
    imported = 0
    for f in files:
        m = re.match(r"^0*(\d+)", f.stem)
        if not m:
            print(f"  [건너뜀] 파일명 앞부분에 번호가 없습니다: {f.name}")
            continue
        num = int(m.group(1))
        it = by_num.get(num)
        if not it:
            print(f"  [건너뜀] 카탈로그에 없는 번호입니다: #{num} ({f.name})")
            continue
        ext = "jpg" if f.suffix.lower() in (".jpg", ".jpeg") else f.suffix.lower().lstrip(".")
        dst = RAW_DIR / f"{num:02d}-{it['id']}.{ext}"
        shutil.copy2(f, dst)
        made = process_one(px, it)
        print(f"  #{num:02d} {it['title']} <- {f.name} -> 도트 {len(made)}개 생성")
        imported += 1
    sync_manifest()
    print(f"총 {imported}건 반영 완료.")


def cmd_sheet(cat: dict, targets: list[dict], args):
    SHEETS_DIR.mkdir(parents=True, exist_ok=True)
    tiles = []
    for it in targets:
        kind, iid = it["kind"], it["id"]
        if kind in ("activity", "story", "bg", "ending"):
            p = PIXEL_DIR / f"{iid}.png"
            if p.exists():
                tiles.append((f"#{it['num']:02d} {iid}", cv2.imread(str(p))))
        elif kind == "npc":
            p = PIXEL_DIR / f"npc-{iid}-day.png"
            if p.exists():
                tiles.append((f"#{it['num']:02d} npc-{iid}", cv2.imread(str(p), cv2.IMREAD_UNCHANGED)))
        elif kind == "items":
            for s in it["slots"]:
                if s and (PIXEL_DIR / f"item-{s}.png").exists():
                    tiles.append((f"#{it['num']:02d} {s}", cv2.imread(str(PIXEL_DIR / f"item-{s}.png"), cv2.IMREAD_UNCHANGED)))
        elif kind in ("outfit", "wear"):
            p = PIXEL_DIR / f"{kind}-{iid}-day.png"
            if p.exists() and find_raw(it):
                tiles.append((f"#{it['num']:02d} {kind}-{iid}", cv2.imread(str(p), cv2.IMREAD_UNCHANGED)))

    if not tiles:
        print("시트로 묶을 변환 완료 그림이 아직 없습니다.")
        return

    cols = args.cols
    rows = (len(tiles) + cols - 1) // cols
    tw, th, pad, header = 360, 210, 12, 24
    sheet = np.full((rows * (th + header + pad) + pad, cols * (tw + pad) + pad, 3), (24, 18, 28), dtype=np.uint8)
    for idx, (label, img) in enumerate(tiles):
        r, c = divmod(idx, cols)
        y0 = pad + r * (th + header + pad)
        x0 = pad + c * (tw + pad)
        if img.ndim == 3 and img.shape[2] == 4:
            a = img[..., 3:4].astype("f4") / 255.0
            bg = np.full_like(img[..., :3], (58, 48, 63), dtype=np.uint8).astype("f4")
            img = (img[..., :3].astype("f4") * a + bg * (1 - a)).round().clip(0, 255).astype("u1")
        ih, iw = img.shape[:2]
        sc = min(tw / iw, th / ih)
        nw, nh = max(1, int(iw * sc)), max(1, int(ih * sc))
        res = cv2.resize(img, (nw, nh), interpolation=cv2.INTER_AREA)
        sheet[y0 + (th - nh) // 2:y0 + (th - nh) // 2 + nh, x0 + (tw - nw) // 2:x0 + (tw - nw) // 2 + nw] = res
        cv2.putText(sheet, label, (x0 + 4, y0 + th + 17), cv2.FONT_HERSHEY_SIMPLEX, 0.52, (131, 201, 240), 1, cv2.LINE_AA)

    tag = args.priority or args.only or "all"
    out = Path(args.out) if args.out else SHEETS_DIR / f"sheet-{tag}.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(out), sheet, [cv2.IMWRITE_PNG_COMPRESSION, 9])
    print(f"검수 시트 저장: {out} ({len(tiles)}장)")


def cmd_status(cat: dict):
    load_dotenv()
    key_ok = bool(os.environ.get("GEMINI_API_KEY", "").strip())
    print(f"=== 아르카디아의 딸 아트 팩토리 현황 ===")
    print(f"GEMINI_API_KEY: {'설정됨 (API 자동 생성 가능)' if key_ok else '미설정 (.env에 추가 필요)'}")
    print(f"참고 이미지 폴더: {REFS_DIR.relative_to(ROOT)} ({'준비됨' if (REFS_DIR / 'ria-standing.png').exists() else 'prep-refs 필요'})")
    print()

    total_done, total_all = 0, 0
    for pri in sorted(PRIORITY_LABELS):
        group = [it for it in cat["items"] if it["priority"] == pri]
        if not group:
            continue
        done = sum(1 for it in group if is_processed(it))
        raw = sum(1 for it in group if find_raw(it) is not None)
        missing = [f"#{it['num']}({it['title']})" for it in group if not is_processed(it)]
        preview = ", ".join(missing[:4]) + (f" 외 {len(missing) - 4}건" if len(missing) > 4 else "")
        print(f"  {PRIORITY_LABELS[pri]:<22} | 완료 {done:>2}/{len(group):<2} (원본 {raw:>2}) | 남은 것: {preview or '모두 완료!'}")
        if pri <= 7:
            total_done += done
            total_all += len(group)
    print(f"\n즉시 대상(1~7순위 54장) 합계: {total_done}/{total_all} 완료 (남은 {total_all - total_done}장)")


def main():
    parser = argparse.ArgumentParser(description="아르카디아의 딸 나노 바나나 아트 팩토리")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("status", help="우선순위별 제작 진행 현황 확인")
    p_prep = sub.add_parser("prep-refs", help="참고 이미지 4종(ria-pixel-1/2, room-pixel, ria-standing) 생성")
    p_prep.add_argument("--force", action="store_true")

    def add_filters(p):
        p.add_argument("--priority", help="예: 1 또는 1,2,3")
        p.add_argument("--kind", help="예: activity,bg,npc,items,outfit,wear,ending")
        p.add_argument("--only", help="번호나 ID 목록. 예: 6,8,9 또는 14-20")
        p.add_argument("--include-pending", action="store_true", help="확정 전 인물(55~59) 포함")

    p_gen = sub.add_parser("generate", help="Gemini 나노 바나나 API로 그림 대량 생성")
    add_filters(p_gen)
    p_gen.add_argument("--model", default="gemini-nano-banana-2.1", help="기본값: gemini-nano-banana-2.1 (또는 gemini-nano-banana-3)")
    p_gen.add_argument("--size", default="1K", choices=["1K", "2K", "4K"], help="출력 해상도 (기본 1K)")
    p_gen.add_argument("--transparent", action="store_true", help="gemini-nano-banana-3 사용 시 npc/items 투명 PNG 직접 요청")
    p_gen.add_argument("--delay", type=float, default=1.2, help="호출 간 대기(초)")
    p_gen.add_argument("--force", action="store_true", help="원본이 있어도 덮어쓰기")
    p_gen.add_argument("--dry-run", action="store_true", help="API 호출 없이 대상과 예상 비용만 확인")
    p_gen.add_argument("--process", action="store_true", help="생성 직후 도트 변환까지 자동 실행")

    p_proc = sub.add_parser("process", help="tools/art/raw 원본을 게임용 도트 PNG로 일괄 변환")
    add_filters(p_proc)
    p_proc.add_argument("--all", action="store_true")

    sub.add_parser("import-inbox", help="tools/art/inbox 폴더의 수동 생성 이미지를 번호별로 자동 변환·반영")

    p_sheet = sub.add_parser("sheet", help="변환된 그림들을 한눈에 보는 검수 시트 PNG 생성")
    add_filters(p_sheet)
    p_sheet.add_argument("--cols", type=int, default=4)
    p_sheet.add_argument("--out", help="저장 경로")

    args = parser.parse_args()
    cat = load_catalog()

    if args.cmd == "status":
        cmd_status(cat)
    elif args.cmd == "prep-refs":
        paths = prep_refs(force=args.force)
        for k, v in paths.items():
            print(f"  준비 완료: {k} -> {v.relative_to(ROOT)}")
    elif args.cmd == "generate":
        targets = filter_items(cat, args)
        generate_items(cat, targets, args)
    elif args.cmd == "process":
        px = load_pixel_module()
        targets = filter_items(cat, args)
        count = 0
        for it in targets:
            made = process_one(px, it)
            if made:
                print(f"  #{it['num']:02d} {it['title']} -> {', '.join(p.name for p in made)}")
                count += 1
        items, npcs = sync_manifest()
        print(f"변환 완료: {count}개 항목 처리 | artManifest 동기화 (물건 {len(items)}개, 인물 {len(npcs)}명)")
    elif args.cmd == "import-inbox":
        cmd_import_inbox(cat, args)
    elif args.cmd == "sheet":
        targets = filter_items(cat, args)
        cmd_sheet(cat, targets, args)


if __name__ == "__main__":
    main()
