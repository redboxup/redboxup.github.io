---
title: "PPO"
blurb: "Proximal policy optimisation."
kind: algorithm
math: true
confidence: shaky
---

Every method we have discussed so far uses a batch of sampled trajectories only once.
We collect trajectories using the current policy, take a gradient step, and discard them.
This is wasteful in language model training, where generating responses is considerably more expensive than the gradient computation that uses them.
Ideally, we would like to take several gradient steps using the same batch.

However, after the first update, the trajectories no longer come from the policy being optimised.
Reusing them introduces bias into the gradient estimate, as we saw when discussing vanilla policy gradients.
Importance sampling offers a way to correct for this mismatch.

There is another problem.
Even with fresh samples, an update that changes the policy too much can be disastrous.
A policy that suddenly assigns almost all its probability to one action may stop exploring alternatives, leaving little information in subsequent batches to correct the update.
What we need is a way to control how far the policy moves from the one that collected the data.

Proximal Policy Optimisation (PPO) addresses both problems.
Importance sampling makes sample reuse possible, while clipping discourages excessively large policy updates.

Introduced in 2017 as a simpler alternative to Trust Region Policy Optimisation (TRPO), PPO achieves a similar effect to TRPO's explicit trust-region constraint by modifying the objective and using ordinary gradient ascent.
Its simplicity and effectiveness made it one of the most widely adopted algorithms in RLHF.

To understand how PPO works, we will build it up through three key components.
We will first look at importance sampling, which allows us to reuse trajectories collected by an older policy.
Next, we will introduce clipping, which discourages the new policy from moving too far away from the old one.
Finally, we will look at Generalised Advantage Estimation (GAE), which provides the advantage estimates used to guide these updates.

Together, these ideas form the PPO algorithm.

## Importance sampling

We want to estimate an expectation under the new policy $\pi_\theta$, but the trajectories we have are sampled from the old policy $\pi_{\theta_\text{old}}$.
Is there a way to use these old samples to estimate what the new policy would produce?

Yes.
We do something called importance sampling, where we reweight the samples to account for the difference between the two distributions.

<details>
<summary>How importance sampling works</summary>

Suppose we want $\mathbb{E}_{x \sim p}[f(x)]$, but we can only sample from a different distribution $q$.
We can rewrite the expectation by multiplying and dividing by $q(x)$:

$$
\begin{equation}
\mathbb{E}_{x \sim p}[f(x)]
= \sum_x p(x)\, f(x)
= \sum_x q(x)\, \frac{p(x)}{q(x)}\, f(x)
= \mathbb{E}_{x \sim q}\left[\frac{p(x)}{q(x)}\, f(x)\right].
\label{eq:importance_sampling}
\end{equation}
$$

The ratio $p(x)/q(x)$ is the _importance weight_.
It corrects for the difference between the two distributions.
Samples that are more likely under $p$ than under $q$ receive more weight, while samples that are less likely receive less weight.

The only requirement is that whenever $p(x)$ is nonzero, $q(x)$ must also be nonzero. 
Otherwise, we could not recover samples that the target distribution might produce but the sampling distribution can never produce.
</details>

### Applied to whole trajectories

We can now apply this trick to our policy optimisation objective.
We want an expectation under the new policy, but our trajectories come from the old one.

$$
\begin{equation}
J(\theta)
= \mathbb{E}_{\tau \sim p_{\theta_\text{old}}}\left[\frac{p_\theta(\tau)}{p_{\theta_\text{old}}(\tau)}\, R(\tau)\right]
\label{eq:is_trajectory}
\end{equation}
$$

Let us now understand what this trajectory-level importance weight means.

Recall from the vanilla policy gradient note that the probability of a trajectory factorises into the initial state distribution, the policy probabilities of the selected actions, and the environment transition probabilities.
When we form the ratio between the new and old trajectory probabilities, the initial state and transition terms cancel.
They are properties of the environment and do not depend on the policy.

We are left with a product of policy probability ratios, one for every action in the trajectory:

$$
\begin{equation}
\frac{p_\theta(\tau)}{p_{\theta_\text{old}}(\tau)}
= \prod_{t=0}^{T-1} \frac{\pi_\theta(a_t \mid s_t)}{\pi_{\theta_\text{old}}(a_t \mid s_t)}
= \prod_{t=0}^{T-1} \rho_t(\theta).
\label{eq:trajectory_ratio}
\end{equation}
$$

Here $\rho_t(\theta)$ is the importance sampling ratio.

This gives us an exact way to reuse old trajectories. Unfortunately, it also introduces a practical problem.
The importance weight is now a product of ratios across the entire trajectory.
Even small differences between the two policies can compound rapidly.

For example, if every ratio is $1.1$ over a trajectory of 100 steps, the resulting weight is
$1.1^{100} \approx 13{,}800$.
If every ratio is $0.9$, it becomes $0.9^{100} \approx 0.00003.$

A few trajectories can end up receiving enormous weights, while most contribute almost nothing. 
This makes the estimator extremely sensitive to a small number of samples and gives it very high variance.

For language models, this is particularly problematic.
A trajectory of 100 steps corresponds to just 100 generated tokens, which is a very short response.

### The per-step approximation

Instead of correcting for the probability of the entire trajectory, PPO uses only the importance ratio at the current step.

Combining this per-step ratio with the advantage estimate introduced in the baselines, we obtain the surrogate objective

$$
\begin{equation}
L(\theta) = 
\mathbb{E}_{\tau \sim p_{\theta_\text{old}}}\left[\sum_{t=0}^{T-1} \rho_t(\theta)\, \hat{A}_t\right] \approx J(\theta) - J(\theta_\text{old}).
\label{eq:surrogate}
\end{equation}
$$

The advantage estimates $\hat{A}_t$ are computed once, using trajectories collected by the old policy, before any updates take place.
They are treated as fixed numbers throughout optimisation.
Only the importance ratios change as we update $\theta$.

