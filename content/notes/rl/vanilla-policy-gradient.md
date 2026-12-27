---
title: "Vanilla Policy Gradient"
blurb: "Policy gradient without any bells and whistles."
kind: derivation
math: true
confidence: shaky
---

## Problem Setup

The goal of policy gradient methods is to learn a policy $\pi$ that maximises the expected cumulative reward.

We represent the policy as a neural network $\pi_\theta$, parameterised by weights $\theta$. Given the current state $s_t$, the policy outputs a probability distribution over possible actions, with $\pi_\theta(a_t \mid s_t)$ denoting the probability of selecting action $a_t$.

Our objective is to find policy parameters $\theta$ that maximise the expected trajectory return:

$$
\begin{equation}
J(\theta) = \mathbb{E}_{\tau \sim p_\theta}[R(\tau)],
\label{eq:objective}
\end{equation}
$$

where $\tau$ is a trajectory sampled under policy $\pi_\theta$ and $R(\tau)$ is its cumulative discounted reward.

## Derivation

The core idea behind policy gradient methods is to optimise the policy parameters using gradient ascent, $\theta \leftarrow \theta + \alpha \nabla_\theta J(\theta)$, where $\alpha$ is the learning rate.
Our first step is therefore to derive an expression for $\nabla_\theta J(\theta)$.

Recall our objective from eq \eqref{eq:objective}.
Writing it as an integral over all possible trajectories, we get

$$
\begin{equation}
J(\theta) = \int_\tau p_\theta(\tau) R(\tau) \, d\tau.
\label{eq:objective_as_integral}
\end{equation}
$$

Here, $p_\theta(\tau)$ denotes the probability density of a trajectory under policy $\pi_\theta$. For a trajectory $\tau = (s_0, a_0, s_1, a_1, \ldots, s_T)$, we can factorise this probability as

$$
\begin{equation}
p_\theta(\tau) =
d_0(s_0)
\prod_{t=0}^{T-1}
\pi_\theta(a_t \mid s_t)
p(s_{t+1} \mid s_t, a_t),
\label{eq:traj_prob}
\end{equation}
$$

where $d_0(s_0)$ is the initial state distribution and $p(s_{t+1} \mid s_t, a_t)$ is the environment's transition probability.

Now, taking the gradient of the eq. \eqref{eq:objective_as_integral} with respect to policy parameters $\theta$.

$$
\begin{equation}
\nabla J(\theta) = \int_\tau \nabla p_\theta(\tau) R(\tau) \, d\tau.
\label{eq:objective_gradient}
\end{equation}
$$

<details>
<summary>Why Is Direct Gradient Computation Intractable?</summary>

Computing the gradient in Eq. \eqref{eq:objective_gradient} directly is intractable.
However, even computing the objective in Eq. \eqref{eq:objective_as_integral} exactly is generally intractable. 
The integral runs over every possible trajectory.
In a discrete problem, the number of possible trajectories grows exponentially with the horizon $T$.
In a continuous problem, the integral is over a space whose dimension grows with $T$.
Computing it exactly is therefore impractical.

Fortunately, we can estimate the objective using Monte Carlo sampling.
The objective itself is an expectation over trajectories, so we can run the policy $N$ times, record the resulting trajectories $\tau_1, \ldots, \tau_N$, and average their returns:

$$
\begin{equation}
J(\theta) \approx \frac{1}{N} \sum_{i=1}^{N} R(\tau_i), \qquad \tau_i \sim p_\theta.
\label{eq:objective_mc}
\end{equation}
$$

This works because each trajectory in the integral is weighted by $p_\theta(\tau)$, which is precisely the distribution from which we sample when we run the policy.

The gradient, however, does not have the same form.
Each trajectory is now weighted by $\nabla_\theta p_\theta(\tau)$, which is not a probability distribution.
A probability distribution must be non-negative and integrate to one.
In contrast, $\nabla_\theta p_\theta(\tau)$ can be negative, and its integral is zero:

$$
\begin{equation}
\int_\tau \nabla_\theta p_\theta(\tau) \, d\tau = \nabla_\theta \int_\tau p_\theta(\tau) \, d\tau = \nabla_\theta 1 = 0.
\label{eq:grad_p_zero}
\end{equation}
$$

So there is no probability distribution from which to sample trajectories directly.
Running the policy gives us samples from $p_\theta$, not from $\nabla_\theta p_\theta$.

This motivates the next step.
If we can rewrite the integrand as $p_\theta(\tau)$ multiplied by some function $g(\tau)$, the gradient can be expressed as an expectation:

