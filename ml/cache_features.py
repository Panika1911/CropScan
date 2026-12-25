"""Step 1. Run the frozen lower half of MobileNetV2 once and cache its output.

Caching makes fine-tuning possible on an ordinary CPU laptop.
usage: python cache_features.py <PlantVillage> <PlantDoc> <weights.h5> <workdir>
"""
import json
import os
import queue
import sys
import threading
import time

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
import keras
import numpy as np
import tensorflow as tf

from augment import field_view, geometric, photometric
from common import SIZE, list_plantdoc, read_rgb, split_plantvillage

CUT = "block_12_add"
BATCH = 64


def lower_model(weights):
    base = keras.applications.MobileNetV2(input_shape=(SIZE, SIZE, 3), include_top=False, weights=weights)
    return keras.Model(base.input, base.get_layer(CUT).output)


def run(name, items, load, model, work):
    x_path, y_path = f"{work}/{name}_x.npy", f"{work}/{name}_y.npy"
    if os.path.exists(y_path):
        return
    n = len(items)
    x = np.lib.format.open_memmap(x_path, "w+", np.float16, (n, 14, 14, 96))
    y = np.full(n, -1, np.int64)
    q = queue.Queue(6)

    def produce():
        for s in range(0, n, BATCH):
            imgs, idx = [], []
            for i in range(s, min(s + BATCH, n)):
                im = load(items[i][0], i)
                if im is not None:
                    imgs.append(im); idx.append(i)
            if imgs:
                q.put((np.stack(imgs), idx))
        q.put(None)

    threading.Thread(target=produce, daemon=True).start()
    fn = tf.function(lambda t: model(tf.cast(t, tf.float32) / 127.5 - 1.0, training=False), reduce_retracing=True)
    t0 = time.time(); done = 0
    while (b := q.get()) is not None:
        x[b[1]] = fn(tf.constant(b[0])).numpy()
        for i in b[1]:
            y[i] = items[i][1]
        done += len(b[1])
        if done % (BATCH * 50) < BATCH:
            print(f"{name} {done}/{n} {done / (time.time() - t0):.0f} img/s", flush=True)
    x.flush(); np.save(y_path, y)
    print(f"{name} finished in {time.time() - t0:.0f}s", flush=True)


def main(pv, pd, weights, work):
    os.makedirs(work, exist_ok=True)
    names, split = split_plantvillage(pv)
    json.dump({"classes": names, **split}, open(f"{work}/split.json", "w"))
    print({k: len(v) for k, v in split.items()}, flush=True)
    model = lower_model(weights)
    pool = [p for p, _ in split["train"]]
    pool_test = [p for p, _ in split["test"]]
    pd_train = list_plantdoc(pd, "train", names)

    def clean(p, i):
        return read_rgb(p)

    def field(pool_, seed):
        return lambda p, i: field_view(p, pool_, np.random.default_rng([seed, i]))

    def doc(p, i):
        im = read_rgb(p)
        if im is None or i < len(pd_train):
            return im
        r = np.random.default_rng([3, i])
        return photometric(geometric(im, r, 1.0, 1.8), r)

    run("doctest", list_plantdoc(pd, "test", names), clean, model, work)
    run("val", split["val"], clean, model, work)
    run("test", split["test"], clean, model, work)
    run("fieldtest", split["test"], field(pool_test, 99), model, work)
    run("doctrain", pd_train * 5, doc, model, work)
    run("train", split["train"][::2], clean, model, work)
    run("fieldtrain", split["train"][1::2], field(pool, 1), model, work)


if __name__ == "__main__":
    main(*sys.argv[1:5])
