---
title: "CISPO"
blurb: "Clips the importance-sampling weights instead of the update, so no token's gradient is thrown away."
kind: algorithm
math: true
confidence: shaky
---

CISPO, Clipped Importance Sampling weight Policy Optimisation, keeps GRPO's token ratios but changes what clipping does to them.
It was introduced in 2025 in the MiniMax-M1 paper.

In PPO and GRPO, a token whose ratio has moved too far is switched off: its gradient becomes zero.
CISPO caps the token's importance weight instead, and keeps its gradient.
Where [GSPO](/notes/rl/gspo/) moved the ratio to whole responses, CISPO stays with tokens and changes the clipping.

## The problem with switching tokens off

Recall the four cases of PPO's clipping.
A token with a positive advantage is clipped once its ratio rises above $1 + \epsilon$, and from then on it contributes nothing to the update.

The MiniMax team found that this hit a particular kind of token.
Words such as "However", "Wait" and "Recheck" are where a model starts to reflect on its reasoning, a fork in the response.
A base model assigns them low probability, because they are rare.
A low-probability token reaches the clip boundary quickly: raising its probability from $0.01$ to $0.02$ already gives a ratio of 2, while raising a common token from $0.5$ to $0.6$ gives only $1.2$.

So these tokens were clipped after the first update on each batch, and contributed nothing to the updates after that.
The team used 16 updates per batch, so most of the learning signal for exactly the tokens that start long reasoning was being thrown away.
With GRPO, their model struggled to learn long chains of reasoning.
Raising the upper clip bound, as DAPO does, helped less than they hoped in this setting.

## The objective

Start from REINFORCE with an importance weight on each token, treated as a constant:

$$
\begin{equation}
\operatorname{sg}\big[\rho_{i,t}(\theta)\big]\, \hat{A}_i \log \pi_\theta(y_{i,t} \mid s_{i,t}).
\label{eq:is_reinforce}
\end{equation}
$$

$\operatorname{sg}$ stands for stop-gradient: the value inside is used, but it is treated as a constant when we differentiate.
The gradient of this term is $\rho_{i,t}\, \hat{A}_i\, \nabla_\theta \log \pi_\theta(y_{i,t} \mid s_{i,t})$, which by the ratio-gradient identity in the PPO note equals $\hat{A}_i\, \nabla_\theta \rho_{i,t}$.
So, without clipping, this is the gradient of PPO's surrogate objective $L$, written differently.

CISPO clips the weight inside the stop-gradient:

$$
\begin{equation}
\hat{w}_{i,t} = \operatorname{clip}\big(\rho_{i,t}(\theta), 1 - \epsilon_\text{low}, 1 + \epsilon_\text{high}\big),
\label{eq:clipped_weight}
\end{equation}
$$

$$
\begin{equation}
L^\text{CISPO}(\theta) =
\mathbb{E}\left[\frac{1}{\sum_{j} |y_j|} \sum_{i=1}^{k} \sum_{t=0}^{|y_i|-1} \operatorname{sg}\big[\hat{w}_{i,t}\big]\, \hat{A}_i \log \pi_\theta(y_{i,t} \mid s_{i,t})\right].
\label{eq:cispo}
\end{equation}
$$

The advantages $\hat{A}_i$ are GRPO's group-relative ones, and there is no KL penalty.
In practice the paper sets $\epsilon_\text{low}$ large enough that there is no lower bound, and only tunes $\epsilon_\text{high}$.

The loss is averaged over all the tokens in the group, rather than over each response and then over the group as in GRPO.
This removes the division by each response's length that caused GRPO's length bias.

## What changes in the gradient

Each token contributes

$$
\begin{equation}
\hat{w}_{i,t}\, \hat{A}_i\, \nabla_\theta \log \pi_\theta(y_{i,t} \mid s_{i,t}).
\label{eq:cispo_gradient}
\end{equation}
$$

Compare PPO's clipped gradient: $\rho_{i,t}\, \hat{A}_i\, \nabla_\theta \log \pi_\theta$ when the token is not clipped, and zero when it is.
CISPO never gives zero.
Where PPO would switch a token off, CISPO keeps pushing it, but with its weight capped at $1 + \epsilon_\text{high}$.

That is also what CISPO gives up.
PPO's zero gradient was the brake that stopped a token's probability moving further from $\pi_{\theta_\text{old}}$.
CISPO only limits how hard each token is pushed, not whether it keeps moving, so it relies on a small learning rate to stay close.

The paper also gives a more general form, with a mask that switches tokens off in exactly PPO's two clipped cases.
With the mask, the objective behaves like PPO.
Without it, it is CISPO.

## The algorithm

Algorithm 7 replaces Algorithm 5 from the GRPO note.
The highlighted lines are what CISPO changes.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 7</b> $\operatorname{CISPO}(\theta, \alpha, \epsilon_\text{high}, k, K)$</span><span class="rep">replaces Algorithm 5</span></p>
  <p class="algo-io"><b>Input:</b> initial policy parameters $\theta$, learning rate $\alpha$, upper clip bound $\epsilon_\text{high}$, responses per prompt $k$, number of epochs $K$<br>
  <b>Output:</b> trained policy parameters $\theta$</p>
  <ol>
    <li><span><b>repeat</b></span></li>
    <li class="in"><span>$\theta_\text{old} \leftarrow \theta$</span></li>
    <li class="in"><span>for each prompt $x$, sample $k$ responses $y_i \sim \pi_{\theta_\text{old}}(\cdot \mid x)$ with rewards $R_i$</span></li>
    <li class="in new"><span>store the log-probabilities of every token under $\pi_{\theta_\text{old}}$</span><span class="why">no KL penalty</span></li>
    <li class="in"><span>$\hat{A}_i \leftarrow (R_i - \operatorname{mean}(R)) / \operatorname{std}(R)$ within each group</span></li>
    <li class="in"><span><b>for</b> $K$ epochs, <b>for each</b> minibatch $B$ of responses <b>do</b></span></li>
    <li class="in2 new"><span>$\hat{w}_{i,t} \leftarrow \min(\rho_{i,t},\, 1 + \epsilon_\text{high})$ for every token in $B$</span><span class="why">a constant</span></li>
    <li class="in2 new"><span>$\theta \leftarrow \theta + \alpha\, \nabla_\theta \frac{1}{\sum_{i \in B} |y_i|} \sum_{i \in B} \sum_t \hat{w}_{i,t}\, \hat{A}_i \log \pi_\theta(y_{i,t} \mid s_{i,t})$</span></li>
    <li><span><b>until</b> the policy stops improving</span></li>
    <li><span><b>return</b> $\theta$</span></li>
  </ol>
</div>

Line 7 drops the lower bound, as the paper does in practice.

## Trade-offs and limitations

CISPO's gain is that every token keeps contributing, including rare ones whose probability changes fast.
The paper reports that, training a 32B model on maths, CISPO matched DAPO's performance in half the training steps and did better than GRPO.

The cost is the trust region.
Clipping the weight makes the gradient slightly biased, and nothing switches off a token that has moved too far.
This matters most with many updates per batch, which is also where CISPO helps most.

Everything about the advantages is inherited from GRPO, so groups with identical rewards still teach nothing.
The paper handles this as DAPO does, by dropping such groups.

The results are mostly the authors' own, from one paper.

## Looking back

The three notes after PPO each change one part of it.
GRPO replaces the value model with a group baseline.
GSPO moves the importance ratio and clipping from tokens to whole responses.
CISPO keeps token ratios, but clips the weight rather than the gradient.