$$
\begin{equation}
\nabla_\theta J(\theta) = \mathbb{E}_{\tau \sim p_\theta}[g(\tau)] \approx \frac{1}{N} \sum_{i=1}^{N} g(\tau_i).
\label{eq:grad_as_expectation}
\end{equation}
$$

We can then estimate the gradient in the same way as the objective: run the current policy and average the resulting samples.
No explicit integration is needed.

</details>

### The log-derivative trick

From the previous section, we saw that estimating the gradient becomes straightforward if we can express it as an expectation under the trajectory distribution $p_\theta(\tau)$.
This would allow us to sample trajectories by running the current policy and estimate the gradient using Monte Carlo sampling.

Recall the gradient expression:

$$
\begin{equation}
\nabla_\theta J(\theta)
= \int_\tau \nabla_\theta p_\theta(\tau) R(\tau) \, d\tau.
\label{eq:objective_gradient_repeat}
\end{equation}
$$

The challenge is that the integrand contains $\nabla_\theta p_\theta(\tau)$ rather than the trajectory distribution itself.
We therefore need a way to rewrite this term as $p_\theta(\tau)$ multiplied by some function.

This is where the **log-derivative trick** comes in. Using the chain rule, we can write

$$
\begin{equation}
\nabla_\theta \log p_\theta(\tau)
= \frac{\nabla_\theta p_\theta(\tau)}{p_\theta(\tau)}.
\label{eq:log_derivative}
\end{equation}
$$

Rearranging gives

$$
\begin{equation}
\nabla_\theta p_\theta(\tau)
= p_\theta(\tau) \nabla_\theta \log p_\theta(\tau).
\label{eq:log_derivative_trick}
\end{equation}
$$

Substituting this into our gradient expression, we obtain

$$
\begin{align}
\nabla_\theta J(\theta)
&= \int_\tau p_\theta(\tau)
\nabla_\theta \log p_\theta(\tau) R(\tau) \, d\tau \notag \\
&= \mathbb{E}_{\tau \sim p_\theta}
\left[
\nabla_\theta \log p_\theta(\tau) R(\tau)
\right].
\label{eq:pg_log_traj}
\end{align}
$$

We have now expressed the gradient as an expectation under the current policy.
This means we can estimate it using Monte Carlo sampling:

$$
\begin{equation}
\nabla_\theta J(\theta)
\approx \frac{1}{N} \sum_{i=1}^{N}
\nabla_\theta \log p_\theta(\tau_i) R(\tau_i),
\qquad \tau_i \sim p_\theta.
\label{eq:pg_log_traj_mc}
\end{equation}
$$

One problem remains.
The trajectory probability $p_\theta(\tau)$ contains the environment's transition probabilities $p(s_{t+1} \mid s_t, a_t)$, which we usually don't know.
It might therefore seem that computing $\nabla_\theta \log p_\theta(\tau)$ requires knowing these transition probabilities.
Fortunately, it does not.
Taking the logarithm makes this clear.

### Splitting up the log-probability

The factorisation of $p_\theta(\tau)$ above is a product. The log of a product is the sum of the logs:

$$
\begin{equation}
\log p_\theta(\tau) =
\log d_0(s_0) +
\sum_{t=0}^{T-1} \Big[ \log \pi_\theta(a_t \mid s_t) + \log p(s_{t+1} \mid s_t, a_t) \Big].
\label{eq:log_traj}
\end{equation}
$$

The gradient of a sum is the sum of the gradients, so we can take $\nabla_\theta$ of each term separately:

$$
\begin{equation}
\nabla_\theta \log p_\theta(\tau) =
\underbrace{\nabla_\theta \log d_0(s_0)}_{=\,0} +
\sum_{t=0}^{T-1} \Big[ \nabla_\theta \log \pi_\theta(a_t \mid s_t) +
\underbrace{\nabla_\theta \log p(s_{t+1} \mid s_t, a_t)}_{=\,0} \Big].
\label{eq:grad_log_traj_terms}
\end{equation}
$$

Two of the three kinds of term are zero. 
$d_0$ and $p(s_{t+1} \mid s_t, a_t)$ belong to the environment. 
They say where an episode starts and how the world responds to an action. 
$\theta$ is the policy's weights.
Changing $\theta$ changes which actions the policy picks, not the rules of the environment. 
Neither term contains $\theta$, so its gradient is zero.

Only the policy terms survive:

$$
\begin{equation}
\nabla_\theta \log p_\theta(\tau) = \sum_{t=0}^{T-1} \nabla_\theta \log \pi_\theta(a_t \mid s_t).
\label{eq:grad_log_traj}
\end{equation}
$$

The environment has dropped out.
The gradient of a trajectory's log-probability needs only the log-probabilities the policy gave to the actions it actually took.
We can compute those, because the policy is our own network.
This is why policy gradient is called model-free, it never needs a model of the environment's dynamics.

