---
title: "Optimisers"
blurb: "From gradient descent to AdamW, as one line of descent with two things bolted on."
kind: concept
math: true
confidence: ok
---

## In one line

Every optimiser here is $\theta \leftarrow \theta - \eta \cdot (\text{some
estimate of the gradient}) / (\text{some estimate of its scale})$. Momentum
improves the numerator by averaging over steps; AdaGrad, RMSprop and Adam fill
in the denominator per parameter. Nothing else changes.

## Notation

Fixed for the whole page:

| Symbol         | Meaning                                                       |
| -------------- | ------------------------------------------------------------- |
| $\theta_t$     | all parameters, as one vector, at step $t$                    |
| $\mathcal{L}$  | the loss, averaged over whatever examples the step used        |
| $g_t$          | $\nabla_\theta \mathcal{L}(\theta_t)$, the gradient at step $t$ |
| $\eta$         | learning rate                                                  |
| $\beta_1$      | decay for the first moment (momentum)                          |
| $\beta_2$      | decay for the second moment (squared gradients)                |
| $\epsilon$     | small constant guarding a division, $\approx 10^{-8}$          |
| $\lambda$      | weight decay coefficient                                       |

Every update is **elementwise**: $g_t^2$, $\sqrt{v_t}$ and the divisions below
act on each coordinate of $\theta$ separately. That is the single most
important thing to keep in mind from AdaGrad onwards — "adaptive" means *one
learning rate per parameter*, not one per step.

## Vanilla gradient descent

$$
\theta_{t+1} = \theta_t - \eta\, g_t,
\qquad
g_t = \frac{1}{N}\sum_{i=1}^{N} \nabla_\theta \mathcal{L}_i(\theta_t)
$$

The gradient is computed over the **entire** training set, so each step is
exact, deterministic, and for a convex problem the direction is guaranteed to
decrease the loss for small enough $\eta$.

It is unusable at scale for a simple reason: one step costs a full pass over
$N$ examples. With $N = 10^6$ you get one parameter update per epoch. The exact
direction is not worth that — long before the exact gradient has paid for
itself, a noisy estimate has already taken thousands of steps.

## SGD

Estimate $g_t$ from a minibatch $B$ instead:

$$
\hat{g}_t = \frac{1}{|B|}\sum_{i \in B} \nabla_\theta \mathcal{L}_i(\theta_t),
\qquad
\theta_{t+1} = \theta_t - \eta\, \hat{g}_t
$$

The estimate is **unbiased** — $\mathbb{E}[\hat{g}_t] = g_t$ when $B$ is
sampled uniformly — with variance falling as $1/|B|$. So a batch of 32 gives a
direction that is wrong in detail but right on average, at $1/30000$ of the
cost. That trade is the whole reason deep learning is feasible.

From here on I write $g_t$ for the minibatch gradient and drop the hat; every
optimiser below is fed the noisy estimate.

Two consequences of the noise worth knowing:

The loss curve is not monotone. Individual steps can increase the loss, and a
jagged curve is normal rather than a bug.

$\eta$ must decay. The noise does not vanish near a minimum, so a fixed $\eta$
leaves you bouncing in a region whose size is set by $\eta$ and the gradient
noise. Convergence needs $\eta_t \to 0$, which is what a learning-rate schedule
is for — and schedules matter more in practice than the choice of optimiser.

## SGD with momentum

Plain SGD treats each step independently, which is wasteful when consecutive
gradients agree. Accumulate them instead:

$$
v_t = \beta_1 v_{t-1} + g_t,
\qquad
\theta_{t+1} = \theta_t - \eta\, v_t,
\qquad
v_0 = 0
$$

$v_t$ is a running sum of past gradients, discounted geometrically. Unrolling
it, $v_t = \sum_{k=0}^{t} \beta_1^{\,k} g_{t-k}$, so the effective horizon is
about

$$
\frac{1}{1 - \beta_1}
$$

