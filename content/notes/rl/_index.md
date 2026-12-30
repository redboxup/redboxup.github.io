---
title: "Reinforcement Learning"
blurb: "To explore or to exploit. That is the question."
weight: 25
order:
  - group: Basics
    notes:
      - terminology
  - group: Policy gradient
    notes:
      - vanilla-policy-gradient
      - baselines
      - ppo
      - grpo
      - gspo
      - cispo
---

These notes started as an attempt to understand the fundamentals of reinforcement learning for research.
I am not sure what direction the research would take or which algorithms I would eventually need.
These notes are my attempt to build a reasonably solid foundation that would let me explore different approaches without treating the underlying methods as black boxes.

I have primarily followed Nathan Lambert's Reinforcement Learning from Human Feedback book, supplementing it with material from Sutton and Barto's Reinforcement Learning and Ravindran Balaraman's NPTEL lectures. 
While following these resources, I often found myself wanting to fill in intermediate algebraic steps or understand why a particular transformation was valid.
These notes include those derivations and explanations wherever I felt they helped build intuition.

I have also made extensive use of ChatGPT and Claude while putting these notes together. 
However, these are not unconditional LLM-generated notes.
The direction of the material has largely been driven by my own attempts to understand the concepts and build a mental model of how the algorithms work.
I have used LLMs as a sounding board to clarify doubts, work through derivations, challenge explanations that I wasn't fully convinced by, and help put the algebra into well-formatted LaTeX.
They have also been useful in refining the writing, but the aim throughout has been to arrive at an understanding that I can reason about myself, rather than simply populating these notes with AI generated explanations.

## References

- Nathan Lambert, [*Reinforcement Learning from Human Feedback*](https://rlhfbook.com). Free online book.
- Richard S. Sutton and Andrew G. Barto, [*Reinforcement Learning: An Introduction*](http://incompleteideas.net/book/the-book-2nd.html), 2nd edition, MIT Press, 2018. Free online from the authors.
- Balaraman Ravindran, [*Reinforcement Learning*](https://nptel.ac.in/courses/106106143), NPTEL course, IIT Madras.
