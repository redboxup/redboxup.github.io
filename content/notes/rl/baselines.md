---
title: "Baselines"
blurb: "REINFORCE, Actor-Critic and RLOO."
kind: algorithm
math: true
confidence: shaky
---

To recap, the [last section](/notes/rl/vanilla-policy-gradient/) ended with this estimate of the gradient:

$$
\begin{equation}
\hat{g} =
\frac{1}{N}\sum_{i=1}^{N}
\sum_{t=0}^{T-1}
\nabla_\theta \log \pi_\theta(a_t^{(i)}\mid s_t^{(i)})
\left(G_t^{(i)}-b\right).
\label{eq:vpg_estimator}
\end{equation}
$$

The baseline $b$ there is a constant.
Subtracting it leaves the expected gradient unchanged, and a good choice of $b$ reduces the variance.
But one constant has to serve every state.

Suppose some episodes start in a strong position and others in a weak one.
Returns from the strong start are high almost whatever the policy does, and returns from the weak start are low.
With a single constant $b$, every action taken from the strong start gets a positive weight, and every action from the weak start gets a negative weight.
The weights mostly record where the episode started, not whether the actions were any good.
That is variance the gradient does not need.

The fix is to let the baseline depend on the state, $b(s_t)$.
It can then subtract the part of the return explained by the state, and leave the part explained by the action.

<details>
<summary>Show that state-dependent baseline $b(s_t)$ is still unbiased</summary>

The baseline adds the term $-\nabla_\theta \log \pi_\theta(a_t \mid s_t)\, b(s_t)$ at every timestep.
The estimate stays unbiased if this term has zero expectation.

As in the previous note, let $h_t$ be the history up to state $s_t$. Then

$$
\begin{align}
\mathbb{E}\left[\nabla_\theta \log \pi_\theta(a_t \mid s_t)\, b(s_t)\right]
&= \mathbb{E}\left[b(s_t)\, \mathbb{E}\left[\nabla_\theta \log \pi_\theta(a_t \mid s_t) \mid h_t\right]\right] \notag \\
&= \mathbb{E}\left[b(s_t) \cdot 0\right] = 0.
\label{eq:state_baseline_unbiased}
\end{align}
$$

The first step works because $s_t$ is part of $h_t$.
Once the history is known, $b(s_t)$ is a fixed number, so it can move outside the inner expectation.
The second step is the zero-mean property of the score function, shown in the previous note.

So any function of the state can be subtracted without changing the expected gradient.

The baseline must not depend on the action itself.
If it did, $b(s_t, a_t)$ could not move outside the inner expectation, and the term would become

$$
\begin{equation}
\mathbb{E}\left[\nabla_\theta \log \pi_\theta(a_t \mid s_t)\, b(s_t, a_t) \mid h_t\right]
= \sum_a \nabla_\theta \pi_\theta(a \mid s_t)\, b(s_t, a),
\label{eq:action_baseline_biased}
\end{equation}
$$

which is not zero in general.
The baseline can use anything known before the action is taken, but not the action.

</details>

<details>
<summary>Which baseline reduces the variance most?</summary>

Looking at a single timestep and a single parameter $\theta_k$, as in the previous note.

We write $\ell = \frac{\partial}{\partial \theta_k} \log \pi_\theta(a_t \mid s_t)$ and $G = G_t$, so this timestep contributes $g = \ell\,(G - b(s_t))$.

Within one state, the variance of $g$ is a parabola in $b$:

$$
\begin{equation}
\mathrm{Var}[g \mid s_t]
= \mathbb{E}[\ell^2 \mid s_t]\,\big(b(s_t) - b^*(s_t)\big)^2 + C(s_t),
\qquad
b^*(s_t) = \frac{\mathbb{E}[\ell^2 G \mid s_t]}{\mathbb{E}[\ell^2 \mid s_t]},
\label{eq:variance_parabola}
\end{equation}
$$

where $C(s_t)$ does not depend on the baseline.
The variance is smallest at $b^*(s_t)$ and grows with the square of the distance from it.
A baseline that is a little off costs little. A baseline that is far off, including no baseline at all when returns are large, costs a lot.

$b^*(s_t)$ is an average of the returns from $s_t$, weighted by $\ell^2$.
If the size of the score is roughly unrelated to the return, the weights cancel and