steps — ten at the usual $\beta_1 = 0.9$. The gain is directional: components
of the gradient that keep pointing the same way add up and get amplified by up
to $1/(1-\beta_1)$, while components that flip sign each step cancel. In a
ravine — a direction of small, consistent curvature next to one of large
curvature, which is what an ill-conditioned Hessian looks like — plain SGD
oscillates across the steep direction and crawls along the shallow one.
Momentum damps the oscillation and accelerates the crawl.

**One convention trap.** This form, matching PyTorch's `SGD(momentum=...)`,
accumulates $g_t$ with coefficient 1, so the steady-state step is about
$\eta/(1-\beta_1)$ — momentum multiplies your effective learning rate tenfold.
Adam below uses the normalised form $(1-\beta_1)g_t$, which keeps the scale at
$\eta$. The difference is a constant factor absorbed into $\eta$, but it is why
turning on momentum often requires turning $\eta$ down.

## Nesterov momentum

The idea: $\theta_t$ is going to move by roughly $-\eta\beta_1 v_{t-1}$ anyway,
so evaluate the gradient where you are about to be rather than where you are.

$$
v_t = \beta_1 v_{t-1} + \nabla_\theta \mathcal{L}(\theta_t - \eta \beta_1 v_{t-1}),
\qquad
\theta_{t+1} = \theta_t - \eta\, v_t
$$

Only the point of evaluation changes. The effect is a correction term that
responds to curvature one step earlier, so overshoot is smaller: classical
momentum notices it has gone too far after the fact, Nesterov sees the gradient
turning as it arrives. In convex optimisation this improves the convergence
rate from $O(1/t)$ to $O(1/t^2)$; in deep learning the gain is real but modest.

Implementations don't evaluate the gradient at a shifted point — that would
need an extra forward pass. They keep the parameters in the shifted frame and
algebraically rearrange, which is why `nesterov=True` costs nothing extra.

## AdaGrad

Momentum fixes the numerator. The denominator problem is different: one global
$\eta$ has to suit every parameter, but gradient magnitudes across a network
differ by orders of magnitude, and a rare feature's weights get a gradient only
occasionally.

AdaGrad accumulates the squared gradients per parameter and divides by them:

$$
G_t = G_{t-1} + g_t^2,
\qquad
\theta_{t+1} = \theta_t - \frac{\eta}{\sqrt{G_t} + \epsilon}\, g_t
$$

A parameter with consistently large gradients gets a small step; a rarely
updated one keeps a large step. That is exactly right for sparse features, and
AdaGrad came out of convex problems where it has strong guarantees.

**Its flaw is in the first line.** $G_t$ is a sum of non-negative terms, so it
only ever grows, and $\eta/\sqrt{G_t}$ only ever shrinks — monotonically,
toward zero, with no reference to whether you have arrived anywhere. On a
non-convex problem that needs $10^5$ steps, the effective learning rate is
negligible long before the end, and training stalls while the loss is still
falling. Everything after AdaGrad is a fix for this one line.

## RMSprop

The fix: replace the sum with an exponential moving average, so old gradients
are forgotten.

$$
v_t = \beta_2 v_{t-1} + (1 - \beta_2)\, g_t^2,
\qquad
\theta_{t+1} = \theta_t - \frac{\eta}{\sqrt{v_t} + \epsilon}\, g_t
$$

$v_t$ now estimates the *recent* mean square of each coordinate's gradient
rather than its lifetime total, so it can go down as well as up. The effective
step size tracks the current gradient scale indefinitely, with a horizon of
$1/(1-\beta_2)$ steps — 1000 at the usual $\beta_2 = 0.999$, deliberately much
longer than momentum's, because this is a scale estimate and should be stable.

Read $g_t/\sqrt{v_t}$ as a **normalised gradient**: dividing by the root mean
square of recent gradients makes the step roughly unit-sized per parameter
regardless of the loss's absolute scale. Multiplying the loss by 1000 changes
nothing about an RMSprop trajectory.

## Adam

Adam is momentum in the numerator and RMSprop in the denominator, plus one
correction.

