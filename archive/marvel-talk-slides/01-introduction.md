<!-- .slide: class="divider" id="intro" -->

Section one <!-- .element: class="kicker" -->

## The problem

Deployed models meet inputs their training set never described — and say nothing about it.

Note:
Four slides: the closed-world assumption, overconfidence, why unknowns cannot be
enumerated, and the long tail.

---

## Closed world vs. open world

- **Training assumes a closed world:** every relevant class was seen, test inputs are i.i.d.
- **Deployment is open:** unseen pathologies, acquisition shifts, images from another modality entirely
- A trustworthy model therefore needs **two** outputs: a prediction on knowns, and a rejection of unknowns

![Closed-world and open-world input distributions](images/intro-id-vs-ood-density.png)

Note:
Left panel: the model's world is the two labelled densities. Right panel: the
same densities, plus an orange cloud of inputs with no label at all. Nothing in
the training objective tells the model that cloud exists.

---

## Networks are confident about things they have never seen

- Deep networks assign **high softmax confidence** to completely unfamiliar inputs
- Nothing in empirical risk minimisation rewards a model for knowing what it does not know
- Clinically, this is the dangerous failure: the error is silent

![A moose on a road detected as "car 97%" and "pedestrian 89%"](images/intro-overconfident-moose.png)

Adapted from Du et al., VOS (ICLR 2022). <!-- .element: class="muted" -->

Note:
The detector has no moose class, so it spends its probability mass on the
classes it does have — at 89% and 97%. Confidence is not evidence.

---

## Challenge 1 — no supervision from the unknown

- Classifiers are fit only on ID samples, $y \in \lbrace 1, \dots, K \rbrace$
- The space of possible unknowns is effectively unbounded; you cannot enumerate it in advance
- So the boundary for “none of the above” has to come from somewhere other than labels

![A narrow training distribution against the breadth of real-world inputs](images/intro-closed-vs-open-world.png)

Note:
The sharp spike is the training set. The rough surface beside it is everything
else. Any fixed set of auxiliary outliers is a sample from the second, never a
cover of it.

---

## Challenge 2 — the long tail

- Most OOD detectors assume a **balanced** ID training set
- Real medical datasets are steeply **long-tailed**: a few frequent classes, a long row of rare ones
- The two problems compound:
  - tail features are sparse and sit close to decision boundaries
  - the model confuses **rare tail cases** with **OOD** — and OOD with tail

![Class frequency distributions for ISIC-2019, RFMiD and NCTCRC](images/intro-long-tail-distributions.png)

Note:
Three real datasets, same shape every time. This intersection — long-tailed
imbalance *and* OOD detection — is the setting of the thesis.