But why is it reasonable to discard all the other ratios?

To understand this, notice that the full trajectory correction at step $t$ would involve the product of ratios from the beginning of the trajectory up to that step.
These earlier ratios account for how likely the new policy is to reach the state $s_t$ in the first place.

The probability of the trajectory up to and including step $t$ factorises as before, and the environment terms cancel in the same way:

$$
\begin{equation}
\frac{p_\theta(s_0, a_0, \dots, s_t, a_t)}{p_{\theta_\text{old}}(s_0, a_0, \dots, s_t, a_t)}
= \prod_{k=0}^{t} \rho_k(\theta)
= \underbrace{\prod_{k=0}^{t-1} \rho_k(\theta)}_{\text{reaching } s_t}
\;\underbrace{\rho_t(\theta)}_{\text{choosing } a_t}.
\label{eq:prefix_ratio}
\end{equation}
$$

Treating $\hat{A}_t$ as an estimate of the advantage of $a_t$ in $s_t$, the fully corrected version of eq. \eqref{eq:surrogate} is

$$
\begin{equation}
J(\theta) - J(\theta_\text{old}) =
\mathbb{E}_{\tau \sim p_{\theta_\text{old}}}\left[\sum_{t=0}^{T-1} \left(\prod_{k=0}^{t} \rho_k(\theta)\right) \hat{A}_t\right].
\label{eq:surrogate_full}
\end{equation}
$$

PPO replaces the whole product with its last factor, $\rho_t(\theta)$.

By keeping only $\rho_t(\theta)$, we correct for the probability of the action taken at the sampled state, but ignore the change in how frequently the new policy would visit that state.

This makes the surrogate $L(\theta)$ an approximation rather than an exact rewriting of the improvement $J(\theta) - J(\theta_\text{old})$.
It is reasonable only when the new policy remains close to the old one, so that the distribution of visited states does not change too much.

The TRPO paper formalises this intuition by bounding the error introduced by ignoring the change in state visitation probabilities in terms of how far the new policy moves from the old policy.

<details>
<summary>Why the surrogate works when the policies are close?</summary>

This argument is hand-wavy and uses no discounting, and it treats "small" loosely.

**Step 1: an exact formula for the improvement.**
Write $A_\text{old}(s, a)$ for the advantage under the old policy.
A result due to Kakade and Langford (2002) gives how much better the new policy is than the old one:

$$
\begin{equation}
J(\theta) - J(\theta_\text{old}) =
\mathbb{E}_{\tau \sim p_\theta}\left[\sum_{t=0}^{T-1} A_\text{old}(s_t, a_t)\right].
\label{eq:performance_difference}
\end{equation}
$$

Run the new policy, and at every step ask how much better its action was than what the old policy would usually do from that state.
The total of those gains is the total improvement.

The reason is a telescoping sum.
The advantage is the expected value of $r_t + V_\text{old}(s_{t+1}) - V_\text{old}(s_t)$.
Adding these up along a trajectory, each $V_\text{old}$ term cancels with the next one, leaving the sum of rewards minus $V_\text{old}(s_0)$.
In expectation, that is $J(\theta)$ minus $J(\theta_\text{old})$, because both policies start from the same initial states.

The formula is exact, but it needs trajectories from the new policy, which we do not have.

**Step 2: separate states from actions.**
Let $d_\theta(s)$ be how often the new policy visits state $s$, the expected number of visits per trajectory.
Grouping the sum in eq. \eqref{eq:performance_difference} by state gives

$$
\begin{equation}
J(\theta) - J(\theta_\text{old}) =
\sum_s d_\theta(s) \sum_a \pi_\theta(a \mid s)\, A_\text{old}(s, a).
\label{eq:improvement_by_state}
\end{equation}
$$

The new policy appears in two places: which states it visits, $d_\theta$, and which actions it takes there, $\pi_\theta$.

**Step 3: approximate the states, correct the actions.**
The actions can be corrected exactly with importance sampling, since $\sum_a \pi_\theta(a \mid s)\, A_\text{old}(s, a) = \mathbb{E}_{a \sim \pi_{\theta_\text{old}}}\left[\rho\, A_\text{old}(s, a)\right]$.
The states cannot, so we replace $d_\theta$ with the old policy's $d_{\theta_\text{old}}$:

$$
\begin{equation}
\begin{split}
L(\theta) &=
\sum_s d_{\theta_\text{old}}(s) \sum_a \pi_\theta(a \mid s)\, A_\text{old}(s, a) \\
&= \mathbb{E}_{\tau \sim p_{\theta_\text{old}}}\left[\sum_{t=0}^{T-1} \rho_t(\theta)\, A_\text{old}(s_t, a_t)\right].
\end{split}
\label{eq:surrogate_by_state}
\end{equation}
$$

This is the surrogate from eq. \eqref{eq:surrogate}, with $\hat{A}_t$ standing in for $A_\text{old}$.

**Step 4: the error is a product of two small things.**
Subtracting eq. \eqref{eq:surrogate_by_state} from eq. \eqref{eq:improvement_by_state},

$$
\begin{equation}
\big(J(\theta) - J(\theta_\text{old})\big) - L(\theta) =
\sum_s \underbrace{\big(d_\theta(s) - d_{\theta_\text{old}}(s)\big)}_{\text{small}}
\;\underbrace{\sum_a \pi_\theta(a \mid s)\, A_\text{old}(s, a)}_{\text{small}}.
\label{eq:surrogate_error}
\end{equation}
$$

Suppose the new policy differs from the old one by some small amount $\delta$ in every state.
The first factor is small. The states visited change only because the actions changed, so $d_\theta - d_{\theta_\text{old}}$ is of order $\delta$.
The second factor is small too. Under its own policy, the advantage averages to zero: $\sum_a \pi_{\theta_\text{old}}(a \mid s)\, A_\text{old}(s, a) = 0$, because $V$ is the average of $Q$. So the second factor equals $\sum_a \big(\pi_\theta(a \mid s) - \pi_{\theta_\text{old}}(a \mid s)\big) A_\text{old}(s, a)$, which is also of order $\delta$.

