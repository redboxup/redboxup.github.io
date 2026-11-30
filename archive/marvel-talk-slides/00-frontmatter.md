<!-- .slide: class="title" id="title" -->

<h1>Out-of-Distribution Detection in Long-Tailed Datasets</h1>

<p class="sub"><strong>MARVEL</strong> — Margin-Aware Robust von Mises-Fisher Expert Learning</p>

<p class="byline">A. S. Anudeep · Department of Computational and Data Sciences, IISc</p>

Note:
Master's colloquium. The goal in one line: classifiers for real, imbalanced
medical data that also know when to abstain.

---

<!-- .slide: class="vcenter" -->

## Outline

1. [**The problem**](#/intro) — closed-world assumptions, overconfidence, long tails
2. [**What exists already**](#/related) — post-hoc vs. training-time OOD, and where it breaks
3. [**MARVEL**](#/method) — nonlinear vMF boundaries, margin-aware experts, outlier head
4. [**Experiments**](#/experiments) — a graded clinical OOD spectrum
5. [**Conclusions**](#/conclusion) — takeaways, limits, open problems

Proofs and auxiliary results sit on down-arrow slides. <!-- .element: class="muted" -->

Note:
Roadmap. Mention that anything marked with a down arrow is backup material for
questions, and I will skip past it unless asked.
