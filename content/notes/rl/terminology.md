---
title: "Definitions"
blurb: "Purely for revision or quick lookup"
kind: concept
math: true
confidence: shaky
---

**Agent and environment:**
The agent is the thing we train.
The environment is everything else: it receives the agent's action and replies with a reward and the next state.

**State $s_t$:**
What the agent knows about the situation at step $t$.
If the agent only sees part of the true state, it is called an _observation_ $o_t$ instead.

**Action $a_t$:**
What the agent does at step $t$.
Actions are *discrete* (pick one of $k$ options, like a token from a vocabulary) or *continuous* (a real-valued vector, like joint torques).

**Reward $r_t$:**
A single number the environment returns after action $a_t$.
It says how good that step was, not how good the whole episode was.

**Transition probability $p(s_{t+1} \mid s_t, a_t)$:**
How the environment moves from one state to the next.
Also called the *dynamics*. We usually don't know it.

**Initial state distribution $d_0(s_0)$:**
Where episodes start.

**Markov decision process (MDP):**
The formal name for this setup: states, actions, rewards, dynamics, initial distribution and a discount factor.
"Markov" means the next state depends only on the current state and action, not on anything earlier.

**Episode:**
One run from a start state until the end, at step $T$.
A task with a natural end is *episodic*. One that runs forever is *continuing*.

## Trajectories and returns

**Trajectory $\tau$:**
The record of one episode: $\tau = (s_0, a_0, r_0, s_1, a_1, r_1, \ldots, s_T)$.
Also called a *rollout* or an *episode*.
Its probability under policy $\pi_\theta$ is

$$
\begin{equation}
p_\theta(\tau) = d_0(s_0) \prod_{t=0}^{T-1} \pi_\theta(a_t \mid s_t) \, p(s_{t+1} \mid s_t, a_t).
\label{eq:traj_prob}
\end{equation}
$$

**Discount factor $\gamma \in [0, 1]$:**
How much a reward one step later is worth compared to a reward now.
$\gamma$ close to 1 means the agent cares about the long run. $\gamma = 0$ means it cares only about the next reward.

**Return $R(\tau)$:**
The total discounted reward of a whole trajectory:

$$
\begin{equation}
R(\tau) = \sum_{t=0}^{T-1} \gamma^{t} r_t.
\label{eq:return}
\end{equation}
$$

**Reward-to-go $G_t$:**
The discounted reward from step $t$ onwards. It ignores everything that happened before $t$:

$$
\begin{equation}
G_t = \sum_{t'=t}^{T-1} \gamma^{t'-t} r_{t'}.
\label{eq:reward_to_go}
\end{equation}
$$

**Objective $J(\theta)$:**
The expected return of the policy, the thing we maximise:

$$
\begin{equation}
J(\theta) = \mathbb{E}_{\tau \sim p_\theta}[R(\tau)].
\label{eq:objective}
\end{equation}
$$

## Policies

**Policy $\pi$:**
The agent's rule for picking actions.
A *stochastic* policy gives a probability for each action, $\pi(a \mid s)$.
A *deterministic* policy gives one action, $a = \mu(s)$.

**Parameterised policy $\pi_\theta$:**
A policy computed by a neural network with weights $\theta$.
In a language model, $\pi_\theta(a_t \mid s_t)$ is the softmax probability of the next token.

**Log-probability $\log \pi_\theta(a_t \mid s_t)$:**
What the policy gradient actually differentiates.
Sums of log-probabilities are numerically safer than products of probabilities.

**Score function $\nabla_\theta \log \pi_\theta(a \mid s)$:**
The direction in weight space that makes action $a$ more likely in state $s$.
Its expectation under the policy is zero, which is why baselines don't add bias.

**Entropy $\mathcal{H}(\pi(\cdot \mid s))$:**
How spread out the policy's choices are: $-\sum_a \pi(a \mid s) \log \pi(a \mid s)$.
High entropy means the policy is still trying many actions. An *entropy bonus* in the loss keeps it from collapsing onto one action too early.

## Value functions

**State value $V^\pi(s)$:**
The expected reward-to-go from state $s$ if we follow $\pi$ from there:

$$
\begin{equation}
V^\pi(s) = \mathbb{E}_\pi\left[ G_t \mid s_t = s \right].
\label{eq:value}
\end{equation}
$$

**Action value $Q^\pi(s, a)$:**
The same, but forcing the first action to be $a$ and following $\pi$ after:

$$
\begin{equation}
Q^\pi(s, a) = \mathbb{E}_\pi\left[ G_t \mid s_t = s, a_t = a \right].
\label{eq:q_value}
\end{equation}
$$

The two are linked by $V^\pi(s) = \mathbb{E}_{a \sim \pi(\cdot \mid s)}[Q^\pi(s, a)]$.

**Advantage $A^\pi(s, a)$:**
How much better action $a$ is than what the policy does on average in state $s$:

$$
\begin{equation}
A^\pi(s, a) = Q^\pi(s, a) - V^\pi(s).
\label{eq:advantage}
\end{equation}
$$

Positive means better than usual, negative means worse.
Its average over the policy's own actions is zero.

**Optimal policy $\pi^*$, and $V^*$, $Q^*$:**
The policy with the highest value in every state, and its value functions.
Acting greedily with respect to $Q^*$, $a = \arg\max_a Q^*(s, a)$, is optimal.

**Bellman equation:**
A value function written in terms of itself, one step later:

$$
\begin{equation}
V^\pi(s) = \mathbb{E}_{a \sim \pi,\, s' \sim p}\left[ r + \gamma V^\pi(s') \right].
\label{eq:bellman}
\end{equation}
$$

It says the value of a state is the reward now plus the discounted value of where you land.
Most value-learning methods are ways of making this equation hold.