The error is of order $\delta^2$, while the improvement that $L$ predicts is of order $\delta$.
For a small step, the error is negligible next to the predicted improvement.
For a large step, the error catches up, and $L$ can promise an improvement that never happens.

**What TRPO adds.**
The TRPO paper makes "of order $\delta^2$" precise. Using the KL divergence between the two policies, which also grows like the square of a small change, it shows

$$
\begin{equation}
J(\theta) - J(\theta_\text{old}) \ge
L(\theta) - C \max_s D_\text{KL}\big(\pi_{\theta_\text{old}}(\cdot \mid s) \,\|\, \pi_\theta(\cdot \mid s)\big),
\label{eq:trpo_bound}
\end{equation}
$$

where $C$ depends on the horizon and on how large the advantages can be.
If $L$ goes up by more than the penalty, the true objective is guaranteed to go up as well.
TRPO maximises $L$ under a hard limit on the KL divergence.
PPO gets a similar effect more cheaply, by clipping.

</details>


<details>
<summary>Where does surrogate's gradient match the policy gradient?</summary>

We have introduced an approximate objective, but there is an important property that makes it useful.
At the point where $\theta = \theta_\text{old}$, its gradient is exactly the policy gradient we have been using so far.

To see this, first consider the gradient of the importance ratio:

$$
\begin{equation}
\nabla_\theta \rho_t(\theta)
= \frac{\nabla_\theta \pi_\theta(a_t \mid s_t)}{\pi_{\theta_\text{old}}(a_t \mid s_t)}
= \rho_t(\theta)\, \nabla_\theta \log \pi_\theta(a_t \mid s_t).
\label{eq:ratio_gradient}
\end{equation}
$$

The second equality follows from the log-derivative trick.

Now consider what happens at $\theta = \theta_\text{old}$.
Every importance ratio becomes 1, and the samples are drawn from the very policy we are updating.
Substituting into the gradient of the surrogate objective gives

$$
\begin{equation}
\nabla_\theta L(\theta)\Big|_{\theta = \theta_\text{old}}
= \mathbb{E}_{\tau \sim p_{\theta_\text{old}}}\left[\sum_{t=0}^{T-1} \nabla_\theta \log \pi_\theta(a_t \mid s_t)\, \hat{A}_t\right]
= \nabla_\theta J(\theta)\Big|_{\theta = \theta_\text{old}}.
\label{eq:surrogate_gradient}
\end{equation}
$$

This is exactly the policy gradient.

In other words, when we start with a fresh batch, PPO and the policy gradient methods we have discussed so far agree on the direction of the first update.
The difference emerges after that update.
The importance ratios allow us to continue optimising the surrogate objective using the same batch, even though the policy has changed.

</details>

### Why this is not enough

Nothing in $L(\theta)$ stops $\theta$ from moving far from $\theta_\text{old}$.
Maximising it freely pushes $\rho_t$ as high as possible wherever $\hat{A}_t > 0$, and towards zero wherever $\hat{A}_t < 0$.
$L$ keeps rising as the policy moves away, while it becomes a worse approximation of the true improvement.

So importance sampling solves the reuse problem, but makes the stability problem sharper.
We need a way to stop the policy moving too far from $\pi_{\theta_\text{old}}$.
That is what clipping does.

## Clipping

The surrogate objective $L(\theta)$ has an important weakness.
It keeps rewarding the policy for increasing the probability of actions with positive advantages and decreasing the probability of actions with negative advantages, with no limit.

We want to stop rewarding these changes once the importance ratio moves sufficiently far from 1.
PPO does this using clipping.

### Naive attempt at clipping

A naive approach would be to simply clip every importance ratio to a fixed range $[1-\epsilon, 1+\epsilon]$, where $\epsilon$ is a small number such as $0.2$:

$$
\begin{equation}
\operatorname{clip}(\rho_t, 1 - \epsilon, 1 + \epsilon) =
\begin{cases}
1 - \epsilon & \text{if } \rho_t \lt 1 - \epsilon, \\
\rho_t & \text{if } 1 - \epsilon \le \rho_t \le 1 + \epsilon, \\
1 + \epsilon & \text{if } \rho_t \gt 1 + \epsilon.
\end{cases}
\label{eq:clip}
\end{equation}
$$

Replacing $\rho_t$ with its clipped value in the surrogate objective would make the objective flat outside this range. 
Since a flat objective has zero gradient, there would be no incentive to push the ratio any further.

However, this introduces a problem.
Since actions share network parameters, updates from other samples can move ratios in the wrong direction, so clipping all out-of-range ratios would also remove the gradient needed to correct them.

We therefore need clipping to be one-sided, it should remove the incentive to move further in the desired direction, without preventing the policy from correcting a movement in the wrong direction.

### The PPO objective

PPO achieves this by taking the minimum of the unclipped and clipped objectives at every step:

$$
\begin{equation}
L_t^\text{CLIP}(\theta) =
\min\Big(\rho_t(\theta)\, \hat{A}_t,\ \operatorname{clip}\big(\rho_t(\theta), 1 - \epsilon, 1 + \epsilon\big)\, \hat{A}_t\Big).
\label{eq:ppo_clip_term}
\end{equation}
$$

The complete objective averages these terms over the batch:

$$
\begin{equation}
L^\text{CLIP}(\theta) =
\mathbb{E}_{\tau \sim p_{\theta_\text{old}}}\left[\sum_{t=0}^{T-1} L_t^\text{CLIP}(\theta)\right].
\label{eq:ppo_clip}
\end{equation}
$$

The minimum selects whichever term gives the lower objective value.
Since we are maximising the objective, this makes clipping pessimistic, it only removes the incentive to move further in a direction that improves the unclipped objective.