### The policy gradient

Substituting eq. \eqref{eq:grad_log_traj} into eq. \eqref{eq:pg_log_traj} gives

$$
\begin{equation}
\nabla_\theta J(\theta) =
\mathbb{E}_{\tau \sim p_\theta}\left[ \left( \sum_{t=0}^{T-1} \nabla_\theta \log \pi_\theta(a_t \mid s_t) \right) R(\tau) \right].
\label{eq:pg}
\end{equation}
$$

This is the policy gradient.
Every piece of it can be computed, run the policy to sample trajectories, get the log-probability of each action taken from the network, and weight by the trajectory's return.

Each $\nabla_\theta \log \pi_\theta(a_t \mid s_t)$ points in the direction that makes action $a_t$ more likely in state $s_t$.
The gradient adds these up over the trajectory and scales the sum by the trajectory's return. 
So a step of gradient ascent shifts probability towards the actions that appeared in high-return trajectories.

<details>
<summary>What Are the Bias and Variance of the Gradient Estimate?</summary>

In practice, we estimate the policy gradient by averaging over $N$ sampled trajectories:

$$
\begin{equation}
\hat{g} = \frac{1}{N}\sum_{i=1}^{N}g(\tau_i),
\qquad
g(\tau) =
\left(\sum_{t=0}^{T-1}
\nabla_\theta \log \pi_\theta(a_t\mid s_t)\right)R(\tau),
\qquad
\tau_i \sim p_\theta.
\label{eq:pg_estimator}
\end{equation}
$$

Since the trajectories are randomly sampled from $p_\theta$, each gradient estimate $g(\tau_i)$ is a random variable.
Consequently, their average $\hat{g}$ is also a random variable.
We therefore want to understand its **bias** and **variance**.

**Bias.**

Taking the expectation over sampled trajectories gives

$$
\begin{equation}
\mathbb{E}[\hat{g}]
= \mathbb{E}\left[\frac{1}{N}\sum_{i=1}^{N}g(\tau_i)\right]
= \frac{1}{N}\sum_{i=1}^{N}\mathbb{E}[g(\tau_i)]
= \mathbb{E}_{\tau\sim p_\theta}[g(\tau)]
= \nabla_\theta J(\theta).
\end{equation}
$$

The first equality follows from linearity of expectation, and the second from all trajectories being sampled from the same distribution. 
The last equality follows from Eq. \eqref{eq:pg}. Thus, the gradient estimate is **unbiased**, regardless of $N$.

This requires trajectories to be sampled from the current policy.
Reusing trajectories from an older policy changes the sampling distribution and can introduce bias.
Importance sampling can correct for this mismatch, as we will see later in PPO.

**Variance.**

For independent trajectories, the variance of their average is

$$
\begin{equation}
\mathrm{Var}[\hat{g}] = \mathrm{Var}\left[\frac{1}{N}\sum_{i=1}^{N}g(\tau_i)\right]
= \frac{1}{N^2}\sum_{i=1}^{N}
\mathrm{Var}[g(\tau_i)]
= \frac{1}{N}\mathrm{Var}[g(\tau)].
\label{eq:estimator_variance}
\end{equation}
$$

So increasing the number of trajectories reduces variance.
But how large is the variance of an individual trajectory's estimate?

To understand this, consider one component of the gradient, corresponding to a parameter $\theta_k$. Define

$$
\begin{equation}
\ell_t =
\frac{\partial}{\partial\theta_k}
\log\pi_\theta(a_t\mid s_t),
\qquad
S = \sum_{t=0}^{T-1}\ell_t.
\label{eq:score_defs}
\end{equation}
$$

Then the corresponding gradient estimate is $g(\tau)=SR(\tau)$.

An important property of the score function $\ell_t$ is that its conditional expectation at every timestep is zero. 
Let $h_t$ denote the history up to state $s_t$. Then

$$
\begin{align}
\mathbb{E}[\ell_t\mid h_t]
&= \sum_a \pi_\theta(a\mid s_t)
\frac{\partial}{\partial\theta_k}
\log\pi_\theta(a\mid s_t) \notag \\
&= \sum_a \frac{\partial}{\partial\theta_k}
\pi_\theta(a\mid s_t) \notag \\
&= \frac{\partial}{\partial\theta_k}
\sum_a \pi_\theta(a\mid s_t) \notag \\
&= \frac{\partial}{\partial\theta_k}1 = 0.
\label{eq:score_zero_mean}
\end{align}
$$

This property helps explain three sources of variance.

**1. Variance grows with episode length.**

Suppose every trajectory has the same return $R(\tau)=c$. The true gradient is then zero, since