$$
\begin{equation}
b^*(s_t) \approx \mathbb{E}[G_t \mid s_t] = V^\pi(s_t).
\label{eq:optimal_baseline_v}
\end{equation}
$$

The exact $b^*$ is rarely used, because it needs $\ell^2$ for every parameter separately.
$V^\pi(s_t)$ is one number per state, close to optimal, and has a clear meaning.

</details>

<details>
<summary>Deriving the variance-minimising baseline</summary>

Start from the law of total variance, conditioning on $s_t$:

$$
\begin{equation}
\mathrm{Var}[g] = \mathbb{E}\big[\mathrm{Var}[g \mid s_t]\big] + \mathrm{Var}\big[\mathbb{E}[g \mid s_t]\big].
\label{eq:total_variance}
\end{equation}
$$

The policy chooses $a_t$ using only $s_t$, so the score has zero mean given $s_t$ as well, $\mathbb{E}[\ell \mid s_t] = 0$. Therefore

$$
\begin{equation}
\mathbb{E}[g \mid s_t] = \mathbb{E}[\ell G \mid s_t] - b(s_t)\,\mathbb{E}[\ell \mid s_t] = \mathbb{E}[\ell G \mid s_t],
\end{equation}
$$

which does not involve the baseline.
So only the first term of eq. \eqref{eq:total_variance} depends on $b$, and we can minimise $\mathrm{Var}[g \mid s_t]$ separately for each state.
Within one state, $b(s_t)$ is just a number $b$. Writing $\mathbb{E}_s[\cdot]$ for $\mathbb{E}[\cdot \mid s_t]$,

$$
\begin{equation}
\mathrm{Var}[g \mid s_t]
= \mathbb{E}_s\big[\ell^2 (G - b)^2\big] - \big(\mathbb{E}_s[\ell G]\big)^2.
\end{equation}
$$

The second term does not depend on $b$. Expanding the first,

$$
\begin{align}
\mathbb{E}_s\big[\ell^2 (G - b)^2\big]
&= \mathbb{E}_s[\ell^2 G^2] - 2b\,\mathbb{E}_s[\ell^2 G] + b^2\,\mathbb{E}_s[\ell^2] \notag \\
&= \mathbb{E}_s[\ell^2]\,(b - b^*)^2 + \mathbb{E}_s[\ell^2 G^2] - \mathbb{E}_s[\ell^2]\,{b^*}^2,
\end{align}
$$

with $b^* = \mathbb{E}_s[\ell^2 G] / \mathbb{E}_s[\ell^2]$.
The second line is the first with the square completed.
Everything after the first term is fixed for the state, which gives eq. \eqref{eq:variance_parabola}.

This treats one timestep on its own and ignores the cross terms between timesteps.
It shows which baseline to aim for, not the exact variance of the whole estimate.

</details>

## From baselines to advantages

The best state-dependent baseline turns out to be close to the state value $V^\pi(s_t)$, the return we expect from $s_t$ if we follow the policy.
The boxes above derive this.
$V^\pi(s_t)$ also has a useful meaning.
$G_t$ is the return that actually followed taking action $a_t$ in state $s_t$.
On average, that is the action value $Q^\pi(s_t, a_t)$.
So

$$
\begin{equation}
\mathbb{E}\left[G_t - V^\pi(s_t) \mid s_t, a_t\right]
= Q^\pi(s_t, a_t) - V^\pi(s_t)
= A^\pi(s_t, a_t).
\label{eq:mc_advantage}
\end{equation}
$$

With $V^\pi$ as the baseline, $G_t - V^\pi(s_t)$ is an estimate of the advantage: how much better $a_t$ turned out than what the policy usually gets from $s_t$.

Writing $\hat{A}_t$ for any estimate of the advantage, the gradient estimate becomes

$$
\begin{equation}
\hat{g} =
\frac{1}{N}\sum_{i=1}^{N}
\sum_{t=0}^{T-1}
\nabla_\theta \log \pi_\theta(a_t^{(i)}\mid s_t^{(i)})\,
\hat{A}_t^{(i)}.
\label{eq:pg_advantage}
\end{equation}
$$

Every algorithm in the rest of these notes uses this form.
They differ in how they compute $\hat{A}_t$, and, from PPO onwards, in what they wrap around it.

