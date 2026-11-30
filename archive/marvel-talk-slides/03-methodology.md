<!-- .slide: class="divider" id="method" -->

Section three <!-- .element: class="kicker" -->

## MARVEL

One encoder on the hypersphere, three margin-aware experts, and a head whose only job is “ID or not”.

Note:
Setup first, then the architecture in one picture, then each of the three
components in turn.

---

## Problem setup

- **Inputs and labels:** $x \in \mathcal{X} \subset \mathbb{R}^v$, ID labels $\mathcal{Y}^{\text{in}} = \lbrace 1, \dots, K \rbrace$, long-tailed prior $P(Y=k) \propto k^{-\alpha}$
- **Auxiliary outliers:** $\mathcal{D}^{\text{aux}}$, drawn from ImageNet-100 and given an explicit $(K+1)$-th class
- **Two answers are needed at test time** — reject, and if not rejected, classify:

<div class="eq">
$$
G_\lambda(x) = \begin{cases} \text{ID}, & S_{\text{OOD}}(x) < \lambda \\ \text{OOD}, & S_{\text{OOD}}(x) \ge \lambda \end{cases}
\qquad\qquad
\hat{y} = \arg\max_{c \in \mathcal{Y}^{\text{in}}} p_c(x)
$$
</div>

Note:
Stress that these are two separate decisions with two separate failure modes,
and that most methods derive both from the same logit vector.

---

## Architecture

A shared encoder $f: \mathcal{X} \to \mathbb{R}^d$, normalised onto the unit hypersphere $\mathbb{S}^{d-1}$, feeds four heads — three class experts and one outlier head. <!-- .element: class="lead" -->

1. **Nonlinear vMF classifier** — exponential-family logits giving curved angular boundaries
2. **Margin-aware expert ensemble** — three experts at $\tau = 0, 1, 2$: head-biased, balanced, tail-biased
3. **Outlier expert** $g^{\text{out}}$ — a binary ID / OOD head, trained separately

Each is a response to one of the three gaps in the previous section. <!-- .element: class="muted" -->

Note:
Name the three, then move to the figure on the next slide and trace a batch
through it.

---

## Architecture, end to end

![MARVEL architecture: encoder, hypersphere, three NvMF experts and one outlier expert](images/method-architecture-overview.png)

Note:
Walk left to right: shared encoder, unit hypersphere, three margin-aware NvMF
experts, one binary outlier expert. Panel (d) is the NvMF logit — the memory
bank and the log-partition ratio. Panel (e) is margin enforcement.

---

## Why the hypersphere, and why nonlinear

- Under long-tailed training, **classifier weight norms track class frequency** — predictions drift toward head classes before the features say anything
- Normalising onto $\mathbb{S}^{d-1}$ removes that norm, leaving **angular** discrimination via the von Mises-Fisher density:

<div class="eq">
$$ p(x \mid \mu, \kappa) = C_d(\kappa) \exp(\kappa \mu^\top x) $$
</div>

- But plain vMF maximum likelihood gives $l_c(x) = \kappa \mu_c^\top x$ — a **linear**, single-mode boundary. The same cosine classifier as before

![Classifier weight norms by class on CIFAR-10-LT and CIFAR-100-LT](images/method-weight-norms.png)

Note:
In the figure the norm falls steadily from head to tail under momentum.
Normalisation fixes the magnitude problem but not the shape problem — that is
the next slide.

---

## Nonlinear vMF logits

- In canonical exponential-family form, vMF has natural parameter $\eta_c = \kappa_c \mu_c$ and log-partition $A(\eta_c) = -\log C_d(\kappa_c)$
- **The idea:** score a class by the *cost of absorbing* $x$ — the negative change in log-partition:

<div class="eq">
$$ l_c(x) = -\Delta A(x) = -\log \frac{C_d \left( \lVert \kappa_c \mu_c + x \rVert \right)}{C_d(\kappa_c)} $$
</div>

- Finite $\kappa_c$ curves the boundary on the sphere; as $\kappa_c$ grows the logit returns to plain cosine similarity, so nothing is given up

Down arrow for the proof. <!-- .element: class="muted" -->

Note:
The concentration kappa is learned per class, so a tail class can hold a wider,
differently shaped region instead of being forced into the same cone as the head.

--

### Theorem 1 — asymptotic cosine equivalence

For $x, \mu$ on the unit sphere $\mathbb{S}^{d-1}$, as $\kappa \to \infty$: <!-- .element: class="lead" -->

<div class="eq">
$$ l(x; \kappa, \mu) = -\log \frac{C_d(\lVert \kappa\mu + x \rVert)}{C_d(\kappa)} = \mu^\top x + \mathcal{O}(\kappa^{-1}) $$
</div>

**Sketch.** Write $\rho = \mu^\top x$ and expand the norm:

<div class="eq">
$$ \lVert \kappa\mu + x \rVert = \sqrt{\kappa^2 + 2\kappa\rho + 1} = \kappa + \rho + \frac{1-\rho^2}{2\kappa} + \mathcal{O}(\kappa^{-2}) $$
</div>

Substituting into the asymptotic expansion of $I_\nu(\kappa)$, the leading $\kappa$ and $\log \kappa$ terms cancel between numerator and denominator, leaving $\rho$.

Note:
Backup slide. Only open this if someone asks in what sense NvMF generalises the
cosine classifier rather than replacing it.

---

## Margin-aware experts

- Curved boundaries alone still leave sparse tail clusters crowded by head classes
- Add an asymmetric pairwise margin $\Delta_{yc} = \tau \log(\pi_c / \pi_y)$ to the loss:

<div class="eq">
$$ \mathcal{L}_{\text{NvMF}}^{\tau} = \log \left( 1 + \sum_{c \neq y} \exp \left( l_c^{\tau} - l_y^{\tau} + \tau \log \frac{\pi_c}{\pi_y} \right) \right) $$
</div>

- **One expert per regime**, rather than one head compromising between them:

| $\tau = 0$ | $\tau = 1$ | $\tau = 2$ |
| --- | --- | --- |
| head-biased — best raw accuracy | balanced — prior-consistent | tail-biased — strong minority protection |

Note:
A positive margin pushes tail logits up against head classes. Running all three
taus and averaging means tail protection does not come out of head accuracy.

---

## The outlier expert, and scoring

- The multi-class logits are busy competing *among ID classes*; asking them to also mark “none of the above” overloads them
- **Outlier expert** $g^{\text{out}}$ — binary cross-entropy on class-balanced batches of ID against $\mathcal{D}^{\text{aux}}$
- **Joint objective**, trained end to end:

<div class="eq">
$$ \mathcal{L}_{\text{total}} = \sum_{\tau=0}^{2} \mathcal{L}_{\text{NvMF}}^{\tau} + \mathcal{L}_{\text{out}} $$
</div>

- **At inference** the two signals answer the two questions separately:

<div class="eq sm">
$$
\hat{y} = \arg\max_{c \leq K} \frac{1}{3} \sum_{\tau=0}^{2} \mathrm{softmax} \left( l_{1:K}^{\tau} \right)_c
\qquad\qquad
S_{\text{OOD}}(x) = \frac{1}{2} \left( s_{\text{NvMF}} + s_{\text{ood}} \right)
$$
</div>

Note:
The point of decoupling: the binary head sees balanced supervision and is not
distracted by class competition, so its errors are largely uncorrelated with
the NvMF score. Averaging two weakly-correlated scores is where the gain comes
from.