**Temporal-difference (TD) error $\delta_t$:**
How far one step is from satisfying the Bellman equation:

$$
\begin{equation}
\delta_t = r_t + \gamma V(s_{t+1}) - V(s_t).
\label{eq:td_error}
\end{equation}
$$

If $V = V^\pi$, its expectation is the advantage of $a_t$. So $\delta_t$ is a one-step advantage estimate.

## Estimation

**Monte Carlo estimate:**
Run full episodes and average what actually happened, for example using $G_t$ as an estimate of $Q^\pi(s_t, a_t)$.
Unbiased, but high variance, since $G_t$ depends on every random event until the end.

**Bootstrapping:**
Estimating a value using another estimate, as in $r_t + \gamma V(s_{t+1})$.
Lower variance than Monte Carlo, but biased whenever $V$ is wrong.

**Bias–variance tradeoff:**
Monte Carlo and bootstrapping sit at the two ends.
*Generalised advantage estimation (GAE)* mixes them with a parameter $\lambda \in [0, 1]$: $\lambda = 1$ is Monte Carlo, $\lambda = 0$ is the one-step TD error.

**Baseline $b(s)$:**
Anything subtracted from the return that depends only on the state.
It leaves the expected gradient unchanged and can cut variance a lot. The usual choice is $V(s)$, which turns $G_t - b(s_t)$ into an advantage estimate.

## Algorithms

**Value-based:**
Learn $Q$ and act greedily with respect to it. Q-learning and DQN.

**Policy-based:**
Learn $\pi_\theta$ directly by gradient ascent on $J(\theta)$. REINFORCE.

**Actor–critic:**
Both: an *actor* (the policy) and a *critic* (a learned value function, used as a baseline or advantage estimate). PPO is usually run this way.

**Model-free vs model-based:**
Model-free methods never learn or use the dynamics $p(s' \mid s, a)$. Model-based methods learn them and plan with them.

**On-policy vs off-policy:**
On-policy methods learn only from data collected by the current policy, so every update needs fresh rollouts.
Off-policy methods can learn from data collected by another policy, such as an older version or a replay buffer.

**Behaviour policy and target policy:**
In off-policy learning, the behaviour policy collected the data and the target policy is the one being learned.

**Importance sampling ratio $\rho_t$:**
The correction for using one policy's data to estimate another's expectation:

$$
\begin{equation}
\rho_t = \frac{\pi_\theta(a_t \mid s_t)}{\pi_{\theta_\text{old}}(a_t \mid s_t)}.
\label{eq:is_ratio}
\end{equation}
$$

PPO clips this ratio so a single update can't move the policy too far.

**Exploration vs exploitation:**
Exploiting means taking the action that looks best now. Exploring means trying something else to find out if it is better.
A stochastic policy explores by sampling. Too little entropy and it stops exploring.

## In language models

The same words, mapped onto text generation.

| RL term            | In an LLM                                                    |
| ------------------ | ------------------------------------------------------------ |
| state $s_t$        | the prompt plus the tokens generated so far                  |
| action $a_t$       | the next token                                               |
| policy $\pi_\theta$ | the model's next-token distribution                         |
| dynamics           | deterministic: append the token to the text                  |
| trajectory $\tau$  | one sampled completion                                       |
| reward             | usually one number at the end, from a reward model or a checker |
| episode end        | end-of-sequence token, or a length limit                     |

**Reward model:**
A network trained on human preferences to score completions. Used when there is no automatic checker.

**Verifiable reward:**
A reward computed by a program, such as a unit test passing or a maths answer matching. Harder to game than a reward model.

**Reference policy $\pi_\text{ref}$:**
A frozen copy of the model before RL, usually the supervised fine-tuned one.

**KL penalty:**
A term that penalises the policy for drifting far from $\pi_\text{ref}$, measured by the KL divergence $D_\text{KL}(\pi_\theta \,\|\, \pi_\text{ref})$.
It keeps the model fluent and stops it exploiting flaws in the reward model.

**Reward hacking:**
The policy finding a way to score highly that isn't what the reward was meant to measure.

**Group of samples:**
Several completions for the same prompt. GRPO uses the group's mean reward as the baseline instead of a learned critic.

## Questions I should be able to answer

<details>
<summary>What is the difference between $R(\tau)$ and $G_t$?</summary>

$R(\tau)$ is the discounted reward of the whole trajectory. $G_t$ counts only rewards from step $t$ on, discounted from $t$.
$G_0 = R(\tau)$. For $t > 0$, $G_t$ drops the rewards that came before the action, which an action can't have caused.

</details>

<details>
<summary>Why is the advantage more useful than $Q$ for a policy gradient?</summary>

$Q$ mixes two things: how good the state is, and how good the action is in it.
Only the second tells the policy which action to prefer.
Subtracting $V(s)$ removes the first, which leaves the same expected gradient with much less variance.

</details>

<details>
<summary>Monte Carlo or bootstrapping: which is biased, which is noisy?</summary>

Monte Carlo uses real returns, so it is unbiased but noisy.
Bootstrapping uses a learned estimate of the future, so it is less noisy but biased by that estimate's errors.

</details>

<details>
<summary>Why does on-policy learning need fresh rollouts after every update?</summary>

The policy gradient is an expectation under the current policy.
After an update the policy has changed, so old rollouts come from the wrong distribution.
Importance sampling can correct for this, but only for small changes, which is why PPO clips the ratio.

</details>

<details>
<summary>In an LLM, what is the state, the action and the dynamics?</summary>

State: the prompt and the tokens so far. Action: the next token.
Dynamics: append the token. This is deterministic and fully known, unlike most RL environments.

</details>