An advantage estimate has two parts: an estimate of $Q^\pi$ minus an estimate of $V^\pi$.
This note looks at three ways of filling in those parts: REINFORCE, actor-critic and RLOO.

## REINFORCE

REINFORCE fills in eq. \eqref{eq:pg_advantage} in the simplest way.
The $Q^\pi$ part is the Monte Carlo return $G_t$, and the $V^\pi$ part is a single constant $b$:

$$
\begin{equation}
\hat{A}_t = G_t - b.
\label{eq:reinforce_advantage}
\end{equation}
$$

This is the estimator this note started with, eq. \eqref{eq:vpg_estimator}.
Williams introduced it in 1992, and the name is an acronym.

> REward Increment = Nonnegative Factor × Offset Reinforcement × Characteristic Eligibility

The nonnegative factor is the learning rate $\alpha$.
The offset reinforcement is $G_t - b$.
The characteristic eligibility is $\nabla_\theta \log \pi_\theta(a_t \mid s_t)$.

Williams allowed any baseline that does not depend on the action.

### Choosing the constant

The usual choice is the average return seen so far.
A simple way to keep it is a running average, updated after each batch:

$$
\begin{equation}
b \leftarrow \beta\, b + (1 - \beta)\, \bar{G},
\label{eq:running_baseline}
\end{equation}
$$

where $\bar{G}$ is the mean reward-to-go over the batch and $\beta$ is close to 1, such as $0.9$.

The update comes after the gradient step, so the batch is never compared against a baseline computed from itself.
Using the current batch's own mean is also common.
It adds a small bias, because each return then appears in its own baseline.
The bias shrinks as the batch grows, and RLOO removes it altogether.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 1</b> $\operatorname{REINFORCE}(\theta, \alpha, \beta)$</span></p>
  <p class="algo-io"><b>Input:</b> initial policy parameters $\theta$, a learning rate $\alpha$, an averaging rate $\beta$<br>
  <b>Output:</b> trained policy parameters $\theta$</p>
  <ol>
    <li><span>$b \leftarrow 0$</span></li>
    <li><span><b>repeat</b></span></li>
    <li class="in"><span>sample trajectories $\tau_1, \dots, \tau_N$ by running $\pi_\theta$</span></li>
    <li class="in"><span>compute $G_t^{(i)}$ for every trajectory $i$ and timestep $t$</span><span class="why">reward-to-go</span></li>
    <li class="in"><span>$\hat{g} \leftarrow \frac{1}{N}\sum_{i}\sum_{t} \nabla_\theta \log \pi_\theta(a_t^{(i)} \mid s_t^{(i)})\,(G_t^{(i)} - b)$</span></li>
    <li class="in"><span>$\theta \leftarrow \theta + \alpha\, \hat{g}$</span><span class="why">gradient ascent</span></li>
    <li class="in"><span>$b \leftarrow \beta\, b + (1 - \beta)\, \bar{G}$</span><span class="why">after the step, not before</span></li>
    <li><span><b>until</b> the policy stops improving</span></li>
    <li><span><b>return</b> $\theta$</span></li>
  </ol>
</div>

### In language models

In a language model, the prompt is the starting state and each token is an action.
The state at step $t$ is the prompt plus the tokens written so far.
The reward usually comes once, at the end of the response.

With $\gamma = 1$, the reward-to-go from every token is that final reward, so $G_t = R$ for every $t$, and

$$
\begin{equation}
\hat{A}_t = R - b \quad \text{for every token in the response.}
\label{eq:reinforce_llm}
\end{equation}
$$

Every token in a response is pushed up or down by the same amount.

### Where a constant baseline falls short

Prompts differ in difficulty.
An easy prompt gets a high reward almost whatever the model writes, and a hard prompt gets a low one.
A single $b$ cannot tell them apart.
So the advantages mostly say which prompts were easy, not which responses were good.

This is the strong-start, weak-start problem from the beginning of this note, with the prompt as the start state.
The fix is a baseline that depends on the prompt: an estimate of $V^\pi$ for that prompt.
There are two ways to get one.
Actor-critic learns it with a second network.
RLOO estimates it by sampling several responses to the same prompt.

## Actor-critic

