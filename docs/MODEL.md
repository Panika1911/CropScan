# The model

MobileNetV2, pretrained on ImageNet and fine-tuned with TensorFlow and Keras for the 38 PlantVillage classes.

## Results on photos it never saw

| Test set | Photos | Accuracy | In top 3 | Macro F1 |
| --- | --- | --- | --- | --- |
| PlantVillage, clean photos | 5,516 | 98.13% | 99.93% | 0.976 |
| The same leaves on simulated field backgrounds | 5,516 | 94.98% | 99.47% | 0.938 |
| PlantDoc, real field photos | 236 | 62.29% | 87.71% | 0.610 |

Use the third row when someone asks how it does in a real field. The gap between lab and field photos is a known limit of PlantVillage models. Per-class results are on the website's model page and in `backend/weights/evaluation.json`.

## Data

- PlantVillage (54,305 photos), split 80/10/10 **by leaf**. Several photos show the same leaf, and a plain random split would leak them into the test set and inflate accuracy.
- PlantDoc training photos, five augmented versions each, for real backgrounds.
- Training mix: half of the PlantVillage training photos clean, the other half with field-style changes (new backgrounds, rotation, zoom, light, blur).

## Training

The lower layers (up to `block_12_add`) stay frozen and their output is cached, so training works without a GPU. The upper layers and a new 38-class head are trained for 5 epochs: Adam, cosine learning rate from 0.001, batch 64, dropout 0.3, sparse categorical cross-entropy, best validation epoch kept. Best validation accuracy was 97.35%.

## Heat map

The network ends in global average pooling and one dense layer. For this design, weighting the last feature maps with the class weights gives the same map as Grad-CAM up to scale, so the server gets it in one pass.

## Train it again

```
cd ml
pip install -r requirements-train.txt
git clone --depth 1 https://github.com/spMohanty/PlantVillage-Dataset
git clone --depth 1 https://github.com/pratikkayal/PlantDoc-Dataset
curl -LO https://github.com/JonathanCMitchell/mobilenet_v2_keras/releases/download/v1.1/mobilenet_v2_weights_tf_dim_ordering_tf_kernels_1.0_224_no_top.h5
python cache_features.py PlantVillage-Dataset PlantDoc-Dataset mobilenet_v2_weights_*.h5 work
python train.py mobilenet_v2_weights_*.h5 work ../backend/weights 5
python publish.py
python feature_maps.py
```

It takes about an hour on a two-core computer.