Let's visualise what this does for positive and negative advantages.

<figure style="width: 85%; margin: 2rem auto">
<div style="display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem 1.2rem; font-size: 0.95rem; margin: 0 0 0.6rem"><span style="display: inline-flex; align-items: center; gap: 0.45rem"><span style="display: inline-block; width: 1.6rem; border-top: 2px solid #007f9a"></span><span>$\hat{A}_t \gt 0$</span></span><span style="display: inline-flex; align-items: center; gap: 0.45rem"><span style="display: inline-block; width: 1.6rem; border-top: 2px solid #c4561a"></span><span>$\hat{A}_t \lt 0$</span></span><span style="display: inline-flex; align-items: center; gap: 0.45rem"><span style="display: inline-block; width: 1.6rem; border-top: 2.6px dotted #26262a"></span><span>$L$, without clipping</span></span><span style="display: inline-flex; align-items: center; gap: 0.45rem"><span style="display: inline-block; width: 1.6rem; border-top: 2px solid #26262a"></span><span>$L^\text{CLIP}$, with clipping</span></span></div>
<svg viewBox="0 0 548 250" role="img" aria-label="The per-step objective against the ratio, with and without clipping, for a positive and a negative advantage" style="display: block; width: 100%; height: auto; margin: 0; overflow: visible">
<rect x="201.3" y="12" width="167.3" height="198" fill="rgba(38,38,42,0.06)"></rect>
<line x1="285.0" y1="12" x2="285.0" y2="210" stroke="#8a8a90" stroke-width="1" stroke-dasharray="3 3"></line>
<line x1="34" y1="111.0" x2="536" y2="111.0" stroke="rgba(38,38,42,0.28)" stroke-width="1"></line>
<line x1="34" y1="12" x2="34" y2="210" stroke="rgba(38,38,42,0.28)" stroke-width="1"></line>
<text x="28" y="176.9" font-size="12" text-anchor="end" fill="#5f5f66">−1</text>
<text x="28" y="115.0" font-size="12" text-anchor="end" fill="#5f5f66">0</text>
<text x="28" y="53.1" font-size="12" text-anchor="end" fill="#5f5f66">1</text>
<text x="201.3" y="226" font-size="12" text-anchor="middle" fill="#5f5f66">1−ε</text>
<text x="285.0" y="226" font-size="12" text-anchor="middle" fill="#5f5f66">1</text>
<text x="368.7" y="226" font-size="12" text-anchor="middle" fill="#5f5f66">1+ε</text>
<text x="285.0" y="244" font-size="12" text-anchor="middle" fill="#5f5f66">ratio ρ<tspan baseline-shift="sub" font-size="9">t</tspan></text>
<path d="M 34.0 86.3 L 536.0 12.0" fill="none" stroke="#007f9a" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="0.5 5"></path>
<path d="M 34.0 135.8 L 536.0 210.0" fill="none" stroke="#c4561a" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="0.5 5"></path>
<path d="M 34.0 86.3 L 368.7 36.8 L 536.0 36.8" fill="none" stroke="#007f9a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
<path d="M 34.0 160.5 L 201.3 160.5 L 536.0 210.0" fill="none" stroke="#c4561a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
</svg>
<figcaption>The per-step objective for $\hat{A}_t = \pm 1$ and $\epsilon = 0.2$. Where the solid line leaves the dotted one, clipping has taken effect. The shaded band is the clip range, and the dashed line marks $\rho_t = 1$, the old policy.</figcaption>
</figure>

For a positive advantage, increasing the ratio improves the objective, so clipping takes effect once the ratio exceeds $1+\epsilon$.
Below $1-\epsilon$, however, the unclipped term is smaller and is still used. This allows the policy to recover if the ratio has moved too far in the wrong direction.

The behaviour is reversed for a negative advantage.
Decreasing the ratio improves the objective, so clipping takes effect below $1-\epsilon$.
If the ratio moves above $1+\epsilon$, the unclipped term is selected, allowing the policy to correct the mistake.

The second graph makes this clearer by looking at the gradient rather than the objective itself.

<figure style="width: 85%; margin: 2rem auto">
<div style="display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem 1.2rem; font-size: 0.95rem; margin: 0 0 0.6rem"><span style="display: inline-flex; align-items: center; gap: 0.45rem"><span style="display: inline-block; width: 1.6rem; border-top: 2px solid #007f9a"></span><span>$\hat{A}_t \gt 0$</span></span><span style="display: inline-flex; align-items: center; gap: 0.45rem"><span style="display: inline-block; width: 1.6rem; border-top: 2px solid #c4561a"></span><span>$\hat{A}_t \lt 0$</span></span><span style="display: inline-flex; align-items: center; gap: 0.45rem"><span style="display: inline-block; width: 1.6rem; border-top: 2.6px dotted #26262a"></span><span>$L$, without clipping</span></span><span style="display: inline-flex; align-items: center; gap: 0.45rem"><span style="display: inline-block; width: 1.6rem; border-top: 2px solid #26262a"></span><span>$L^\text{CLIP}$, with clipping</span></span></div>
<svg viewBox="0 0 548 250" role="img" aria-label="The slope of the per-step objective against the ratio, with and without clipping, for a positive and a negative advantage" style="display: block; width: 100%; height: auto; margin: 0; overflow: visible">
<rect x="201.3" y="12" width="167.3" height="198" fill="rgba(38,38,42,0.06)"></rect>
<line x1="285.0" y1="12" x2="285.0" y2="210" stroke="#8a8a90" stroke-width="1" stroke-dasharray="3 3"></line>
<line x1="34" y1="111.0" x2="536" y2="111.0" stroke="rgba(38,38,42,0.28)" stroke-width="1"></line>
<line x1="34" y1="12" x2="34" y2="210" stroke="rgba(38,38,42,0.28)" stroke-width="1"></line>
<text x="28" y="181.0" font-size="12" text-anchor="end" fill="#5f5f66">−1</text>
<text x="28" y="115.0" font-size="12" text-anchor="end" fill="#5f5f66">0</text>
<text x="28" y="49.0" font-size="12" text-anchor="end" fill="#5f5f66">1</text>
<text x="201.3" y="226" font-size="12" text-anchor="middle" fill="#5f5f66">1−ε</text>
<text x="285.0" y="226" font-size="12" text-anchor="middle" fill="#5f5f66">1</text>
<text x="368.7" y="226" font-size="12" text-anchor="middle" fill="#5f5f66">1+ε</text>
<text x="285.0" y="244" font-size="12" text-anchor="middle" fill="#5f5f66">ratio ρ<tspan baseline-shift="sub" font-size="9">t</tspan></text>
<path d="M 34.0 45.0 L 536.0 45.0" fill="none" stroke="#007f9a" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="0.5 5"></path>
<path d="M 34.0 177.0 L 536.0 177.0" fill="none" stroke="#c4561a" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="0.5 5"></path>
<path d="M 34.0 45.0 L 368.7 45.0 M 368.7 111.0 L 536.0 111.0" fill="none" stroke="#007f9a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
<path d="M 34.0 111.0 L 201.3 111.0 M 201.3 177.0 L 536.0 177.0" fill="none" stroke="#c4561a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
</svg>
<figcaption>The slope of each objective with respect to $\rho_t$. The gradient with respect to $\theta$ is this slope times $\nabla_\theta \rho_t$, so where the solid line is at zero, the sample adds nothing to the update.</figcaption>
</figure>