The critic is a second network, $V_\phi(s)$, with its own parameters $\phi$, trained to predict the return from state $s$.
The policy $\pi_\theta$ is the *actor*: it picks the actions.
The value network is the *critic*: it judges how each outcome compares with what was expected.

### Training the critic

The critic learns by regression.
For every state visited in the batch, it is pushed towards the return that actually followed:

$$
\begin{equation}
L_V(\phi) = \frac{1}{N}\sum_{i=1}^{N}\sum_{t=0}^{T-1}
\big(V_\phi(s_t^{(i)}) - G_t^{(i)}\big)^2.
\label{eq:critic_loss}
\end{equation}
$$

This is ordinary supervised learning, with $G_t$ as the target.
The difference is that the target keeps moving.
$V^\pi$ belongs to the current policy, and the policy changes after every update.
So the critic is always slightly out of date, and it is trained alongside the actor rather than once in advance.

### Step 1: the critic as the baseline

Replacing the constant $b$ with the critic changes only the $V^\pi$ part of the advantage estimate:

$$
\begin{equation}
\hat{A}_t = G_t - V_\phi(s_t).
\label{eq:ac_mc_advantage}
\end{equation}
$$

$V_\phi(s_t)$ depends only on the state, so the proof in the box above applies.
The estimate is still unbiased, however wrong the critic is.
A poor critic costs variance, not correctness.

### Step 2: the critic in the $Q^\pi$ part too

$G_t$ is still a Monte Carlo return.
It adds up every reward until the end of the episode, and each one brings its own randomness.
The critic offers a shortcut: take one real reward, then let the critic estimate the rest,

$$
\begin{equation}
G_t \approx r_t + \gamma V_\phi(s_{t+1}).
\end{equation}
$$

This is bootstrapping.
Using it as the $Q^\pi$ part gives

$$
\begin{equation}
\hat{A}_t = r_t + \gamma V_\phi(s_{t+1}) - V_\phi(s_t) = \delta_t,
\label{eq:ac_td_advantage}
\end{equation}
$$

the temporal-difference error.
If the critic were exact, $V_\phi = V^\pi$, the expectation of $\delta_t$ given $s_t$ and $a_t$ would be exactly $A^\pi(s_t, a_t)$.

The variance is lower, because $\delta_t$ depends on one reward and one transition rather than on everything until the end of the episode.
But the estimate is now biased whenever the critic is wrong, because the critic's error goes straight into $\hat{A}_t$.
Unlike step 1, a poor critic now costs correctness.

Steps 1 and 2 are the two ends of a dial.
In between, we could take $n$ real rewards before handing over to the critic:

$$
\begin{equation}
\hat{A}_t^{[n]} =
r_t + \gamma r_{t+1} + \dots + \gamma^{n-1} r_{t+n-1} +
\gamma^{n} V_\phi(s_{t+n}) -
V_\phi(s_t).
\label{eq:nstep_advantage}
\end{equation}
$$

With $n = 1$, this is step 2: one real reward, then the critic. The $Q^\pi$ part is pure TD.
As $n$ grows, more real rewards come in and the critic's guess is pushed further into the future, where it is discounted by $\gamma^n$.
Once $t + n$ reaches the end of the episode, there is nothing left for the critic to estimate, and the $Q^\pi$ part is the full return $G_t$.
That is step 1, and the $Q^\pi$ part is pure Monte Carlo.
We can think of this as $n = \infty$.

Turning the dial trades one problem for the other.
Small $n$ leans on the critic: low variance, but biased while the critic is wrong.
Large $n$ leans on real rewards: unbiased, but noisier, since every extra reward brings its own randomness.

