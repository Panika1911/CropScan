"""Augmentation that imitates phone photos taken in a field."""
import cv2
import numpy as np

from common import SIZE, leaf_mask, read_rgb


def photometric(img, rng):
    gain = rng.uniform(0.65, 1.3)
    bias = rng.uniform(-20, 20)
    tint = rng.uniform(0.9, 1.1, 3)
    x = np.arange(256, dtype=np.float32)
    lut = np.stack([np.clip(x * gain * t + bias, 0, 255) for t in tint], 1).astype(np.uint8)
    img = np.dstack(
        [cv2.LUT(img[..., c], lut[:, c]) for c in range(3)])
    if rng.random() < 0.3:
        img = cv2.GaussianBlur(img, (0, 0), rng.uniform(0.6, 1.6))
    return img


def warp(rng, zoom):
    m = cv2.getRotationMatrix2D((SIZE / 2, SIZE / 2), rng.uniform(-45, 45), zoom)
    m[:, 2] += rng.uniform(-0.12, 0.12, 2) * SIZE
    if rng.random() < 0.5:
        m = m @ np.array([[-1, 0, SIZE], [0, 1, 0], [0, 0, 1]], np.float64)
    return m


def geometric(img, rng, lo=1.0, hi=1.6):
    return cv2.warpAffine(img, warp(rng, rng.uniform(lo, hi)), (SIZE, SIZE),
                          flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def background(pool, rng):
    """Foliage or soil-like background made from an unrelated photo."""
    bg = read_rgb(pool[rng.integers(len(pool))])
    if bg is None:
        bg = np.full((SIZE, SIZE, 3), 90, np.uint8)
    bg = geometric(bg, rng, 1.2, 3.0)
    bg = cv2.GaussianBlur(bg, (0, 0), rng.uniform(1.5, 7))
    if rng.random() < 0.35:  # soil
        g = cv2.cvtColor(bg, cv2.COLOR_RGB2GRAY)
        n = rng.integers(0, 60, (SIZE // 2, SIZE // 2), dtype=np.uint8)
        g = cv2.addWeighted(g, 0.6, cv2.resize(n, (SIZE, SIZE)), 0.8, 0)
        base = np.array([1.0, rng.uniform(0.7, 0.85), rng.uniform(0.45, 0.65)])
        bg = np.dstack([cv2.convertScaleAbs(g, alpha=b) for b in base])
    return photometric(bg, rng)


def field_view(path, pool, rng):
    img = read_rgb(path)
    mask = leaf_mask(path) if rng.random() < 0.65 else None
    if mask is None:
        return photometric(geometric(img, rng), rng)
    m = warp(rng, rng.uniform(0.7, 1.35))
    leaf = cv2.warpAffine(img, m, (SIZE, SIZE))
    a = cv2.warpAffine(cv2.erode(mask, np.ones((3, 3), np.uint8)), m, (SIZE, SIZE))
    a = cv2.GaussianBlur(a, (3, 3), 0).astype(np.uint16)[..., None]
    bg = background(pool, rng)
    out = ((leaf * a + bg * (255 - a)) // 255).astype(np.uint8)
    return photometric(out, rng)