The gradient is zero wherever the clipped term is selected.
In those regions, the sample no longer contributes to the update.
Everywhere else, the ordinary surrogate gradient is retained:

$$
\begin{equation}
\nabla_\theta \Big[L_t^\text{CLIP}(\theta)\Big] =
\begin{cases}
\rho_t(\theta)\, \nabla_\theta \log \pi_\theta(a_t \mid s_t)\, \hat{A}_t & \text{if not clipped}, \\
0 & \text{if clipped}.
\end{cases}
\label{eq:clip_gradient}
\end{equation}
$$

Here, clipped means that the minimum selects the clipped term while the ratio is outside the range.
The sample is effectively switched off once its ratio has moved sufficiently far in the direction its advantage favours.

We can summarise the behaviour in four cases:

|  | $\rho_t \lt 1 - \epsilon$ | $\rho_t \gt 1 + \epsilon$ |
| --- | --- | --- |
| $\hat{A}_t \gt 0$, want the action more likely | keeps pulling up | **clipped** |
| $\hat{A}_t \lt 0$, want the action less likely | **clipped** | keeps pulling down |

Inside the clipping range, both terms are identical, so the PPO objective behaves exactly like the original surrogate $L(\theta)$.

On the first update with a fresh batch, every ratio is exactly 1, so no samples are clipped. 
The first update therefore follows the same policy gradient as before.
Clipping only starts to affect optimisation on subsequent updates, as the policy moves away from $\pi_{\theta_\text{old}}$.

Since $L^\text{CLIP}(\theta)\le L(\theta)$, PPO maximises a conservative surrogate objective that discourages excessively large policy updates, much like TRPO's trust region, but without a hard constraint or guarantee of improvement.
Clipping is only a soft limit, so ratios can still move outside the range through shared parameter updates.

## Value functions and PPO

So far, we have treated the advantages $\hat{A}_t$ as given.
PPO estimates them with a learned critic $V_\phi$, as actor-critic methods do; in language model training, it is called the value model.
As in actor-critic methods, we can bootstrap from the critic, accepting some bias in return for lower variance.

### TD errors as building blocks

Recall the TD error, the one-step advantage estimate and $n$-step advantage are:

$$
\begin{equation}
\hat{A}_t^{[1]} = 
\delta_t = r_t + \gamma V_\phi(s_{t+1}) - V_\phi(s_t).
\label{eq:td_error}
\end{equation}
$$

$$
\begin{equation}
\begin{split}
\hat{A}_t^{[n]} ={}& r_t + \gamma r_{t+1} + \dots + \gamma^{n-1} r_{t+n-1} \\
&+ \gamma^n V_\phi(s_{t+n}) - V_\phi(s_t).
\end{split}
\label{eq:nstep_advantage}
\end{equation}
$$

Each reward in this sum can be paired with the critic's values on either side of it.
Add and subtract $\gamma^k V_\phi(s_{t+k})$ for every intermediate step, $k = 1, \dots, n-1$.
This changes nothing, since each value is added once and subtracted once, but it lets us group the terms one step at a time:

$$
\begin{equation}
\begin{split}
\hat{A}_t^{[n]} ={}& \big(r_t + \gamma V_\phi(s_{t+1}) - V_\phi(s_t)\big) \\
&+ \gamma \big(r_{t+1} + \gamma V_\phi(s_{t+2}) - V_\phi(s_{t+1})\big) \\
&+ \dots \\
&+ \gamma^{n-1} \big(r_{t+n-1} + \gamma V_\phi(s_{t+n}) - V_\phi(s_{t+n-1})\big).
\end{split}
\label{eq:nstep_grouped}
\end{equation}
$$

Each bracket is a TD error, so the $n$-step estimate is a discounted sum of TD errors:

$$
\begin{equation}
\hat{A}_t^{[n]} = \delta_t + \gamma \delta_{t+1} + \dots + \gamma^{n-1} \delta_{t+n-1}
= \sum_{k=0}^{n-1} \gamma^k \delta_{t+k}.
\label{eq:nstep_td}
\end{equation}
$$

<!-- Read in the other direction, this is the telescoping sum from the TRPO box: adding up the TD errors, every intermediate value cancels, leaving only the first and the last. -->

So the $n$-step estimate adds up the surprises of the next $n$ steps and ignores everything after.