$$
\begin{equation}
\mathbb{E}[g(\tau)]
= c\sum_t\mathbb{E}[\ell_t]=0.
\label{eq:const_return_mean}
\end{equation}
$$

However, the variance is

$$
\begin{align}
\mathrm{Var}[g(\tau)]
&= \mathbb{E}[g(\tau)^2] \notag \\
&= c^2\mathbb{E}\left[
\left(\sum_t\ell_t\right)^2\right] \notag \\
&= c^2\sum_t\mathbb{E}[\ell_t^2].
\label{eq:const_return_var}
\end{align}
$$

The cross terms vanish because, for $t \lt t'$, $\ell_t$ is known given $h_{t'}$, and $\mathbb{E}[\ell_{t'}\mid h_{t'}]=0$. 
What remains is a sum of $T$ non-negative terms. 
Thus, even when the true gradient is zero, the variance can grow with episode length.

**2. Variance depends on arbitrary return offsets.**

Adding a constant $c$ to every return does not change the expected gradient:

$$
\begin{equation}
\mathbb{E}[S(R+c)]
= \mathbb{E}[SR]+c\mathbb{E}[S]
= \mathbb{E}[SR].
\label{eq:offset_mean}
\end{equation}
$$

But it changes the variance:

$$
\begin{align}
\mathrm{Var}[S(R+c)]
&= \mathbb{E}[S^2(R+c)^2]
-\mathbb{E}[SR]^2 \notag \\
&= \mathrm{Var}[SR]
+2c\,\mathbb{E}[S^2R]
+c^2\mathbb{E}[S^2].
\label{eq:offset_var}
\end{align}
$$

The variance therefore depends on a constant that does not affect the expected gradient.
This motivates subtracting a **baseline** from the return to reduce variance without changing the expected gradient.

**3. Actions are associated with rewards from before they occurred.**

Write the trajectory return as

$$
\begin{equation}
R(\tau)=\sum_{t'=0}^{T-1}\gamma^{t'}r_{t'}.
\label{eq:return_sum}
\end{equation}
$$

The gradient contribution becomes

$$
\begin{equation}
g(\tau)=\sum_t\sum_{t'}
\gamma^{t'}\ell_t r_{t'}.
\label{eq:g_reward_pairs}
\end{equation}
$$

This pairs every action with every reward, including rewards that occurred before that action. 
For $t' \lt t$, the reward $r_{t'}$ is already part of the history $h_t$. Consequently,

$$
\begin{align}
\mathbb{E}[\ell_t r_{t'}]
&= \mathbb{E}\left[
r_{t'}\mathbb{E}[\ell_t\mid h_t]
\right] \notag \\
&= 0.
\label{eq:past_reward_zero}
\end{align}
$$

These past-reward terms contribute nothing to the expected gradient but add variance.
Removing them gives **reward-to-go**, which weights each action only by the rewards received from that timestep onward.

**Summary**

In conclusion, the policy gradient estimate is unbiased, but individual estimates can have high variance.
Subtracting a baseline and using reward-to-go remove sources of unnecessary variation while preserving the expected gradient.

</details>

## Vanilla Policy Gradient

We now have everything needed to construct a practical policy gradient algorithm.

Recall that our original gradient estimate weights every action by the trajectory return.
From the previous section, we saw that we can reduce its variance by making two changes:
First, replace the trajectory return with **reward-to-go**, so each action is weighted only by rewards that follow it.
Second, subtract a **baseline** from the reward-to-go without changing the expected gradient.

Let $G_t$ denote the reward-to-go at timestep $t$:

$$
\begin{equation}
G_t = \sum_{t'=t}^{T-1}\gamma^{t'-t}r_{t'}.
\end{equation}
$$

Using a state-dependent baseline $b(s_t)$, our gradient estimate becomes

$$
\begin{equation}
\hat{g} =
\frac{1}{N}\sum_{i=1}^{N}
\sum_{t=0}^{T-1}
\nabla_\theta \log \pi_\theta(a_t^{(i)}\mid s_t^{(i)})
\left(G_t^{(i)}-b(s_t^{(i)})\right).
\end{equation}
$$

The baseline is typically implemented using a value function that estimates the expected return from a state.
We will explore this idea further when we get to actor-critic methods.

The resulting algorithm is straightforward.
We repeatedly sample trajectories using the current policy, compute the reward-to-go for each timestep, estimate the gradient, and update the policy parameters using gradient ascent:

$$
\theta \leftarrow \theta + \alpha \hat{g}.
$$

That's Vanilla Policy Gradient.
No value function is required to compute the gradient, no model of the environment is needed, and the policy is updated directly using sampled experience.