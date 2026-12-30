---
title: "GSPO"
blurb: "GRPO with the importance ratio and clipping applied per sequence."
kind: algorithm
math: true
confidence: shaky
---

Group Sequence Policy Optimisation (GSPO) is GRPO with one importance ratio per response instead of one per token, and with clipping applied to whole responses.
It was introduced by the Qwen team in 2025, who used it in the reinforcement learning of their Qwen3 models.

Their motivation was stability.
Training large models with GRPO, especially mixture-of-experts models, was unstable and could collapse in ways it did not recover from.
GSPO keeps everything else from [GRPO](/notes/rl/grpo/): the group of responses, the group-relative advantage and the clipped objective.

## The problem with token ratios

The last section of the [PPO note](/notes/rl/ppo/) called one ratio per token a choice, not a requirement.
GSPO's answer is that the unit of the objective should match the unit of the reward.
The reward judges the whole response, so the correction for sampling from $\pi_{\theta_\text{old}}$ should too.

The token ratio $\rho_{i,t}$ also does a poor job of the correction it is meant to make.
Importance sampling corrects one distribution into another by averaging many weighted samples.
Each token ratio is built from a single sample of the next-token distribution at that point, so it is a noisy weight, not a correction.
Over a long response, that noise adds up, and clipping individual tokens can make it worse.

Mixture-of-experts models make this sharper.
Such a model sends each token through a few of many expert sub-networks, chosen by the model itself.
After an update, the choice can change: the GSPO paper reports that about 10% of the experts used for the same response changed after each update of a 30B mixture-of-experts model.
A token's probability can then jump even when the response as a whole barely changed, and its ratio jumps with it.
GRPO needed a workaround, reusing the old policy's expert choices when computing the ratios.
GSPO does not.

## The sequence ratio

The exact ratio for a whole response is the product of its token ratios.
The importance sampling section of the PPO note rejected it for exactly that reason: with a ratio of $1.1$ at each of 100 tokens, the product is about $13{,}800$.

GSPO keeps the product, but takes its $|y_i|$-th root:

$$
\begin{equation}
\bar{\rho}_i(\theta)
= \left(\frac{\pi_\theta(y_i \mid x)}{\pi_{\theta_\text{old}}(y_i \mid x)}\right)^{1/|y_i|}
= \exp\left(\frac{1}{|y_i|} \sum_{t=0}^{|y_i|-1} \log \rho_{i,t}(\theta)\right).
\label{eq:sequence_ratio}
\end{equation}
$$

This is the geometric mean of the token ratios.
In the same example, it is $1.1$.
The paper calls it $s_i$. We write $\bar{\rho}_i$, since $s_{i,t}$ is already a state.

Taking the root makes ratios of responses of different lengths comparable, so one clip range works for all of them.
It also makes the ratio move very little.
GSPO's clip range is correspondingly tiny: the paper used $3 \times 10^{-4}$ below 1 and $4 \times 10^{-4}$ above it, against $0.2$ and $0.27$ for its GRPO baseline.
That is less restrictive than it looks.
A geometric mean of $1.0004$ over 1,000 tokens still allows the probability of the whole response to grow by about half, since $1.0004^{1000} \approx 1.49$.

## The objective

The clipped term is GRPO's, with the sequence ratio and one term per response:

$$
\begin{equation}
L_i^\text{GSPO}(\theta) =
\min\Big(\bar{\rho}_i(\theta)\, \hat{A}_i,\ \operatorname{clip}\big(\bar{\rho}_i(\theta), 1 - \epsilon, 1 + \epsilon\big)\, \hat{A}_i\Big),
\label{eq:gspo_term}
\end{equation}
$$

$$
\begin{equation}
L^\text{GSPO}(\theta) = \mathbb{E}\left[\frac{1}{k} \sum_{i=1}^{k} L_i^\text{GSPO}(\theta)\right].
\label{eq:gspo}
\end{equation}
$$

The advantages $\hat{A}_i$ are GRPO's group-relative ones.
The paper leaves out the KL penalty, since it is not what the paper is about.
GRPO's penalty can be added back unchanged.

## What changes in the gradient

Differentiating eq. \eqref{eq:sequence_ratio} gives $\nabla_\theta \bar{\rho}_i = \bar{\rho}_i \cdot \frac{1}{|y_i|} \sum_t \nabla_\theta \log \pi_\theta(y_{i,t} \mid s_{i,t})$.
So, where a response is not clipped, its gradient is