Generalised advantage estimation (GAE), which PPO uses, blends all values of $n$ with a single parameter $\lambda$.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 2</b> $\operatorname{ActorCritic}(\theta, \phi, \alpha, \alpha_V)$</span></p>
  <p class="algo-io"><b>Input:</b> initial policy parameters $\theta$, initial critic parameters $\phi$, learning rates $\alpha$ for the actor and $\alpha_V$ for the critic<br>
  <b>Output:</b> trained parameters $\theta$ and $\phi$</p>
  <ol>
    <li><span><b>repeat</b></span></li>
    <li class="in"><span>sample trajectories $\tau_1, \dots, \tau_N$ by running $\pi_\theta$</span></li>
    <li class="in"><span>compute $G_t^{(i)}$ for every trajectory $i$ and timestep $t$</span><span class="why">the critic's target</span></li>
    <li class="in"><span>compute $\hat{A}_t^{(i)}$ using $V_\phi$</span><span class="why">step 1 or step 2</span></li>
    <li class="in"><span>$\hat{g} \leftarrow \frac{1}{N}\sum_{i}\sum_{t} \nabla_\theta \log \pi_\theta(a_t^{(i)} \mid s_t^{(i)})\,\hat{A}_t^{(i)}$</span></li>
    <li class="in"><span>$\theta \leftarrow \theta + \alpha\, \hat{g}$</span><span class="why">actor: gradient ascent</span></li>
    <li class="in"><span>$\phi \leftarrow \phi - \alpha_V\, \nabla_\phi L_V(\phi)$</span><span class="why">critic: gradient descent</span></li>
    <li><span><b>until</b> the policy stops improving</span></li>
    <li><span><b>return</b> $\theta, \phi$</span></li>
  </ol>
</div>

Compared with Algorithm 1, the running average is replaced by a critic with its own update.
In the actor's update, $\hat{A}_t$ is treated as a fixed number.
This matters when the actor and critic share weights, as they often do: without it, the actor's gradient would also flow through $\hat{A}_t$ and change the critic.

### In language models

The critic is usually another language model of similar size, often initialised from the reward model or the policy, with its last layer replaced by one that outputs a single number.
It predicts a value at every token, for the prompt plus the tokens written so far.

This has two costs.
The first is memory and compute: a second large model to store, run and train alongside the policy.
The second is learning: the reward arrives only at the end, so the critic has to learn, from that one number, how promising every partial response is.
Early in training its estimates are poor, and in step 2 those errors become bias.

These costs are why several recent methods drop the critic.
RLOO gets a baseline for each prompt without one, by sampling.

## RLOO

Kool, van Hoof and Welling introduced the idea in 2019, in a paper titled -- *Buy 4 REINFORCE samples, get a baseline for free!*
Ahmadian brought it to language models in 2024, under the name RLOO, for REINFORCE Leave-One-Out.
They report that it performed as well as PPO or better in their RLHF experiments, at a lower cost.

### The estimator

Take a prompt $x$ and sample $k$ responses $y_1, \dots, y_k$ from the policy, with rewards $R_1, \dots, R_k$.
The baseline for response $i$ is the average reward of the other $k - 1$:

$$
\begin{equation}
b_i = \frac{1}{k-1}\sum_{j \ne i} R_j,
\qquad
\hat{A}_i = R_i - b_i.
\label{eq:rloo_advantage}
\end{equation}
$$

In terms of the two parts, the $Q^\pi$ part is the response's own reward $R_i$, as in REINFORCE.
The $V^\pi$ part is new.
Each $R_j$ is a sample of what the policy earns on this prompt, so their average is a Monte Carlo estimate of $V^\pi(x)$.
Actor-critic learns $V^\pi$ with a network. RLOO estimates it by sampling.

As in the REINFORCE language-model case, every token in response $i$ gets the same advantage $\hat{A}_i$.
The token log-probabilities then add up to the log-probability of the whole response, so the gradient for response $i$ is

$$
\begin{equation}
\sum_{t} \nabla_\theta \log \pi_\theta(a_t \mid s_t)\, \hat{A}_i
= \nabla_\theta \log \pi_\theta(y_i \mid x)\, \hat{A}_i.
\label{eq:rloo_response_gradient}
\end{equation}
$$

The whole response is treated as a single action.

### Why leave one out

The baseline $b_i$ uses only the other responses.
They were sampled independently of $y_i$, so $b_i$ does not depend on the action being judged.
That is what the proof in the box above needs.
Strictly, the box covers baselines that are functions of the state, and $b_i$ is a random quantity instead.
The same argument still works, because $b_i$ and $y_i$ are independent given the prompt:

$$
\begin{equation}
\mathbb{E}\left[\nabla_\theta \log \pi_\theta(y_i \mid x)\, b_i \mid x\right]
= \mathbb{E}\left[b_i \mid x\right]\, \mathbb{E}\left[\nabla_\theta \log \pi_\theta(y_i \mid x) \mid x\right]
= 0.
\label{eq:rloo_unbiased}
\end{equation}
$$

