---
title: "ResNet"
blurb: "The identity shortcut, and why it made depth stop hurting."
kind: architecture
math: true
confidence: ok
---

## In one line

Add the input of a block to its output. The gradient then has a path back
through the network whose derivative is exactly 1, so depth stops degrading
trainability — which is what let networks go from ~20 layers to >100.

## The problem it solved

By 2015 initialisation and batch normalisation had fixed the vanishing-gradient
problem well enough that deep networks *trained*. But a 56-layer plain CNN had
higher **training** error than a 20-layer one.

That is the key observation, and it rules out the obvious explanations. Not
overfitting — overfitting raises test error while lowering training error. Not
vanishing gradients — BatchNorm had handled that. This is a 56-layer network
failing to fit data a 20-layer network fits, which is strange, because the
deeper network *contains* the shallower one as a special case: set the extra 36
layers to the identity map and you reproduce it exactly.

So the deeper network's hypothesis class is strictly larger, yet optimisation
can't find a solution inside it that it can find in the smaller class. The
failure is in the optimiser, not the capacity. He et al. called this
**degradation**, and the diagnosis is that stacked nonlinear layers are bad at
*learning* an identity map, even though they can represent it.

## The fix

Stop asking the block to produce the mapping, and ask it for the difference
from the input:

$$
y = \mathcal{F}(x) + x
$$

where $\mathcal{F}$ is the usual stack of two or three conv-BN-ReLU layers, and
the $+\,x$ is a parameter-free addition of the block's input. Nothing else
changes.

The point is which function is cheap to express. Before, "pass the input
through unchanged" needed the weights to conspire to produce the identity.
Now it needs $\mathcal{F}(x) = 0$ — which is what weight decay and
near-zero-initialised weights produce *by default*. The identity went from the
hardest thing for a block to learn to the free default, and a block only moves
away from it if the data pays for it.

## Why the gradient argument works

Differentiate the block:

$$
\frac{\partial y}{\partial x} = I + \frac{\partial \mathcal{F}}{\partial x}
$$

The $I$ matters. In a plain network, backprop through $L$ layers multiplies $L$
Jacobians, and the product decays or explodes geometrically — the same
compounding seen in [weight initialisation](../initialisation/). Here, expanding
the product over $L$ residual blocks gives

$$
\prod_{l=1}^{L}\left(I + \frac{\partial \mathcal{F}_l}{\partial x}\right)
= I + \sum_{l} \frac{\partial \mathcal{F}_l}{\partial x} + (\text{higher-order terms})
$$

which contains a bare $I$: a path by which the gradient reaches the first layer
completely unattenuated, no matter how deep the network is. The product has
become a **sum over paths** of different lengths, and the shortest path has
length zero. A deep ResNet behaves less like one very deep network than like an
ensemble of many paths, most of them short.

## The blocks

**Basic block** (ResNet-18/34): two $3\times3$ convolutions.

$$
\mathcal{F}(x) = W_2\,\varphi\big(\mathrm{BN}(W_1 x)\big)
$$

with $\varphi$ = ReLU, BN after each convolution, and the final ReLU applied
*after* the addition.

**Bottleneck block** (ResNet-50/101/152): $1\times1$ down to a quarter of the
channels, $3\times3$ there, $1\times1$ back up. The $3\times3$ — the expensive
one — runs at reduced width, so the block is much cheaper than two full-width
$3\times3$s and more layers fit in the same budget.

**When shapes don't match.** At each stage transition the spatial size halves
and the channel count doubles, so $x$ cannot be added to $\mathcal{F}(x)$
directly. The shortcut becomes a $1\times1$ convolution with stride 2. This is
the only place the shortcut has parameters, and it's worth keeping rare — the
parameter-free identity is the one doing the work.

**Pre-activation** (ResNet v2) reorders the block to BN → ReLU → conv, so the
shortcut path is a clean addition with no BN or ReLU on it at all. The identity
path from input to output is then exactly an identity, which trains deeper
networks (1000+ layers) more reliably. It's the better default.

## The variance problem it introduces

Addition is not free in the variance accounting. If $x$ and $\mathcal{F}(x)$
are roughly independent with similar variance, then

$$
\operatorname{Var}(y) \approx \operatorname{Var}(x) + \operatorname{Var}(\mathcal{F}(x))
$$

so variance grows **additively** with depth — roughly linearly in $L$ — even
with per-block gain set perfectly. That's far milder than the exponential
growth of a plain network, but it isn't nothing at 100 blocks.

Two standard fixes, both worth recognising because transformers use them too:
scale the residual branch by $1/\sqrt{L}$, or zero-initialise the last BN's
scale parameter $\gamma$ in each block so every block starts as exactly the
identity and learns its way out.

## Questions I should be able to answer

<details>
<summary>Why does higher training error in a deeper plain network rule out overfitting?</summary>

Overfitting means fitting the training set *too* well: training error goes
down, test error goes up. Here training error itself is higher, so the deeper
network isn't fitting the data it was given. That's an optimisation failure,
and it needs an optimisation explanation.

</details>

<details>
<summary>If a deep plain network can represent the identity, why can't it learn it?</summary>

Representable and reachable are different claims. Producing an identity from a
stack of conv-BN-ReLU layers requires a specific, coordinated setting of all
the weights, and nothing in the loss landscape guides gradient descent toward
it from a random start. The residual form changes the parameterisation so that
the identity corresponds to $\mathcal{F} = 0$ — a point the initialisation
already starts near.

</details>

<details>
<summary>What does the $I$ in $\partial y/\partial x$ actually buy?</summary>

An unattenuated route for the gradient. Expanding the product of per-block
Jacobians turns it into a sum over paths, one of which skips every residual
branch and so multiplies nothing. The gradient reaching layer 1 therefore has
a term independent of depth, instead of a product of $L$ factors that decays
geometrically.

</details>

<details>
<summary>Why is the bottleneck block cheaper than the basic block?</summary>

Convolution cost scales with (input channels × output channels), so a
full-width $3\times3$ is the dominant term. The bottleneck uses $1\times1$
convolutions — which are cheap, having no spatial extent — to cut the channel
count by 4 before the $3\times3$ and restore it after. The expensive operation
runs at a quarter width in both dimensions.

</details>

## Related

- [Weight initialisation](../initialisation/) — the compounding that residual
  connections route around, and the $1/\sqrt{L}$ correction they then need.
- [Transformer](../transformer/) — same residual-plus-normalisation skeleton,
  different block contents.
