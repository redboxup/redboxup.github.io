---
title: "Vanilla policy gradient"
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
p_\theta(\tau) =
d_0(s_0)
\prod_{t=0}^{T-1}
\pi_\theta(a_t \mid s_t)
p(s_{t+1} \mid s_t, a_t),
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
J(\theta) \approx \frac{1}{N} \sum_{i=1}^{N} R(\tau_i), \qquad \tau_i \sim p_\theta.
$$

This works because each trajectory in the integral is weighted by $p_\theta(\tau)$, which is precisely the distribution from which we sample when we run the policy.

The gradient, however, does not have the same form.
Each trajectory is now weighted by $\nabla_\theta p_\theta(\tau)$, which is not a probability distribution.
A probability distribution must be non-negative and integrate to one.
In contrast, $\nabla_\theta p_\theta(\tau)$ can be negative, and its integral is zero:

$$
\int_\tau \nabla_\theta p_\theta(\tau) \, d\tau = \nabla_\theta \int_\tau p_\theta(\tau) \, d\tau = \nabla_\theta 1 = 0.
$$

So there is no probability distribution from which to sample trajectories directly.
Running the policy gives us samples from $p_\theta$, not from $\nabla_\theta p_\theta$.

This motivates the next step.
If we can rewrite the integrand as $p_\theta(\tau)$ multiplied by some function $g(\tau)$, the gradient can be expressed as an expectation:

$$
\nabla_\theta J(\theta) = \mathbb{E}_{\tau \sim p_\theta}[g(\tau)] \approx \frac{1}{N} \sum_{i=1}^{N} g(\tau_i).
$$

We can then estimate the gradient in the same way as the objective: run the current policy and average the resulting samples.
No explicit integration is needed.

</details>

### The log-derivative trick

From the previous section, we saw that estimating the gradient becomes straightforward if we can express it as an expectation under the trajectory distribution $p_\theta(\tau)$.
This would allow us to sample trajectories by running the current policy and estimate the gradient using Monte Carlo sampling.

Recall the gradient expression:

$$
\nabla_\theta J(\theta)
= \int_\tau \nabla_\theta p_\theta(\tau) R(\tau) \, d\tau.
$$

The challenge is that the integrand contains $\nabla_\theta p_\theta(\tau)$ rather than the trajectory distribution itself.
We therefore need a way to rewrite this term as $p_\theta(\tau)$ multiplied by some function.

This is where the **log-derivative trick** comes in. Using the chain rule, we can write

$$
\nabla_\theta \log p_\theta(\tau)
= \frac{\nabla_\theta p_\theta(\tau)}{p_\theta(\tau)}.
$$

Rearranging gives

$$
\nabla_\theta p_\theta(\tau)
= p_\theta(\tau) \nabla_\theta \log p_\theta(\tau).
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
\nabla_\theta J(\theta)
\approx \frac{1}{N} \sum_{i=1}^{N}
\nabla_\theta \log p_\theta(\tau_i) R(\tau_i),
\qquad \tau_i \sim p_\theta.
$$

One problem remains.
The trajectory probability $p_\theta(\tau)$ contains the environment's transition probabilities $p(s_{t+1} \mid s_t, a_t)$, which we usually don't know.
It might therefore seem that computing $\nabla_\theta \log p_\theta(\tau)$ requires knowing these transition probabilities.
Fortunately, it does not.
Taking the logarithm makes this clear.

### Splitting up the log-probability

The factorisation of $p_\theta(\tau)$ above is a product. The log of a product is the sum of the logs:

$$
\log p_\theta(\tau) =
\log d_0(s_0) +
\sum_{t=0}^{T-1} \Big[ \log \pi_\theta(a_t \mid s_t) + \log p(s_{t+1} \mid s_t, a_t) \Big].
$$

The gradient of a sum is the sum of the gradients, so we can take $\nabla_\theta$ of each term separately:

$$
\nabla_\theta \log p_\theta(\tau) =
\underbrace{\nabla_\theta \log d_0(s_0)}_{=\,0} +
\sum_{t=0}^{T-1} \Big[ \nabla_\theta \log \pi_\theta(a_t \mid s_t) +
\underbrace{\nabla_\theta \log p(s_{t+1} \mid s_t, a_t)}_{=\,0} \Big].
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