So RLOO is unbiased.

If the baseline were the mean of all $k$ rewards, it would include $R_i$ itself, and this argument would fail.
The damage turns out to be small.
Writing $\bar{R} = \frac{1}{k}\sum_{j} R_j$ for the mean of all $k$,

$$
\begin{equation}
R_i - \bar{R} = \frac{k-1}{k}\,\big(R_i - b_i\big).
\label{eq:mean_vs_loo}
\end{equation}
$$

Subtracting the full mean gives the RLOO advantage, scaled down by the constant $\frac{k-1}{k}$.
The gradient still points the same way. It is only shorter, which has the same effect as a smaller learning rate.
The same identity, with the batch size in place of $k$, makes the REINFORCE section's remark about using the batch's own mean more precise in the language-model case: when each response contributes one reward, the bias it adds is only this scaling.
It also explains why GRPO's use of the full mean is less of a problem than it looks.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 3</b> $\operatorname{RLOO}(\theta, \alpha, k)$</span></p>
  <p class="algo-io"><b>Input:</b> initial policy parameters $\theta$, a learning rate $\alpha$, a number of responses per prompt $k \ge 2$<br>
  <b>Output:</b> trained policy parameters $\theta$</p>
  <ol>
    <li><span><b>repeat</b></span></li>
    <li class="in"><span>sample prompts $x_1, \dots, x_M$</span></li>
    <li class="in"><span>for each prompt $x_m$, sample $y_{m,1}, \dots, y_{m,k} \sim \pi_\theta(\cdot \mid x_m)$ and score them $R_{m,1}, \dots, R_{m,k}$</span><span class="why">$k$ responses per prompt</span></li>
    <li class="in"><span>$b_{m,i} \leftarrow \frac{1}{k-1}\sum_{j \ne i} R_{m,j}$</span><span class="why">leave one out</span></li>
    <li class="in"><span>$\hat{A}_{m,i} \leftarrow R_{m,i} - b_{m,i}$</span></li>
    <li class="in"><span>$\hat{g} \leftarrow \frac{1}{Mk}\sum_{m}\sum_{i} \nabla_\theta \log \pi_\theta(y_{m,i} \mid x_m)\,\hat{A}_{m,i}$</span><span class="why">whole response as one action</span></li>
    <li class="in"><span>$\theta \leftarrow \theta + \alpha\, \hat{g}$</span><span class="why">gradient ascent</span></li>
    <li><span><b>until</b> the policy stops improving</span></li>
    <li><span><b>return</b> $\theta$</span></li>
  </ol>
</div>

Compared with Algorithm 1, the running average is replaced by a baseline built inside each group.
Compared with Algorithm 2, there is no critic to train.
Here $N = Mk$, the total number of responses.

### Trade-offs

RLOO swaps the critic's costs for different ones.

- **No second network.** There is nothing to store or train besides the policy. Instead, each prompt needs $k$ responses rather than one, so generation costs $k$ times as much per prompt.
- **A noisy baseline when $k$ is small.** $b_i$ is an average of only $k - 1$ rewards. By the variance parabola, a baseline that misses $V^\pi(x)$ costs variance, not correctness, and the miss shrinks as $k$ grows.
- **No per-token credit.** Every token in a response gets the same advantage. A critic predicts a value at every token, so it can, in principle, tell which part of a response helped and which hurt. RLOO cannot.

## Summary

|  | REINFORCE | Actor-critic | RLOO |
| --- | --- | --- | --- |
| $Q^\pi$ part | $G_t$ | $G_t$, or bootstrapped | $R_i$ |
| $V^\pi$ part | a constant $b$ | a learned $V_\phi(s_t)$ | mean of the other $k-1$ rewards |
| Unbiased | yes | maybe | yes |
| Baseline knows the prompt | no | yes | yes |
| Different advantage per token | no | yes | no |
| Extra cost | none | a second network | $k$ responses per prompt |

All three plug into the same estimator, eq. \eqref{eq:pg_advantage}.
They differ only in $\hat{A}_t$.

The next note, PPO, keeps $\hat{A}_t$ and changes what is wrapped around it, so that one batch of samples can be used for several updates.
GRPO then puts an RLOO-style group baseline inside PPO: it compares each response with the mean of its group, divides by the group's standard deviation, and drops the critic.
