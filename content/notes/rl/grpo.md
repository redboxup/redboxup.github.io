---
title: "GRPO"
blurb: "PPO without a value network."
kind: algorithm
math: true
confidence: shaky
---

Group Relative Policy Optimisation (GRPO) is PPO with the value model replaced by a group baseline.
It was introduced in the DeepSeekMath paper in 2024, and became widely known when DeepSeek-R1 used it.

The language model section of the [PPO note](/notes/rl/ppo/) raised two problems with the value model.
It is one of four large models held in memory, and it has to predict how a complete response will be scored from only its first few tokens.
GRPO drops it.
Instead, it samples several responses to the same prompt and compares each one with the others, as RLOO does in the [baselines note](/notes/rl/baselines/).

Everything else is PPO: importance ratios, clipping, and several epochs on each batch.

## Group-relative advantages

For a prompt $x$, sample $k$ responses $y_1, \dots, y_k$ from $\pi_{\theta_\text{old}}$, and score them $R_1, \dots, R_k$.
The reward can come from a reward model, or from a program that checks the answer, as DeepSeek-R1 did for maths and code.

The advantage of response $i$ is its reward, standardised within the group:

$$
\begin{equation}
\hat{A}_i = \frac{R_i - \operatorname{mean}(R_1, \dots, R_k)}{\operatorname{std}(R_1, \dots, R_k)}.
\label{eq:group_advantage}
\end{equation}
$$

Every token of response $i$ gets this same advantage.

Both parts have appeared before.
The mean is a Monte Carlo estimate of how well the policy does on this prompt, the $V^\pi$ part, as in RLOO.
RLOO leaves the response itself out of the mean, and GRPO does not, but the baselines note showed that including it only scales the advantage by the constant $\frac{k-1}{k}$.

The standard deviation is the standardisation from the PPO note, applied to each group separately rather than to the whole batch.
Implementations add a small constant to it, so that a group with identical rewards does not divide by zero.
There is no critic, so there is no GAE, no $\lambda$, and no value loss.

## The objective

The per-token clipped term is PPO's, with the group advantage:

$$
\begin{equation}
L_{i,t}^\text{CLIP}(\theta) =
\min\Big(\rho_{i,t}(\theta)\, \hat{A}_i,\ \operatorname{clip}\big(\rho_{i,t}(\theta), 1 - \epsilon, 1 + \epsilon\big)\, \hat{A}_i\Big),
\label{eq:grpo_clip_term}
\end{equation}
$$

where $\rho_{i,t}$ is the ratio for token $t$ of response $i$, at the state $s_{i,t} = (x, y_{i, \lt t})$, as in PPO.

GRPO averages these terms over the tokens of each response, then over the group.
It also changes where the KL penalty goes.
PPO added it to the reward at every token.
GRPO subtracts it from the objective directly:

$$
\begin{equation}
L_i(\theta) = \frac{1}{|y_i|} \sum_{t=0}^{|y_i|-1} \Big(L_{i,t}^\text{CLIP}(\theta) - \beta\, \widehat{\text{KL}}_{i,t}(\theta)\Big),
\label{eq:grpo_response}
\end{equation}
$$

$$
\begin{equation}
L^\text{GRPO}(\theta) = \mathbb{E}\left[\frac{1}{k} \sum_{i=1}^{k} L_i(\theta)\right].
\label{eq:grpo}
\end{equation}
$$

Here $|y_i|$ is the number of tokens in response $i$, and the expectation is over prompts and their groups of responses from $\pi_{\theta_\text{old}}$.

Keeping the penalty out of the reward keeps the advantage simple.
If the reward included a KL term at every token, it would no longer be one number per response, and the group comparison in eq. \eqref{eq:group_advantage} would not apply.

The penalty uses a different estimate of the KL divergence from PPO's.
Write $u_{i,t}$ for the ratio of the reference to the current policy at the sampled token,

$$
\begin{equation}
u_{i,t} = \frac{\pi_\text{ref}(y_{i,t} \mid s_{i,t})}{\pi_\theta(y_{i,t} \mid s_{i,t})},
\qquad
\widehat{\text{KL}}_{i,t} = u_{i,t} - \log u_{i,t} - 1.
\label{eq:kl_estimator}
\end{equation}
$$

<details>
<summary>Why this estimate of the KL divergence?</summary>

We want the KL divergence from the current policy to the reference at each state,

$$
\begin{equation}
D_\text{KL}\big(\pi_\theta \,\|\, \pi_\text{ref}\big)
= \mathbb{E}_{y \sim \pi_\theta}\left[\log \frac{\pi_\theta(y)}{\pi_\text{ref}(y)}\right]
= \mathbb{E}_{y \sim \pi_\theta}\left[-\log u\right],
\end{equation}
$$

where we drop the state from the notation.
Computing it exactly would mean summing over the whole vocabulary, so we estimate it from the token that was sampled.

The simplest estimate is $-\log u$, the same form as PPO's $\text{kl}_t$.
It is unbiased, but a single value can be negative, even though the KL divergence never is, and it is noisy.