$$
m_t = \beta_1 m_{t-1} + (1 - \beta_1)\, g_t
$$

$$
v_t = \beta_2 v_{t-1} + (1 - \beta_2)\, g_t^2
$$

$$
\hat{m}_t = \frac{m_t}{1 - \beta_1^{\,t}},
\qquad
\hat{v}_t = \frac{v_t}{1 - \beta_2^{\,t}}
$$

$$
\theta_{t+1} = \theta_t - \eta\, \frac{\hat{m}_t}{\sqrt{\hat{v}_t} + \epsilon}
$$

with $m_0 = v_0 = 0$ and defaults $\beta_1 = 0.9$, $\beta_2 = 0.999$,
$\eta = 10^{-3}$.

**Why the bias correction is needed.** Both averages start at zero, which is
not a neutral starting value but a strong pull toward zero that takes
$1/(1-\beta_2)$ steps to wash out. Unroll $m_t$ with a stationary gradient
$\mathbb{E}[g_t] = g$:

$$
\mathbb{E}[m_t] = (1 - \beta_1)\sum_{k=0}^{t-1}\beta_1^{\,k}\,\mathbb{E}[g]
= \big(1 - \beta_1^{\,t}\big)\, g
$$

So $m_t$ underestimates by exactly the factor $1 - \beta_1^{\,t}$, and
dividing it out makes the estimate unbiased. At $t = 1$ this rescales $m_1$ by
$1/(1-0.9) = 10$ and $v_1$ by $1/(1-0.999) = 1000$ — without it the first
thousand steps of an Adam run are badly undersized, in a ratio that differs
between numerator and denominator.

$\hat{m}_t/\sqrt{\hat{v}_t}$ is a signal-to-noise ratio: large when recent
gradients agree, near zero when they cancel. So Adam automatically takes small
steps where the gradient is inconsistent, which is a reasonable thing to want
and is roughly why it needs so little tuning.

## AdamW

Weight decay is meant to shrink parameters toward zero. The classical way is to
add an $L_2$ term to the loss, which adds $\lambda\theta_t$ to the gradient:

$$
g_t \leftarrow g_t + \lambda \theta_t
$$

With SGD this is exactly equivalent to shrinking $\theta$ by $\eta\lambda$ per
step. With Adam it is not, because the combined gradient then goes through the
adaptive denominator:

$$
\frac{g_t + \lambda\theta_t}{\sqrt{\hat{v}_t} + \epsilon}
$$

The decay a parameter receives has been divided by $\sqrt{\hat{v}_t}$ — so
parameters with large historical gradients get *less* regularisation and ones
with small gradients get more, which is both arbitrary and the opposite of the
usual intent. The strength of the decay is also entangled with $\eta$.

AdamW decouples it: compute the Adam step from the loss gradient alone, then
shrink separately.

$$
\theta_{t+1} = \theta_t -
\eta\,\frac{\hat{m}_t}{\sqrt{\hat{v}_t} + \epsilon} -
\eta\lambda\, \theta_t
$$

Now every parameter decays at the same relative rate, $\lambda$ can be tuned
independently of $\eta$, and the two terms do the two different jobs they were
supposed to. This is why AdamW, not Adam, is the default for transformers, and
why `Adam(weight_decay=...)` in PyTorch is almost always the wrong call —
it implements the coupled version.

Decay is normally applied to weight matrices only, not to biases or to
normalisation-layer scale parameters, which have no reason to be pulled toward
zero.

## Summary

| Optimiser    | Numerator            | Denominator         | Fixes                       |
| ------------ | -------------------- | ------------------- | --------------------------- |
| GD           | exact $g_t$          | —                   | nothing; too slow           |
| SGD          | minibatch $g_t$      | —                   | cost per step               |
| + momentum   | EMA of $g_t$         | —                   | ravines, oscillation        |
| + Nesterov   | EMA at look-ahead    | —                   | overshoot                   |
| AdaGrad      | $g_t$                | $\sqrt{\sum g^2}$   | per-parameter scale, sparsity |
| RMSprop      | $g_t$                | $\sqrt{\text{EMA}}$ | AdaGrad's stall             |
| Adam         | EMA of $g_t$         | $\sqrt{\text{EMA}}$ | both, plus the zero-init bias |
| AdamW        | same as Adam         | same as Adam        | decay coupled to the denominator |

