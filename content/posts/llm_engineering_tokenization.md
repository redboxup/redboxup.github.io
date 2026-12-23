---
title: "LLM101: Tokenisation"
date: 2026-12-12
blurb: "One tokenisation to rule them all"
math: true
draft: false
---
## Introduction

I am not going to lie, guys, I don't like tokenisation.

I've always been happy abstracting away the process of tokenisation, and to be very honest, this first topic might just be the make-or-break point for this entire series.
If I can power through my lack of enthusiasm for this topic, there's a pretty good chance I'll see this project through to the very end.

From my general lethargy towards tokenisation, you might think that I don't find the process itself particularly interesting (even though that is true).
But don't mistake my lack of interest in understanding tokenisation, to imply that it is unimportant.

On the contrary, tokenisation is a fundamental part of language modelling, and the way we approach it can have a significant impact on how well our models work.

There has been quite a bit of research into alternative approaches that try to do away with tokenisation altogether. 
But so far (unfortunately), tokenisation remains one of the most important steps in training language models and is still used by all frontier models.
So, like it or not, we're stuck with it for the time being.

Anway, enough talking about how much I dislike it.
Let's first quickly talk about what tokenisation is and why we need to do it!!

## What is tokenisation?
At its core, tokenisation is simply the process of breaking down a piece of text into smaller units called _tokens_.

A token itself doesn't really correspond to anything. 
Depending on the tokeniser, a token could be an entire word, a part of a word, a punctuation, or even a whitespace-prefixed word.

Each token corresponds to an entry in a predefined vocabulary.
Think of the vocabulary as a lookup table containing all the tokens that a tokenizer knows about, with each token assigned a unique numerical ID.
When we tokenise a piece of text, we break it down into tokens from this vocabulary and represent each of them using its corresponding ID.

Let's take a look at this in action.
Feel free to type anything into the box below and see how GPT-2's tokenizer breaks it down.

{{< tokeniser >}}

Tokenisation has some rather interesting idiosyncrasies, and the best way to appreciate them is to play around with a tokenizer yourself.
Here are a few things worth experimenting with:
- **Whitespace:** Try `world` and `hello world`. Notice how spaces can be part of tokens themselves.
- **Capitalisation:** Try `hello` and `HELLO`. Eventhough these are the same word, they can have different tokenisations. 
- **Common vs. Uncommon words:** Try `information` and `reformation`. Notice how `information` is represented by a single token while `reformation` is broken into smaller chunks.
- **Numbers:** Try `123456789`, `123 456 789`, and `20261214`. Numbers can be split into rather unintuitive chunks.
- **Emojis:** Try `👋`, `😊`, and `🚀`. A single visually identifiable emoji can sometimes be represented by multiple tokens.
- **Token Boundaries:** If you are keen-eyed, you might also notice that as you finish typing a word, some of its previously seperate chunks merge into a single token.

You might be wondering: why not simply tokenise at a word level?
That is we might use the oxford dictionary as our vocabulary.
We'd end up with an enormous vocabulary, and even then, we'd encounter words that aren't in it. 
Language is constantly evolving.
People make typos, invent new words, and borrow words from other languages.
We cannot realistically keep updating our vocabulary to account for all of them.

What about tokenising every character? 
That would keep the vocabulary small, but result in much longer sequences.
And given that the computational cost of self-attention scales quadratically with sequence length, this can quickly become prohibitively expensive.

Ideally, we want something in between: a reasonably small vocabulary that can represent arbitrary text efficiently.

This is where subword tokenisation comes in.
Instead of treating entire words or individual characters as tokens, we break words into smaller, reusable pieces.
This gives us a vocabulary that is reasonably small while allowing us to represent previously unseen words.

But how do we learn this vocabulary?
How do we decide which pieces of text should become tokens?
That's what we'll explore next.

## How to build a tokeniser?
[We need to talk about high level `encode()`, `decode()` and `train()` functions/methods.
Lets come back to this at the end because its a bit tricky for now.]


## Byte-Pair Encoding
Tokenisers are trained from data, We will understand the bpe algorithm.
[No need to give example walkthrough, a high level description with maybe a citation to someoone who can explain it better.]

[Add one line at end citing the openai paper where they introduced regex too.]

### Minimum BPE Algorithm
Lets start with training bare minimum bpe algorithm that can work on a simple text sequence.
encode and decode will be optimised at the end.

[write an algorithmic min bpe training algorithm]

This simple algorithm was used to build minimum BPE (minBPE) by karpathy. 
This is perfectly fine algorithm to use if you plan to tokenize texts in the order of mega-bytes.

Now lets set the following target for ourself
1) Train tiny stories text no gpu in less than 30 mins and less than 30 gb memory
2) Train open webtext no gpu in less than 12 hours and less than 100 gb memory

lets incremementally keep optimising untill we hit goals.
Lets first theoretically set down the asymptotic notation on memory and flops. 


## Appendix: the experiment figures

Every figure from the tokeniser-training experiments, grouped by what it shows.

### Time against corpus size

{{< bpefig "1A" >}}

{{< bpefig "1B" >}}

{{< bpefig "1C" >}}

{{< bpefig "1D" >}}

{{< bpefig "1E" >}}

{{< bpefig "1F" >}}

{{< bpefig "1G" >}}

{{< bpefig "1H" >}}

{{< bpefig "1X" >}}

### Where the time goes

{{< bpefig "2A" >}}

{{< bpefig "2A2" >}}

{{< bpefig "2B" >}}

{{< bpefig "2C" >}}

{{< bpefig "2D" >}}

{{< bpefig "2E" >}}

{{< bpefig "2F" >}}

{{< bpefig "2G" >}}

{{< bpefig "2X" >}}

### The cost of each merge

{{< bpefig "3A" >}}

{{< bpefig "3B" >}}

{{< bpefig "3C" >}}

{{< bpefig "3D" >}}

{{< bpefig "3E" >}}

{{< bpefig "3F" >}}

{{< bpefig "3G" >}}

{{< bpefig "3X" >}}

### Peak memory

{{< bpefig "4A" >}}

{{< bpefig "4B" >}}

{{< bpefig "4C" >}}

{{< bpefig "4D" >}}

{{< bpefig "4E" >}}

{{< bpefig "4X" >}}

{{< bpefig "4Y" >}}

### Number of workers

{{< bpefig "5A" >}}

{{< bpefig "5B" >}}

{{< bpefig "5C" >}}

{{< bpefig "5D" >}}

{{< bpefig "5E" >}}

{{< bpefig "5X" >}}

### The heap fix

{{< bpefig "6A" >}}

{{< bpefig "6B" >}}

{{< bpefig "6C" >}}

{{< bpefig "6D" >}}

{{< bpefig "6E" >}}

{{< bpefig "6F" >}}

{{< bpefig "6G" >}}

{{< bpefig "6H" >}}

{{< bpefig "6X" >}}

### Merge cost against vocab size

{{< bpefig "7A" >}}

{{< bpefig "7B" >}}

{{< bpefig "7C" >}}

{{< bpefig "7D" >}}

{{< bpefig "7E" >}}

{{< bpefig "7F" >}}

{{< bpefig "7G" >}}

{{< bpefig "7H" >}}

{{< bpefig "7X" >}}

### Profiles

{{< bpefig "8A" >}}

{{< bpefig "8B" >}}

{{< bpefig "8C" >}}

{{< bpefig "8X" >}}

### Correctness

{{< bpefig "CA" >}}

{{< bpefig "CB" >}}

{{< bpefig "CC" >}}

### Every run

{{< bpefig "RX" >}}