GRPO adds $u - 1$, which has expectation zero:

$$
\begin{equation}
\mathbb{E}_{y \sim \pi_\theta}[u]
= \sum_y \pi_\theta(y)\, \frac{\pi_\text{ref}(y)}{\pi_\theta(y)}
= \sum_y \pi_\text{ref}(y) = 1.
\end{equation}
$$

So the estimate $u - \log u - 1$ is still unbiased.
It is also never negative, because $\log u$ is never larger than $u - 1$ for positive $u$, and the two are equal only at $u = 1$.
And when the two policies are close, $u \approx 1$ and the estimate is about $\frac{1}{2}(u - 1)^2$, which is small and varies little.

Strictly, the expectations are under $\pi_\theta$, while the tokens were sampled from $\pi_{\theta_\text{old}}$.
The two are close during the update, so this is usually ignored.

The estimator comes from a note by John Schulman on approximating the KL divergence.

</details>

## The algorithm

Algorithm 5 replaces Algorithm 4 from the PPO note.
The highlighted lines are what GRPO changes.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 5</b> $\operatorname{GRPO}(\theta, \alpha, \epsilon, \beta, k, K)$</span><span class="rep">replaces Algorithm 4</span></p>
  <p class="algo-io"><b>Input:</b> initial policy parameters $\theta$, learning rate $\alpha$, clip range $\epsilon$, KL weight $\beta$, responses per prompt $k$, number of epochs $K$<br>
  <b>Output:</b> trained policy parameters $\theta$</p>
  <ol>
    <li><span><b>repeat</b></span></li>
    <li class="in"><span>$\theta_\text{old} \leftarrow \theta$</span></li>
    <li class="in new"><span>for each prompt $x$, sample $k$ responses $y_i \sim \pi_{\theta_\text{old}}(\cdot \mid x)$ with rewards $R_i$</span></li>
    <li class="in new"><span>store the log-probabilities of every token under $\pi_{\theta_\text{old}}$ and $\pi_\text{ref}$</span></li>
    <li class="in new"><span>$\hat{A}_i \leftarrow (R_i - \operatorname{mean}(R)) / \operatorname{std}(R)$ within each group</span><span class="why">no critic</span></li>
    <li class="in"><span><b>for</b> $K$ epochs, <b>for each</b> minibatch $B$ of responses <b>do</b></span></li>
    <li class="in2"><span>compute $\rho_{i,t}$ and $\widehat{\text{KL}}_{i,t}$ for every token in $B$</span></li>
    <li class="in2 new"><span>$\theta \leftarrow \theta + \alpha\, \nabla_\theta \frac{1}{|B|} \sum_{i \in B} L_i(\theta)$</span><span class="why">clipped term minus KL</span></li>
    <li><span><b>until</b> the policy stops improving</span></li>
    <li><span><b>return</b> $\theta$</span></li>
  </ol>
</div>

Compared with Algorithm 4, the TD errors, GAE, value targets and critic update are gone, and so are the critic's parameters $\phi$, its learning rate $\alpha_V$ and $\lambda$.

## Trade-offs

GRPO's main gain is that it has no value model.
It needs three models instead of four, or only two networks when the reward comes from a program, and nothing has to predict the final reward from a partial response.

The price is paid in generation.
Each prompt needs $k$ responses, so the slowest part of training costs $k$ times as much per prompt.
The DeepSeekMath paper used 64.

GRPO also gives up per-token credit.
Every token in a response shares one advantage.
PPO's value model could, in principle, tell which part of a response helped, and GRPO cannot.

## Limitations

**Groups with identical rewards teach nothing.**
If every response in a group gets the same reward, every advantage is zero.
With a checker that marks answers right or wrong, this happens whenever a prompt is too easy or too hard for the current policy, so a growing share of each batch can be wasted.

**Length bias.**
Eq. \eqref{eq:grpo_response} divides by the length of the response.
Take a wrong answer, with a negative advantage. A longer response spreads the same penalty over more tokens, so each token is pushed down less.
For a right answer, a shorter response gets a larger push per token.
Together, these can make wrong answers grow longer over training.

**Difficulty bias.**
Dividing by each group's standard deviation gives every group a similar total weight, however much its rewards vary.
A prompt the policy almost always gets right has a small standard deviation, so its few differences are scaled up.
PPO's standardisation over the whole batch keeps groups in proportion to each other.

**One step per batch.**
Many implementations take a single gradient step on each batch.
Then $\theta = \theta_\text{old}$ when the gradient is taken, every ratio is 1, and clipping never acts.
Apart from the KL penalty, GRPO becomes REINFORCE with a standardised group baseline, very close to RLOO.

Later work addresses these.
Dr. GRPO removes the division by length and by the standard deviation.
DAPO averages over all the tokens in a batch instead of per response, and drops groups whose rewards are all the same.
The next notes, [GSPO](/notes/rl/gspo/) and [CISPO](/notes/rl/cispo/), change the ratio and the clipping instead.
