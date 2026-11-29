<!-- .slide: class="divider" id="experiments" -->

Section four <!-- .element: class="kicker" -->

## Experiments

OOD is not one bucket. The evaluation grades it from "unseen pathology, same scanner" to "a photograph of a dog".

Note:
Set up the benchmark first, then results.

---

## A graded clinical OOD spectrum

- **ID datasets**, resampled to a 50:1 Pareto imbalance: **ISIC2019** (dermatoscopy), **RFMiD** (retinal fundus), **NCTCRC** (histopathology) — plus **NIHCXR** in the thesis
- **Four OOD regimes**, near to far:
  - **open-set** — held-out pathologies from the same dataset and modality
  - **corruptions** — blur, noise, flare, compression, pixel and grid dropout
  - **modality shift** — PAD-UFES / DFU, DeepDRiD / OCT, MIHIC / cytology
  - **far-OOD** — natural images (MS-COCO-5k)

A single AUROC averaged over all four hides which end a method fails at. <!-- .element: class="muted" -->

Note:
The point of grading it: methods that look equivalent on an averaged number
behave very differently at the near end.

---

## The spectrum, by dataset

![The graded OOD spectrum across ISIC-2019, RFMiD and NCTCRC](images/exp-dataset-spectrum.png)

Note:
Read left to right: hardest on the left — a pathology the model has never seen,
in exactly the modality it was trained on — easiest on the right, where the
input is a photograph of a dog.

<!-- =========================================================
     RESULTS SLIDES GO HERE.

     Add them as new slides below, separated by a line
     containing only `---`. A results table or figure slide
     usually wants:

       ## Heading
       ![alt](images/my-result.png)
       One sentence saying what to look at.

     Suggested order, matching the argument so far:
       1. ID balanced accuracy vs. SOTA
       2. OOD AUROC / FPR95, broken out by the four regimes
       3. Ablations: NvMF alone, + margins, + outlier expert
       4. Calibration / feature separability
     ========================================================= -->