### Generalised Advantage Estimation

Instead of choosing one $n$, GAE averages all of them.
This works better than any single $n$: estimates with different $n$ make different random errors that partly cancel, and one smooth parameter treats every step the same way, however long the episode.
The average is weighted by a parameter $\lambda$ between 0 and 1:

$$
\begin{equation}
\hat{A}_t^\text{GAE} =
(1 - \lambda)\left(\hat{A}_t^{[1]} + \lambda\, \hat{A}_t^{[2]} + \lambda^2\, \hat{A}_t^{[3]} + \dots\right).
\label{eq:gae_average}
\end{equation}
$$

The weights $(1 - \lambda)\lambda^{n-1}$ add up to 1, and the short estimates get the most weight.
Substituting eq. \eqref{eq:nstep_td}, the average collapses to a simple form:

$$
\begin{equation}
\hat{A}_t^\text{GAE} =
\sum_{l=0}^{\infty} (\gamma\lambda)^l\, \delta_{t+l}
= \delta_t + \gamma\lambda\, \delta_{t+1} + (\gamma\lambda)^2\, \delta_{t+2} + \dots
\label{eq:gae}
\end{equation}
$$

GAE adds up all future surprises, but discounts them by $\gamma\lambda$ instead of $\gamma$.

<details>
<summary>How the average in eq. \eqref{eq:gae_average} collapses to eq. \eqref{eq:gae}</summary>

Write every $\hat{A}_t^{[n]}$ as a sum of TD errors and collect the terms for each $\delta_{t+k}$:

$$
\begin{equation}
\begin{split}
\hat{A}_t^\text{GAE}
&= (1 - \lambda) \sum_{n=1}^{\infty} \lambda^{n-1} \sum_{k=0}^{n-1} \gamma^k \delta_{t+k} \\
&= \sum_{k=0}^{\infty} \gamma^k \delta_{t+k}\, (1 - \lambda) \sum_{n=k+1}^{\infty} \lambda^{n-1}.
\end{split}
\end{equation}
$$

The TD error $\delta_{t+k}$ appears in every estimate that looks at least $k + 1$ steps ahead, which is why the inner sum starts at $n = k + 1$.
That inner sum is a geometric series:

$$
\begin{equation}
(1 - \lambda) \sum_{n=k+1}^{\infty} \lambda^{n-1}
= (1 - \lambda)\, \frac{\lambda^k}{1 - \lambda}
= \lambda^k.
\end{equation}
$$

So $\delta_{t+k}$ has weight $\gamma^k \lambda^k = (\gamma\lambda)^k$.

The sums are infinite, but episodes are not.
After the episode ends there are no rewards and the value is zero, so every later TD error is zero and the sum stops at the last step.

</details>

### The two ends of the dial

With $\lambda = 0$, only the first term survives:

$$
\begin{equation}
\hat{A}_t^\text{GAE} = \delta_t.
\end{equation}
$$

This is step 2 from the baselines note, pure TD.
It has low variance, but it is biased whenever the critic is wrong.

With $\lambda = 1$, the TD errors telescope all the way to the end of the episode:

$$
\begin{equation}
\hat{A}_t^\text{GAE} = \sum_{l=0}^{\infty} \gamma^l\, \delta_{t+l} = G_t - V_\phi(s_t).
\end{equation}
$$

This is step 1, pure Monte Carlo.
It is unbiased however wrong the critic is, but noisy.

In between, $\lambda$ does what $n$ did, but it turns smoothly instead of in jumps.
Common values are $\gamma = 0.99$ and $\lambda = 0.95$.
Then $\gamma\lambda \approx 0.94$, and the weight on a surprise halves roughly every 11 steps.
The estimate mostly looks a few tens of steps ahead, and leaves the rest to the critic.


### Training the critic

The critic needs a target, and GAE provides one.
Adding the value back to the advantage gives an estimate of the return:

$$
\begin{equation}
\hat{V}_t = \hat{A}_t + V_\phi(s_t).
\label{eq:value_target}
\end{equation}
$$

With $\lambda = 1$, this is the return $G_t$, the target the actor-critic algorithm used.
With smaller $\lambda$, it leans more on the critic's own estimates of later states.

The critic is trained by regression towards these targets:

$$
\begin{equation}
L_V(\phi) = \mathbb{E}_{\tau \sim p_{\theta_\text{old}}}\left[\sum_{t=0}^{T-1} \big(V_\phi(s_t) - \hat{V}_t\big)^2\right].
\label{eq:value_loss}
\end{equation}
$$

Like the advantages, the targets are computed once and held fixed, while the critic is updated on the same batch for the same epochs as the policy.

Implementations usually also standardise the advantages within each batch, subtracting their mean and dividing by their standard deviation.
This is not part of GAE.
It keeps the size of the gradient steady from one batch to the next.

<details>
<summary>Why standardising the advantages keeps the gradient steady</summary>

The standardised advantages are

$$
\begin{equation}
\tilde{A}_t = \frac{\hat{A}_t - \mu_B}{\sigma_B},
\end{equation}
$$

where $\mu_B$ and $\sigma_B$ are the mean and standard deviation of $\hat{A}_t$ over the batch.

Every term in the gradient of $L^\text{CLIP}$ is $\rho_t\, \nabla_\theta \log \pi_\theta(a_t \mid s_t)\, \hat{A}_t$ or zero, and whether it is zero depends only on the sign of $\hat{A}_t$.
So multiplying every advantage by $c$ multiplies the whole gradient by $c$.

That scale changes for reasons that have nothing to do with the update.
Different reward models give scores in different units, and the advantages shrink during training as the critic improves.
A learning rate tuned for one scale is too large or too small for another.

Standardised advantages do not depend on that scale.
If every $\hat{A}_t$ becomes $c\hat{A}_t + b$, with $c \gt 0$, the mean becomes $c\mu_B + b$ and the standard deviation $c\sigma_B$, so