$$
\begin{equation}
\hat{A}_i\, \bar{\rho}_i(\theta)\, \frac{1}{|y_i|} \sum_{t=0}^{|y_i|-1} \nabla_\theta \log \pi_\theta(y_{i,t} \mid s_{i,t}).
\label{eq:gspo_gradient}
\end{equation}
$$

In GRPO, the same response contributes

$$
\begin{equation}
\hat{A}_i\, \frac{1}{|y_i|} \sum_{t=0}^{|y_i|-1} \rho_{i,t}(\theta)\, \nabla_\theta \log \pi_\theta(y_{i,t} \mid s_{i,t}).
\label{eq:grpo_gradient}
\end{equation}
$$

The difference is where the ratio sits.
GRPO weights each token by its own ratio, so a token whose probability jumped gets a different weight from its neighbours.
GSPO gives every token in a response the same weight, $\bar{\rho}_i$.

Clipping changes in the same way.
In GRPO, single tokens are switched off.
In GSPO, a response that has moved too far is switched off as a whole.
The paper reports that GSPO clips about a hundred times more tokens than GRPO, yet learns more efficiently, which suggests the gradients it keeps are more useful.

## The algorithm

Algorithm 6 replaces Algorithm 5 from the GRPO note.
The highlighted lines are what GSPO changes.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 6</b> $\operatorname{GSPO}(\theta, \alpha, \epsilon, k, K)$</span><span class="rep">replaces Algorithm 5</span></p>
  <p class="algo-io"><b>Input:</b> initial policy parameters $\theta$, learning rate $\alpha$, clip range $\epsilon$, responses per prompt $k$, number of epochs $K$<br>
  <b>Output:</b> trained policy parameters $\theta$</p>
  <ol>
    <li><span><b>repeat</b></span></li>
    <li class="in"><span>$\theta_\text{old} \leftarrow \theta$</span></li>
    <li class="in"><span>for each prompt $x$, sample $k$ responses $y_i \sim \pi_{\theta_\text{old}}(\cdot \mid x)$ with rewards $R_i$</span></li>
    <li class="in new"><span>store the log-probabilities of every token under $\pi_{\theta_\text{old}}$</span><span class="why">no KL penalty</span></li>
    <li class="in"><span>$\hat{A}_i \leftarrow (R_i - \operatorname{mean}(R)) / \operatorname{std}(R)$ within each group</span></li>
    <li class="in"><span><b>for</b> $K$ epochs, <b>for each</b> minibatch $B$ of responses <b>do</b></span></li>
    <li class="in2 new"><span>$\bar{\rho}_i \leftarrow \exp\big(\frac{1}{|y_i|} \sum_t \log \rho_{i,t}\big)$ for each response in $B$</span><span class="why">one ratio per response</span></li>
    <li class="in2 new"><span>$\theta \leftarrow \theta + \alpha\, \nabla_\theta \frac{1}{|B|} \sum_{i \in B} L_i^\text{GSPO}(\theta)$</span></li>
    <li><span><b>until</b> the policy stops improving</span></li>
    <li><span><b>return</b> $\theta$</span></li>
  </ol>
</div>

## Trade-offs and limitations

GSPO's gain is stability, especially for mixture-of-experts models, without the workaround GRPO needed.
The paper also points to a practical benefit.
The probabilities computed by the fast inference software that generates responses differ slightly from those computed by the training software.
A response-level ratio is less sensitive to these small differences than a token-level one.

The cost is coarser control.
A response is kept or switched off as a whole, so a few tokens that moved a lot cannot be clipped on their own.

$\bar{\rho}_i$ is not an exact importance weight either.
The exact correction would be the full product, which GSPO avoids for the same reason PPO did.
Like PPO's per-token ratio, it is a practical choice that works rather than an exact rewriting.

Everything GSPO inherits from GRPO stays as it was.
Groups with identical rewards still teach nothing, the group standard deviation still weights prompts unevenly, and eq. \eqref{eq:gspo_gradient} still divides by the length of the response.

The results so far are mostly the authors' own.
The paper also gives a variant, GSPO-token, which is numerically the same but allows a different advantage for each token, for settings such as multi-turn conversations where a response-level advantage is too coarse.

The next note, [CISPO](/notes/rl/cispo/), goes the other way: it keeps the token ratios, but changes what clipping does to them.
