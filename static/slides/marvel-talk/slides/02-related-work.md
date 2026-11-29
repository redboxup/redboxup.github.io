<!-- .slide: class="divider" id="related" -->

Section two <!-- .element: class="kicker" -->

## What exists already

Two mature literatures — OOD detection and long-tailed learning — that mostly ignore each other.

Note:
General OOD methods, then the long-tailed OOD line of work, then the gaps that
motivate MARVEL.

---

## General OOD detection

- **Post-hoc** — scores computed on a fixed, already-trained model:
  - *output-based:* MSP, MLS, Energy (EBO), ODIN, ViM, activation shaping (ReAct, ASH, DICE)
  - *distance-based:* Mahalanobis, deep $k$-NN, NN-Guide
- **Training-time** — reshape the representation itself:
  - *contrastive / spherical:* SSD+, CIDER, PALM enforce compact hyperspherical clusters
  - *outlier exposure:* train against auxiliary outliers to suppress confidence off-manifold

> Both families assume balanced ID classes. Under imbalance, tail embeddings collapse toward head directions and their scores stop meaning anything.

Note:
The two broad families. The quote is the hinge of the talk: neither family is
wrong, both are evaluated in a regime that medical data does not occupy.

---

## Long-tailed OOD detection

- **PASCL** *(ICML 2022)* — partial, asymmetric contrastive loss between tail classes and OOD
- **COCL** *(AAAI 2024)* — one dedicated outlier class, plus logit adjustment
- **EAT** *(AAAI 2024)* — several synthetic outlier classes via CutMix, for calibration
- **PATT** *(AAAI 2025)* — hyperspherical embeddings with tail-prioritising attention
- **Medical-specific** — HOD *(MedIA 2022)*, MP-OOD *(MICCAI 2022)*: dermatology, via abstention and mixup prototypes

The shared recipe: auxiliary outliers + an imbalance-aware objective. <!-- .element: class="muted" -->

Note:
Chronological walk. Note how each adds outlier supervision in a slightly
different place, and that the medical work is almost entirely dermatology.

---

## The gaps

- **Method:**
  - linear and cosine classifiers assume clean, convex angular regions — real clusters overlap
  - one shared head must trade dense-head accuracy against sparse-tail separation
  - coupling OOD and ID logits blurs rare tail samples into true OOD
- **Benchmark:**
  - dominated by natural images (CIFAR-LT, ImageNet-LT) scored against coarse OOD (SVHN, LSUN, Places365)
  - OOD treated as one bucket, not a **graded spectrum**: novel pathology, corruption, modality shift, far-OOD

These three method gaps map onto MARVEL's three components. <!-- .element: class="muted" -->

Note:
Say explicitly: nonlinear vMF answers the first, margin-aware experts the
second, the outlier expert the third. The benchmark gap is answered by the
evaluation suite in section four.
