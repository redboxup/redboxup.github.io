---
title: "LLM Engineering 101"
date: 2026-12-11
blurb: "What I cannot create I do not understand"
---
## Introduction
Building and training a Large Language Model (LLM) from scratch in 2026 sounds like a perfectly reasonable waste of time.
If you are a friend or family member, you would assume that unemployment is getting to me and would pray that I find a job soon.

But more importantly, if you are someone who's reasonably familiar with language modelling and deep learning, you'd probably have two immediate objections.
First, this has been done before, and arguably much better than I ever could, by Andrej Karpathy through his [nanoGPT](https://github.com/karpathy/nanoGPT), [nanochat](https://github.com/karpathy/nanochat), and [LLM Zero-to-Hero](https://karpathy.ai/zero-to-hero.html) course.
Second, with the current state of AI agents, implementing something like this is hardly a challenge anymore.
Any agent worth its salt could probably one-shot the entire repository.

So, why bother spending weeks doing something that Opus 5.5 running at medium effort can do (probably much better) than the garbage I'm going to churn out?

## Why does this exist? Why am I doing this?
Surprise, surprise! The point of the "Build and Train LLM" blog series is *not* to build or train an LLM. 
It's *for me* to learn what actually goes into building one.

To give you a quick introduction about myself, I've been working in AI research for a while now. 
I've become quite comfortable working with deep learning models, experimenting with architectures, and designing training pipelines.

However, a lot of the underlying engineering has always been abstracted away.
I know how to train a Transformer, but I'm not sure I really understand what it takes to build a tokenizer that can scale to petabytes of text.
I know how to use [PyTorch](https://pytorch.org/) and the [cuDNN](https://developer.nvidia.com/cudnn) library, but I don't necessarily understand the systems-level decisions that determine whether a training pipeline is compute-bound or memory-bound.

As a researcher, I've never really had to worry about these decisions.
And to be honest, it's not necessarily a researcher's job to understand all of them anyway.
Everyone has to live with some level of abstraction.

You don't need to know how the transistors inside your laptop work before you can start using it.
Nor should you have to.
Abstractions exist for this very reason, and it's neither practical nor necessary to understand every layer of a system before you can use it effectively.

This works perfectly well, until it doesn't.

As Joel Spolsky famously put it in his essay on the [Law of Leaky Abstractions](https://www.joelonsoftware.com/2002/11/11/the-law-of-leaky-abstractions/):

> All non-trivial abstractions, to some degree, are leaky.

They eventually leak, exposing the underlying complexity they were designed to hide. 
And I think this is particularly relevant when working with systems as complex as modern LLM training pipelines. 
You can get away with abstracting away a lot of the underlying engineering until something breaks, doesn't scale, or simply doesn't perform as expected.
At that point, understanding what's happening underneath becomes less of a luxury and more of a necessity.

I see this series as a pedagogical exercise to deliberately expose myself to these underlying complexities and, hopefully, exorcise my ignorance along the way.

## Will this be a clone/fork of Karpathy's nanoGPT?
Well, not exactly. 
For starters, this project is heavily inspired by [Stanford's CS336](https://stanford-cs336.github.io/spring2025/) assignments, which will form the backbone of this entire exercise.
I'll also be referring to Andrej Karpathy's nanoGPT implementation at multiple points throughout the project.

There is absolutely no point in reinventing the wheel when there are already excellent resources available to learn from.
So, yes, there will be quite a bit of borrowing, and I have no intention of pretending otherwise.

However, the focus of this series is slightly different.
While implementing the various components required to train an LLM is certainly part of the exercise, I'm much more interested in understanding the engineering decisions that go into making these implementations efficient and scalable.

For instance, implementing the Byte-Pair Encoding Algorithm is one thing, but making it efficient for internet-scale text corpora is another.
Similarly, getting a Transformer to train is one thing, but maximising its GPU utilisation, profiling training bottlenecks, and distributing the workloads across multiple GPUs is its own animal.
These are the kinds of questions I want to spend time exploring.

My approach, therefore, is going to be fairly straightforward.
I'll start with a relatively simple implementation, understand how it works, benchmark it, identify its bottlenecks, and then try to optimise it.

More importantly, I want to understand why a particular implementation or optimisation works better than another, rather than simply copying an existing solution.
I don't expect to come up with the most optimal implementation every time, and that's perfectly fine.
The idea is to get my hands dirty, make mistakes, and hopefully develop some engineering intuition along the way.

Think of this less as a tutorial on how to build an LLM and more as an AI researcher's attempt to understand the systems engineering behind one.

## How much code will be LLM generated?
Now, given that the point of this blog is, at least in part, pedagogical, it wouldn't be entirely fair of me to feed the CS336 assignments to a raging agent and let it loose on my repository.
But I also feel that not using LLMs at all isn't a particularly great option.
I don't want to become a troglodyte and restrict myself to using Stack Overflow like we did back in the ye olde days of 2022.

So, let's put some ground rules down.

- I'm not saying I won't use AI at all.
- I'm *simply* prohibiting myself from using agentic AI inside my VS Code IDE. No agents writing code, debugging, or even writing tests.
- I do have Claude Code running, but I'm using the [`CLAUDE.md` file suggested by CS336](https://github.com/stanford-cs336/assignment1-basics/blob/main/CLAUDE.md). You can have a look at it, it essentially turns Claude into a TA.
- And, I don't plan on jailbreaking him/her/them/it.

## Why write a blog?
Why not just build the repository and write a nice README once the project is over?

Well, one problem I've noticed with side projects is that they can very easily become never-ending exercises.
There's always one more feature to add, one more optimisation to try, or one more thing to fix before you can call the project complete.
Before you know it, you've spent months tinkering with something and still don't have a finished project to show for it.

I know this is easier said than done, but I'd like to avoid falling into that trap.
That's one of the reasons I've decided to write this blog alongside the project rather than wait until it's over.
There's another reason, though.

My experience with academia hasn't exactly been great, and I honestly believe that a lot of its practices are dated and could do with some modernisation.
However, if there's one thing I think academia has got quite right, it's the emphasis on writing.

The process of writing a research paper forces you to articulate your thoughts.
You have to explain what you're trying to solve, why a particular approach makes sense, what you expect to happen, and, eventually, what actually happened.
More importantly, it forces you to confront the gaps in your own understanding.
Sometimes, you think you understand something quite well until you actually sit down and try to explain it to someone else.

I'd like to replicate some of that process here.
Rather than simply documenting the final implementation, I want to write about the thought process behind it, the decisions I make, the things that don't work, and the things I learn along the way.
Hopefully, having to explain these things will make me think more carefully about them in the first place.
And if someone else happens to find these write-ups useful, that's even better.

So, that's pretty much it.
This blog is as much a learning exercise for me as it is a record of the project.

If you've made it this far, thanks a lot for reading!
I hope you enjoyed it.
If you did, don't forget to like, comment, subscribe, smash that bell icon, and hype this blog up.
(Oh wait, this isn't YouTube. Never mind. Just send me an email if you think this is cool.)
