"""Step 2. Fine-tune the upper half of MobileNetV2 on the cached features,
then export leaf_model.keras and leaf_model.onnx.
usage: python train.py <weights.h5> <workdir> <outdir> [epochs]
"""
import json
import os
import sys

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
import keras
import numpy as np
import tensorflow as tf
from keras import layers

from cache_features import CUT
from common import SIZE

BATCH = 64


def load(work, name):
    y = np.load(f"{work}/{name}_y.npy")
    return np.load(f"{work}/{name}_x.npy", mmap_mode="r"), y, np.flatnonzero(y >= 0)


def dataset(parts, train):
    refs = np.concatenate([np.stack([np.full(len(i), k), i], 1) for k, (_, _, i) in enumerate(parts)])
    rng = np.random.default_rng(0)

    def gen():
        order = rng.permutation(len(refs)) if train else np.arange(len(refs))
        for s in range(0, len(order), BATCH):
            b = refs[order[s:s + BATCH]]
            x = np.stack([parts[k][0][i] for k, i in b]).astype(np.float32)
            if train and rng.random() < 0.5:
                x = x[:, :, ::-1]
            yield x, np.array([parts[k][1][i] for k, i in b])

    ds = tf.data.Dataset.from_generator(gen, output_signature=(
        tf.TensorSpec((None, 14, 14, 96), tf.float32), tf.TensorSpec((None,), tf.int64)))
    n = -(-len(refs) // BATCH)
    return ds.apply(tf.data.experimental.assert_cardinality(n)).prefetch(4), n


def main(weights, work, out, epochs=5):
    epochs = int(epochs)
    os.makedirs(out, exist_ok=True)
    names = json.load(open(f"{work}/split.json"))["classes"]
    parts = [load(work, n) for n in ("train", "fieldtrain", "doctrain")]
    tr, steps = dataset(parts, True)
    va, _ = dataset([load(work, "val")], False)

    base = keras.applications.MobileNetV2(input_shape=(SIZE, SIZE, 3), include_top=False, weights=weights)
    cut = base.get_layer(CUT).output
    upper = keras.Model(cut, base.output, name="upper")
    for l in upper.layers:
        if isinstance(l, layers.BatchNormalization):
            l.trainable = False
    feat = keras.Input((14, 14, 96))
    x = layers.GlobalAveragePooling2D()(upper(feat))
    x = layers.Dropout(0.3)(x)
    head = layers.Dense(len(names), activation="softmax", name="probs")
    model = keras.Model(feat, head(x))

    counts = np.bincount(np.concatenate([y[i] for _, y, i in parts]), minlength=len(names))
    cw = (counts.mean() / np.maximum(counts, 1)) ** 0.5
    sched = keras.optimizers.schedules.CosineDecay(1e-4, steps * epochs - 300, warmup_target=1e-3, warmup_steps=300)
    model.compile(keras.optimizers.Adam(sched), loss="sparse_categorical_crossentropy", metrics=["accuracy"])
    hist = model.fit(tr, validation_data=va, epochs=epochs, verbose=2, class_weight=dict(enumerate(cw)),
                     callbacks=[keras.callbacks.ModelCheckpoint(f"{work}/best.weights.h5", "val_accuracy",
                                                                save_best_only=True, save_weights_only=True),
                                keras.callbacks.EarlyStopping("val_accuracy", patience=3, restore_best_weights=True)])

    report = {"history": {k: [round(float(v), 4) for v in vs] for k, vs in hist.history.items()}}
    for name in ("test", "fieldtest", "doctest"):
        xs, y, idx = load(work, name)
        p = np.concatenate([model.predict_on_batch(xs[idx[s:s + BATCH]].astype(np.float32))
                            for s in range(0, len(idx), BATCH)])
        t = y[idx]; pred = p.argmax(1)
        top3 = (np.argsort(-p, 1)[:, :3] == t[:, None]).any(1).mean()
        cm = np.zeros((len(names),) * 2, int); np.add.at(cm, (t, pred), 1)
        tp = np.diag(cm); pr = tp / np.maximum(cm.sum(0), 1); rc = tp / np.maximum(cm.sum(1), 1)
        f1 = 2 * pr * rc / np.maximum(pr + rc, 1e-9); has = cm.sum(1) > 0
        report[name] = {"images": int(len(t)), "accuracy": round(float((pred == t).mean()), 4),
                        "top3": round(float(top3), 4), "macro_f1": round(float(f1[has].mean()), 4)}
        if name == "test":
            report["per_class"] = [{"class": n, "images": int(cm[i].sum()), "precision": round(float(pr[i]), 4),
                                    "recall": round(float(rc[i]), 4), "f1": round(float(f1[i]), 4)}
                                   for i, n in enumerate(names)]
        print(name, report[name], flush=True)

    # Full network: image in 0..1 -> probabilities + one 7x7 heat map per class.
    # With global average pooling + one dense layer, this map equals Grad-CAM up to a positive scale.
    inp = keras.Input((SIZE, SIZE, 3), name="image")
    f = base(layers.Rescaling(2.0, -1.0)(inp))
    full = keras.Model(inp, head(layers.GlobalAveragePooling2D()(f)), name="leaf_model")
    full.save(f"{out}/leaf_model.keras")
    cam = layers.Conv2D(len(names), 1, use_bias=False, name="cam")
    cams = cam(f)
    cam.set_weights([head.get_weights()[0][None, None]])
    probs = head(layers.GlobalAveragePooling2D()(f))
    both = keras.Model(inp, [probs, cams])
    import tf2onnx
    spec = (tf.TensorSpec((1, SIZE, SIZE, 3), tf.float32, name="image"),)
    fn = tf.function(lambda image: dict(zip(("probs", "cams"), both(image, training=False))), input_signature=spec)
    onnx_model, _ = tf2onnx.convert.from_function(fn, spec, opset=17, output_path=f"{out}/leaf_model.onnx")
    print([o.name for o in onnx_model.graph.output])
    open(f"{out}/class_names.txt", "w").write("\n".join(names) + "\n")
    json.dump(report, open(f"{out}/evaluation.json", "w"), indent=1)


if __name__ == "__main__":
    main(*sys.argv[1:])
