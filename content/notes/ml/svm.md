---
title: "Support vector machines"
blurb: "The maximum-margin classifier, and why the dual is the useful form."
kind: algorithm
weight: 20
math: true
confidence: shaky
---

## In one line

Of all the hyperplanes that separate the classes, pick the one furthest from
the nearest point. That choice turns out to depend on only a handful of
training points, and to be computable using inner products alone — which is
what lets it be kernelised.

## Setup

Data $(x_i, y_i)$ with $y_i \in \{-1, +1\}$. A hyperplane
$w^\top x + b = 0$. The signed distance from $x_i$ to it is
$y_i(w^\top x_i + b) / \lVert w \rVert$.

Fixing the scale so the closest points satisfy $y_i(w^\top x_i + b) = 1$, the
margin is $2 / \lVert w \rVert$. Maximising the margin is therefore minimising
$\lVert w \rVert$.

## The result

**Primal** (soft margin, with slack $\xi_i$ for points on the wrong side):

$$
\min_{w,b,\xi} \tfrac{1}{2}\lVert w \rVert^2 + C\sum_i \xi_i
\quad\text{s.t.}\quad y_i(w^\top x_i + b) \ge 1 - \xi_i,\;\; \xi_i \ge 0
$$

**Dual** — the form actually solved:

$$
\max_{\alpha} \sum_i \alpha_i - \tfrac{1}{2}\sum_{i,j} \alpha_i \alpha_j y_i y_j \, x_i^\top x_j
\quad\text{s.t.}\quad 0 \le \alpha_i \le C,\;\; \sum_i \alpha_i y_i = 0
$$

Three things to take from the dual, and they are the whole reason it's worth
deriving rather than memorising:

1. The data appears **only** as $x_i^\top x_j$. Replace that with $K(x_i, x_j)$
   and you have a non-linear classifier for free — the kernel trick is not a
   separate idea, it's an observation about this line.
2. Most $\alpha_i$ come out zero. The non-zero ones are the **support
   vectors**, and they alone determine $w = \sum_i \alpha_i y_i x_i$.
3. $C$ caps each $\alpha_i$. Small $C$ means a wide, forgiving margin (high
   bias); large $C$ means fitting every point (high variance).

<details>
<summary>Show the derivation, primal to dual</summary>

Lagrangian, with multipliers $\alpha_i \ge 0$ for the margin constraints and
$\mu_i \ge 0$ for $\xi_i \ge 0$:

$$
L = \tfrac{1}{2}\lVert w \rVert^2 + C\sum_i \xi_i -
\sum_i \alpha_i\big(y_i(w^\top x_i + b) - 1 + \xi_i\big) - \sum_i \mu_i \xi_i
$$

Stationarity in each primal variable:

$$
\frac{\partial L}{\partial w} = w - \sum_i \alpha_i y_i x_i = 0
\;\Longrightarrow\; w = \sum_i \alpha_i y_i x_i
$$

$$
\frac{\partial L}{\partial b} = -\sum_i \alpha_i y_i = 0
\;\Longrightarrow\; \sum_i \alpha_i y_i = 0
$$

$$
\frac{\partial L}{\partial \xi_i} = C - \alpha_i - \mu_i = 0
\;\Longrightarrow\; \alpha_i \le C
$$

That last one is where the box constraint comes from: $\mu_i \ge 0$ forces
$\alpha_i \le C$, and the $\xi_i$ terms then cancel out of $L$ entirely.

Substituting $w = \sum_i \alpha_i y_i x_i$ back in, the quadratic term becomes
$\tfrac{1}{2}\sum_{i,j}\alpha_i\alpha_j y_i y_j x_i^\top x_j$ and the linear
term from the constraint contributes $-\sum_{i,j}\alpha_i\alpha_j y_i y_j
x_i^\top x_j$. Together they leave $-\tfrac{1}{2}$ of the original, which with
the $+\sum_i \alpha_i$ gives the dual objective.

The problem is convex with affine constraints, so strong duality holds and the
dual optimum equals the primal one — this is why solving the dual is not an
approximation.

</details>

<details>
<summary>Why most α are zero (complementary slackness)</summary>

KKT requires $\alpha_i\big(y_i(w^\top x_i + b) - 1 + \xi_i\big) = 0$ for every
$i$. So for each point, either $\alpha_i = 0$, or the constraint is tight.

- Comfortably correct, $y_i(w^\top x_i + b) > 1$ → constraint slack →
  $\alpha_i = 0$ → the point contributes nothing to $w$.
- Exactly on the margin → $0 < \alpha_i < C$.
- Inside the margin or misclassified → $\alpha_i = C$.

Most points in a reasonable dataset are in the first case, which is why the
solution is sparse. Delete every non-support-vector and refit: you get the
identical classifier.

</details>

## Assumptions and when it breaks

- **Scale-sensitive.** $\lVert w \rVert^2$ treats all coordinates alike, so
  features must be standardised. This is the single most common way to get bad
  SVM results.
- **$O(n^2)$ to $O(n^3)$** in training-set size, because the dual is an
  $n \times n$ quadratic programme. Fine at $10^4$ points, painful at $10^6$.
  This, not accuracy, is why SVMs lost ground to deep nets.
- **No probabilities.** The output is a signed distance. Platt scaling fits a
  sigmoid to it afterwards, but that's a bolt-on, not part of the model.
- **Multiclass is a construction**, not native — one-vs-rest or one-vs-one.

## Questions I should be able to answer

<details>
<summary>Why maximise the margin at all? What justifies it?</summary>

Two answers, and it's worth having both. Geometrically, a wide margin is the
most stable separator — perturbing a point is least likely to change the
prediction. Theoretically, generalisation bounds depend on the margin rather
than on the dimension of the feature space, which is what makes an
infinite-dimensional kernel respectable rather than absurd.

</details>

<details>
<summary>What is C actually trading off, in bias–variance terms?</summary>

$C$ is the price of violating the margin. $C \to \infty$ permits no violations:
the hard-margin SVM, which fits every point and has high variance.
$C \to 0$ makes violations nearly free: a very wide margin that ignores the
data, which is high bias. See [bias–variance](../bias-variance/).

</details>

<details>
<summary>Can an RBF kernel always separate the training data?</summary>

Yes — with small enough bandwidth, an RBF kernel can shatter any finite
dataset, giving zero training error. That is precisely why it is dangerous:
perfect training accuracy here is evidence of nothing. The bandwidth
$\gamma$ and $C$ have to be cross-validated together, not separately.

</details>

## Related

- [Bias–variance tradeoff](../bias-variance/) — what $C$ is a dial on.