$$
\begin{equation}
\frac{(c\hat{A}_t + b) - (c\mu_B + b)}{c\,\sigma_B} = \frac{\hat{A}_t - \mu_B}{\sigma_B}.
\end{equation}
$$

Every batch has advantages with mean 0 and standard deviation 1, so the size of the gradient depends on the policy rather than the units of the reward.
Subtracting the mean also acts as one more constant baseline.

There are two caveats.
$\mu_B$ and $\sigma_B$ are computed from the same batch, so each advantage depends slightly on itself, which adds a small bias, like the batch-mean baseline in the baselines note.
And optimisers such as Adam already rescale the gradient, so the overall scale matters less than this suggests.
What still matters is the balance with other terms in the objective, such as the entropy bonus introduced below. Their weights only make sense if the advantages have a predictable size.

</details>

## Putting it all together

We now have all three pieces.
Importance sampling lets us reuse a batch, clipping keeps each update close to the policy that collected it, and the critic with GAE supplies the advantages.

### The full objective

PPO trains the policy and the critic on the same batch.
When the two share one network, as in the original paper, their losses are combined into a single objective:

$$
\begin{equation}
L^\text{PPO}(\theta, \phi) =
L^\text{CLIP}(\theta) - c_V\, L_V(\phi) + c_H\, \mathcal{H}(\theta).
\label{eq:ppo_full}
\end{equation}
$$

The value loss has a minus sign because we maximise the objective but minimise the critic's error.

$\mathcal{H}(\theta)$ is the entropy of the policy, $\mathcal{H}\big(\pi_\theta(\cdot \mid s_t)\big)$, summed over the visited states and averaged over the batch.
It rewards the policy for keeping some randomness, so that it does not collapse onto one action before it has tried the alternatives.

The weights $c_V$ and $c_H$ balance the three terms.
For its Atari experiments, the PPO paper used $c_V = 1$ and $c_H = 0.01$.

When the policy and the critic are separate networks, as is common for language models, the objective simply splits in two.
The policy maximises $L^\text{CLIP}$, with the entropy bonus if it is used, and the critic minimises $L_V$.
The algorithm below is written this way.

### The algorithm

Algorithm 4 builds on the actor-critic algorithm.
The highlighted lines are what PPO adds.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 4</b> $\operatorname{PPO}(\theta, \phi, \alpha, \alpha_V, \epsilon, \lambda, K)$</span><span class="rep">builds on Algorithm 2</span></p>
  <p class="algo-io"><b>Input:</b> initial policy parameters $\theta$, initial critic parameters $\phi$, learning rates $\alpha$ and $\alpha_V$, clip range $\epsilon$, GAE parameter $\lambda$, number of epochs $K$<br>
  <b>Output:</b> trained parameters $\theta$ and $\phi$</p>
  <ol>
    <li><span><b>repeat</b></span></li>
    <li class="in new"><span>$\theta_\text{old} \leftarrow \theta$</span><span class="why">freeze a copy</span></li>
    <li class="in new"><span>sample trajectories $\tau_1, \dots, \tau_N$ by running $\pi_{\theta_\text{old}}$, storing $\log \pi_{\theta_\text{old}}(a_t \mid s_t)$</span></li>
    <li class="in new"><span>$\delta_t \leftarrow r_t + \gamma V_\phi(s_{t+1}) - V_\phi(s_t)$ for every step</span><span class="why">TD errors</span></li>
    <li class="in new"><span>$\hat{A}_t \leftarrow \delta_t + \gamma\lambda\, \hat{A}_{t+1}$, backwards from $\hat{A}_T = 0$</span><span class="why">GAE</span></li>
    <li class="in new"><span>$\hat{V}_t \leftarrow \hat{A}_t + V_\phi(s_t)$</span><span class="why">critic targets</span></li>
    <li class="in new"><span><b>for</b> $K$ epochs, <b>for each</b> minibatch $B$ of steps <b>do</b></span><span class="why">reuse the batch</span></li>
    <li class="in2 new"><span>$\rho_t \leftarrow \exp\big(\log \pi_\theta(a_t \mid s_t) - \log \pi_{\theta_\text{old}}(a_t \mid s_t)\big)$ for $t \in B$</span></li>
    <li class="in2 new"><span>$\theta \leftarrow \theta + \alpha\, \nabla_\theta \frac{1}{|B|} \sum_{t \in B} L_t^\text{CLIP}(\theta)$</span><span class="why">actor: gradient ascent</span></li>
    <li class="in2"><span>$\phi \leftarrow \phi - \alpha_V\, \nabla_\phi \frac{1}{|B|} \sum_{t \in B} \big(V_\phi(s_t) - \hat{V}_t\big)^2$</span><span class="why">critic: gradient descent</span></li>
    <li><span><b>until</b> the policy stops improving</span></li>
    <li><span><b>return</b> $\theta, \phi$</span></li>
  </ol>
</div>

Lines 2 to 6 happen once per batch.
They collect data with the current policy and compute everything that must stay fixed while we optimise: the old log-probabilities, the advantages and the value targets.

Lines 7 to 10 then reuse that batch for $K$ epochs.
Each epoch shuffles the steps and splits them into minibatches, so one batch produces many small gradient steps instead of one.
This inner loop is where importance sampling and clipping do their work.
On the first minibatch, $\theta = \theta_\text{old}$, every ratio is 1 and nothing is clipped, so the first step is an ordinary actor-critic step with GAE advantages.

The ratio in line 8 is computed from log-probabilities, which is how they are stored and avoids dividing very small probabilities.

Common settings are $\epsilon = 0.2$, $\gamma = 0.99$, $\lambda = 0.95$, and between 3 and 10 epochs per batch.

## PPO for language models

Everything so far is general reinforcement learning.
This section maps the pieces onto training a language model, and adds what is specific to that setting.

### States, actions and rewards

