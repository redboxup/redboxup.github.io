---
title: "Bias–variance tradeoff"
blurb: "Why a more flexible model can be worse, decomposed exactly."
kind: concept
weight: 10
math: true
confidence: ok
---

## In one line

Expected test error splits into three pieces — how wrong the model is on
average, how much it moves when the training set changes, and noise you can
never remove. Flexibility trades the first against the second.

## Setup

Data from $y = f(x) + \varepsilon$, with $\mathbb{E}[\varepsilon] = 0$ and
$\operatorname{Var}(\varepsilon) = \sigma^2$. We fit $\hat{f}$ on a training
set $D$, and the expectation below is over the draw of $D$.

## The result

$$
\mathbb{E}_D\big[(y - \hat{f}(x))^2\big]
= \underbrace{\big(f(x) - \mathbb{E}_D[\hat{f}(x)]\big)^2}_{\text{bias}^2} +
\underbrace{\mathbb{E}_D\big[(\hat{f}(x) - \mathbb{E}_D[\hat{f}(x)])^2\big]}_{\text{variance}} +
\underbrace{\sigma^2}_{\text{irreducible}}
$$

The third term is a floor. No model, no amount of data, no amount of tuning
gets below it. That is the whole reason "99% accuracy" is not automatically a
target worth chasing.

<details>
<summary>Show the decomposition</summary>

Write $\bar{f}(x) = \mathbb{E}_D[\hat{f}(x)]$ and drop the argument $x$. Since
$\varepsilon$ is independent of $D$:

$$
\mathbb{E}\big[(y - \hat{f})^2\big]
= \mathbb{E}\big[(f + \varepsilon - \hat{f})^2\big]
= \mathbb{E}\big[(f - \hat{f})^2\big] + \sigma^2
$$

because the cross term $2\,\mathbb{E}[\varepsilon(f - \hat{f})]$ vanishes.
Now add and subtract $\bar{f}$ inside the remaining square:

$$
\mathbb{E}\big[(f - \bar{f} + \bar{f} - \hat{f})^2\big]
= (f - \bar{f})^2 + \mathbb{E}\big[(\bar{f} - \hat{f})^2\big] +
2(f - \bar{f})\,\mathbb{E}[\bar{f} - \hat{f}]
$$

The first term is deterministic, so it passes through the expectation
untouched. The cross term is zero because
$\mathbb{E}[\bar{f} - \hat{f}] = \bar{f} - \bar{f} = 0$. What's left is
bias² plus variance.

</details>

## Where it bites

| Symptom                                 | Diagnosis     | Move                                  |
| --------------------------------------- | ------------- | ------------------------------------- |
| Train error high, test error similar     | high bias     | more capacity, better features        |
| Train error low, test error much higher  | high variance | more data, regularisation, bagging    |
| Both low, still not good enough          | near $\sigma^2$ | the problem, not the model          |

The asymmetry matters: high variance has several cheap fixes, high bias
usually doesn't.

## What this is not

It's a decomposition of *squared* error. It does not carry over cleanly to
0–1 loss or cross-entropy — analogues exist but they aren't this clean, and
quoting "bias–variance" for a classifier is loose talk.

It also describes expected behaviour over hypothetical training sets you don't
have. You can't measure bias and variance separately on your one dataset; this
is a thinking tool, not a diagnostic you compute.

## Questions I should be able to answer

<details>
<summary>Why does the cross term vanish in the decomposition?</summary>

Two separate cross terms, two separate reasons. The noise one vanishes because
$\varepsilon$ is zero-mean and independent of the fit. The second vanishes
because $\bar{f}$ is *defined* as the mean of $\hat{f}$ over training sets, so
the deviation from it averages to zero.

</details>

<details>
<summary>k-NN: what happens to bias and variance as k grows?</summary>

$k = 1$ is maximum variance, near-zero bias — the fit chases every point.
Large $k$ averages over a wide neighbourhood: variance falls roughly as $1/k$,
bias rises because the neighbourhood no longer resembles the query point. At
$k = n$ you predict the global mean, which is pure bias.

</details>

<details>
<summary>Does more data reduce bias?</summary>

No. Bias is a property of the hypothesis class. A linear model fitting curved
data has the same bias with a million points as with a hundred. Data reduces
variance. This is why "get more data" doesn't rescue an underfitting model.

</details>

## Related

- [Support vector machines](../svm/) — the regularisation parameter $C$ is
  this tradeoff exposed as a dial.