Defaults worth starting from: **AdamW**, $\eta = 10^{-3}$ (or $10^{-4}$ for
fine-tuning), $\beta_1 = 0.9$, $\beta_2 = 0.999$, $\lambda \approx 0.01$, with
a warmup and a cosine decay on $\eta$. **SGD with Nesterov momentum**,
$\beta_1 = 0.9$, remains competitive on convolutional vision models and often
generalises slightly better, at the cost of more tuning.

## What this is not

These are all first-order methods: they use $g_t$ and nothing else. None of
them builds a curvature model, so "adaptive learning rate" does not mean
second-order — $\sqrt{v_t}$ is a gradient-magnitude estimate, not a Hessian.

None of them has any guarantee here. The convergence results for SGD and
AdaGrad are convex results; a deep network's loss is not convex, and Adam has a
known non-convergence counterexample. They are used because they work, which is
a weaker claim than it looks.

The optimiser is also rarely the thing holding you back. Learning-rate
schedule, batch size, [initialisation](../initialisation/) and normalisation
all move results more than switching between the bottom four rows of that
table.

## Questions I should be able to answer

<details>
<summary>Why does momentum help in a ravine specifically?</summary>

A ravine means curvature differs sharply by direction. Along the steep
direction the gradient flips sign every step, so consecutive terms in the sum
$v_t$ cancel. Along the shallow direction it points the same way every step, so
the terms add, up to a factor of $1/(1-\beta_1)$. The same mechanism suppresses
the oscillation and amplifies the progress.

</details>

<details>
<summary>What exactly fails in AdaGrad, and how does RMSprop fix it?</summary>

$G_t = \sum_k g_k^2$ is non-decreasing, so the effective learning rate
$\eta/\sqrt{G_t}$ decays monotonically toward zero whether or not you are near
a minimum. On a long non-convex run it reaches uselessness while the loss is
still falling. RMSprop replaces the sum with an EMA, which forgets old
gradients, so the denominator tracks the current gradient scale and can
decrease again.

</details>

<details>
<summary>Why does Adam need bias correction when momentum SGD doesn't?</summary>

Both start their averages at zero, but Adam divides one by the square root of
the other. $m_t$ is biased low by $(1-\beta_1^t)$ and $v_t$ by
$(1-\beta_2^t)$, and with $\beta_1 = 0.9$ against $\beta_2 = 0.999$ those
factors are wildly different early on, so the *ratio* is wrong, not just
scaled. In momentum SGD the single bias is a smooth warmup of the step size,
which is harmless and arguably useful.

</details>

<details>
<summary>What does $L_2$ in the loss actually do differently from AdamW's decay?</summary>

$L_2$ adds $\lambda\theta_t$ to the gradient, so the decay is divided by
$\sqrt{\hat{v}_t} + \epsilon$ along with everything else. Parameters with large
recent gradients are then decayed less, parameters with small ones more, and
the strength depends on $\eta$. AdamW applies $-\eta\lambda\theta_t$ outside
the adaptive term, so every parameter decays at the same relative rate.

</details>

<details>
<summary>Why is a non-monotone loss curve expected rather than a bug?</summary>

A minibatch gradient is an unbiased estimate with nonzero variance, so a step
reduces the loss *on that batch*, in expectation — not necessarily the loss on
the full training set, and not on every step. Expect the curve to fall with
noise on top, with the noise scaling with $\eta$ and inversely with batch size.

</details>

## Related

- [Weight initialisation](../initialisation/) — the optimiser can't rescue a
  badly scaled start; both are about keeping step sizes sane.
- [Activation functions](../activation-functions/) — where $g_t$ comes from,
  and what kills it.