A prompt $x$ is the start of an episode, and the response $y = (y_0, \dots, y_{T-1})$ is the trajectory.
The state at step $t$ is the prompt with the tokens generated so far, $s_t = (x, y_{\lt t})$.
The action is the next token, $a_t = y_t$.
The model's next-token distribution, $\pi_\theta(y_t \mid s_t)$, is the policy.

The transitions are simple: taking an action appends the token to the state.
The episode ends when the model produces an end-of-sequence token, or reaches a length limit.

RLOO, in the baselines note, treated the whole response as one action.
PPO works one token at a time.
Every token has its own ratio, its own advantage and its own clipping.

The reward usually comes from a reward model $r_\psi(x, y)$, trained to score complete responses the way people would, or from a program that checks the answer.
Either way, it is one number for the whole response, and it arrives at the last token.
Every earlier token has a reward of zero.

### Staying close to the reference model

The reward model is only an approximation of what we want.
If we optimise against it freely, the policy finds responses that score well but are not good, a failure known as reward hacking.
It can also drift far from fluent text.

So PPO for language models adds a penalty for moving away from a frozen copy of the starting model, the reference policy $\pi_\text{ref}$.
The penalty goes into the reward at every token.
Write $\text{kl}_t$ for the log-ratio between the policy and the reference at the sampled token:

$$
\begin{equation}
\text{kl}_t = \log \frac{\pi_{\theta_\text{old}}(y_t \mid s_t)}{\pi_\text{ref}(y_t \mid s_t)}.
\label{eq:lm_kl_token}
\end{equation}
$$

The reward at step $t$ is then

$$
\begin{equation}
r_t = -\beta\, \text{kl}_t +
\begin{cases}
r_\psi(x, y) & \text{if } t = T - 1, \\
0 & \text{otherwise}.
\end{cases}
\label{eq:lm_reward}
\end{equation}
$$

The rewards are computed once, when the batch is collected, so they use $\pi_{\theta_\text{old}}$.
$\beta$ sets how strongly the policy is held back.

Summed over a response, the penalty is an estimate of the KL divergence between the two models:

$$
\begin{equation}
\begin{split}
&\mathbb{E}_{y \sim \pi_{\theta_\text{old}}(\cdot \mid x)}\left[\sum_{t=0}^{T-1} \text{kl}_t\right] \\
&\qquad = D_\text{KL}\big(\pi_{\theta_\text{old}}(\cdot \mid x) \,\|\, \pi_\text{ref}(\cdot \mid x)\big).
\end{split}
\label{eq:lm_kl}
\end{equation}
$$

This works because the probability of a response is the product of its token probabilities, so the log-ratio of two responses is the sum of the token log-ratios.

The KL penalty and clipping both keep the policy close to something, but to different things.
Clipping keeps each update close to $\pi_{\theta_\text{old}}$, the policy that collected the current batch.
The KL penalty keeps the whole of training close to $\pi_\text{ref}$, where it started.

### Four models

PPO for language models needs four models of similar size:

| Model | What it does | Trained? |
| --- | --- | --- |
| Policy $\pi_\theta$ | generates responses | yes |
| Reference $\pi_\text{ref}$ | anchors the KL penalty | no |
| Value model $V_\phi$ | predicts the final reward from a partial response | yes |
| Reward model $r_\psi$ | scores complete responses | no |

The value model is usually a language model with a single number as its output at every position, often initialised from the reward model.

The two trained models also need gradients and optimiser state, which take several times the memory of the weights.
On top of this, generating the responses is slow, which was the reason for reusing each batch in the first place.
This cost is the main reason later algorithms try to remove one of the models.

### Advantages for a response

The discount is almost always $\gamma = 1$, since a response is short and has a clear end.
$\lambda$ is often 0.95 or 1.

The case $\lambda = 1$ shows what the advantages look like.
GAE becomes the sum of the remaining rewards minus the value, and with the rewards from eq. \eqref{eq:lm_reward},

$$
\begin{equation}
\hat{A}_t = r_\psi(x, y) - \beta \sum_{k=t}^{T-1} \text{kl}_k - V_\phi(s_t).
\label{eq:lm_advantage}
\end{equation}
$$

Every token in the response shares the same final reward.
They differ through the KL penalty still to come and through $V_\phi(s_t)$, the value model's prediction at that point in the response.
This is the per-token credit assignment the value model was meant to provide.

It is only as good as the value model, though.
Predicting how the reward model will score a response from its first few tokens is hard, and the value model is learning while the policy changes under it.
With $\lambda \lt 1$, its errors also enter the advantages as bias.

So GAE does less here than in the long tasks with rewards at every step that PPO was designed for.
With $\lambda = 1$ it bootstraps nothing: apart from the KL penalty, it is the final reward minus a learned baseline, which is why GRPO can replace the value model with a group mean.

### One ratio per token

The ratio and clipping work on tokens:

$$
\begin{equation}
\rho_t(\theta) = \frac{\pi_\theta(y_t \mid x, y_{\lt t})}{\pi_{\theta_\text{old}}(y_t \mid x, y_{\lt t})}.
\label{eq:lm_ratio}
\end{equation}
$$

Some tokens in a response can be clipped while others still contribute to the update.
The ratio of the whole response would be the product of the token ratios, which is the trajectory ratio from the importance sampling section, with its variance problem.
For a response of a few hundred tokens, that would be unusable.

The per-token losses are then averaged.
Whether they are averaged per response or over all the tokens in the batch changes how much a long response counts compared with a short one.

These are choices, not requirements.
Later algorithms change exactly these parts of PPO.
[GRPO](/notes/rl/grpo/) removes the value model and uses the average reward of several responses to the same prompt as the baseline, much like RLOO.
[GSPO](/notes/rl/gspo/) uses one ratio per response instead of one per token.
[CISPO](/notes/rl/cispo/) clips the importance weight itself, instead of switching off the gradient of the token.
