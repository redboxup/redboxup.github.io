<!-- .slide: class="divider" id="conclusion" -->

Section five <!-- .element: class="kicker" -->

## Conclusions

What holds up, what does not, and what is next.

Note:
Three contributions, then an honest list of limits.

---

## Takeaways

- **One framework, three parts:** nonlinear exponential-family vMF boundaries, margin-aware experts at $\tau = 0, 1, 2$, and a dedicated outlier expert
- **Evaluated the way it would be deployed:** novel classes, corruptions, modality shifts and far-OOD, across three organs and imaging modalities
- **Gains on both axes at once:** ID balanced accuracy *and* OOD FPR95 / AUROC, with better calibration and cleaner feature separation

The components are independent — each helps on its own, and they compose. <!-- .element: class="muted" -->

Note:
Recap tied back to the three gaps from section two. Emphasise "both axes at
once": the usual result is that one improves at the other's expense.

---

## Limits and what comes next

- **Dependence on auxiliary outliers** — results track the diversity of $\mathcal{D}^{\text{aux}}$, and ImageNet-100 is a convenience sample, not a model of clinical novelty
- **Evolving taxonomies** — fine-grained novel pathologies stay hard when clinical labels overlap or are redefined between datasets
- **Next:**
  - region-level **OOD explainability** using vision-language models — *where* in the image is unfamiliar
  - **continual learning** as new pathologies arrive, without retraining from scratch
  - extending MARVEL to **dense prediction**, i.e. segmentation

Note:
Be straightforward about the first limit — it is the one a reviewer will reach
for, and it is real.

---

<!-- .slide: class="closing" id="questions" -->

# Questions?

Code and benchmarks: [github.com/redboxup/MARVEL](https://github.com/redboxup/MARVEL)

<p class="byline">A. S. Anudeep · CDS, IISc</p>
