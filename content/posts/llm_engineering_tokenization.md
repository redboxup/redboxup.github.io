---
title: "LLM101: Tokenisation"
date: 2026-12-12
blurb: "Lost in Tokenisation"
math: true
draft: true
---
## Introduction

I am not going to lie, guys, I don't like tokenisation.

I've always been happy abstracting away the process of tokenisation, and to be very honest, this first topic might just be the make-or-break point for this entire series.
If I can power through my lack of enthusiasm for this topic, there's a pretty good chance I'll see this project through to the very end.

From my general lethargy towards tokenisation, you might think that I don't find the process itself particularly interesting.
(That is true.)
But don't mistake my lack of interest in understanding tokenisation, to imply that it is unimportant.

On the contrary, tokenisation is a fundamental part of language modelling, and the way we approach it can have a significant impact on how well our models work.

There has been quite a bit of research into alternative approaches that try to do away with tokenisation altogether. 
But so far (unfortunately), tokenisation remains one of the most important steps in training language models and is still used by all frontier models.
So, like it or not, we're stuck with it for the time being.

Anway, enough talking about how much I dislike it.
Let's first quickly talk about what tokenisation is and why we need to do it!!

## What is tokenisation?

{{< tokeniser >}}


# Why do we need to tokenise?
Trying to represent characters in digital computers can be done in anyway.
But if everyone does it in the way they want it will be very hard to communicate from one computer to another.
Thus standards are established. 
Unicode is the most popular standard that according to 2026 define # number of characters with a unique unicode code point for each.
But unicode code point is represented like `U+0046` for example.
To convert it into bytes that can be easily understood by digital computers there exists three ways to transform a unicode code point into bytes, these are utf-8, utf-16, utf-32.
The most popular is utf-8 with approximately 98% of internet being utf-8 transformation of unicode code point.
All this to basically resummarise that the text we see is actually sequence of bytes. 

Slightly tangentially, when we are trying to build transformer models we need to pass sequence of vectors to the transformers.
The vectors correspond to each in vocabulary. 
So how we construct the vocaubulary is an important idea. 
A simple way to do it is to use a word dictionary? 
Take all words in english and have vector corresponding to each one. 
But an issue with this, is that such a model will always be susceptible to new words it has not scene before.
The second way is to do it at a character level.
We create tokens from each character, this will not have the issue of unseen words.
But the sequence lengths will become very long and we know that persistent issue with transformers is that the attention computation scales quadratically with length of sequence. 
Thus our model becomes inefficient and sequences will be pushed outside the context window quite quickly.
To solve this issue tokenisation happens at token level using something called byte-pair encoding algorithm.

# Byte-Pair Encoding
Thus, tokenisation happens at chunk levels.
[Show an examples of some text that can be tokenized]

These chunks are learnt from the training data using an algorithm know as byte-pair encoding. 

## Simple BPE Algorithm
[write an algorithmic bpe training algorithm]

[explain how it works and what are its advantages]

This simple algorithm was used to build minimum BPE (minBPE) by karpathy. 
This is perfectly fine algorithm to use if you plan to tokenize texts in the order of mega-bytes.
But we know that to train our model we need internet scale data, and this naive algorithm is actually not well equipped at all. 
We need to optimize the shit out of it. 

So lets get started!!
