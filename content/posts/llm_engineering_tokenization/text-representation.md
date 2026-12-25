---
title: "Text representation for LLMs"
---
## How to represent text on computers?
Before we get into tokenisation, let's take a small step back and understand how text is represented inside a computer.

At the end of the day, computers work with 0s & 1s.

Unless you're a mad Russian scientist from the Cold War era reading this on an analogu computer, with your sine and cosine signals, or some punk in the 22nd century reading this on a quantum computer with your qubits, when I say computers, I'm referring to plebeians like myself who are still stuck with digital computers and binary digits.

Computers dont inherently understand letters, words, sentences, or even the difference between English and Japanese. 
All they understand is sequences of bits (0s and 1s).
So, if we want a computer to work with natural language, we first need a way to represent text using numbers.

One straightforward approach would be to assign every character a unique numerical identifier and represent a piece of text as a sequence of these identifiers.
For example, we could assign the letter A the number 1, B the number 2, and so on.
A piece of text could then simply be represented as a sequence of numbers.

And for the most part, this is exactly what we do.

Of course, this approach gets considerably more complicated when we consider the sheer diversity of human languages. 
But at its core, the idea remains the same.
We need a standardised way of representing characters across different scripts, including Latin, Devanagari, Arabic, Chinese, Japanese, and thousands of others.
We also need to account for punctuation, mathematical symbols, and even emojis.

More importantly, everyone needs to agree on these identifiers. 
Otherwise, the same sequence of numbers could mean entirely different things on different computers.

This is precisely the problem that Unicode aims to solve.

Unicode is a universal character standard maintained by the [Unicode Consortium](https://home.unicode.org/).
It provides a standardised mapping between characters and numerical identifiers, called _code points_.
Every encoded character has its own code point, ensuring that different systems can consistently interpret the same text.

The standard has grown considerably over the years.
As of [Unicode 18.0](https://www.unicode.org/charts/PDF/Unicode-18.0/), released in September 2026, it contains 172,808 graphic and format characters.

## Unicode code points and UTF-8 encoding

So, what do these code points actually look like?

A Unicode code point is conventionally written as U+ followed by a hexadecimal number. For example:
| Character | Unicode code point |
|-----------|--------------------|
| `A`       | `U+0041`           |
| `a`       | `U+0061`           |
| `0`       | `U+0030`           |
| `अ`       | `U+0905`           |
| `你`      | `U+4F60`           |
| `😀`      | `U+1F600`          |

Essentially, each code point identifies a character (or a component of a character), irrespective of the language or script it belongs to.

At this point, we have solved one part of our problem. 
We now have a standardised way of identifying characters across different languages.
But there is still something missing.

Remember, computers ultimately store and process sequences of bits.
Having a numerical identifier for each character is not quite enough.
We also need a way to convert these numerical identifiers into sequences of bytes that can be stored in memory, written to files, or transmitted over a network.

This is where character encoding comes into the picture.

A character encoding defines how Unicode code points are represented as sequences of bytes.
There are several ways to do this, the most common ones being UTF-8, UTF-16, and UTF-32.

The best way to think about these is as transformation functions that take a code point and produce a sequence of bytes.
In the case of UTF-8, depending on the code point, this sequence can be anywhere between one and four bytes long.

If you're interested in the details of how this transformation works, you can read more about it [here](https://en.wikipedia.org/wiki/UTF-8).

And if you're wondering why we choose UTF-8 over UTF-16 or UTF-32, you can read more about that [here](https://stackoverflow.com/questions/1712227/what-is-the-difference-between-utf-8-and-utf-16).

And if you're still interested, curious, or somehow unsatiated, what is wrong with you?
Do you really find text encoding interesting?
Get a job, go touch some grass, nerd, and stop reading this article.

Anyway, we now have a complete path from human-readable text to something a computer can store and process.

And to summarise, we've gone from:
```
Text → Unicode code points → UTF-8 bytes
```

## Can we use UTF-8 bytes as input to our models?
Yes and No.

In principle, we could use individual bytes as input tokens to our model.
After all, we have already established that any piece of text can be represented as a sequence of UTF-8 bytes.
So why not just feed those bytes directly into our model?

Well, there's a catch.

Since we're working with Transformer models, the computational cost of self-attention scales quadratically with the sequence length. 
If we use individual bytes as tokens, our sequences can become considerably longer than they would be.
In the worst case, a single character could be represented by up to four bytes, which means that a sequence of text could be up to four times longer.
This means significantly more expensive attention computations, making this approach prohibitively expensive for longer sequences.

But here's the thing. Natural language isn't just some arbitrary sequence of bytes.
It has a lot of statistical regularity.
Certain sequences of bytes occur far more frequently than others, and these patterns tend to repeat across different pieces of text.

For instance, think about how frequently we encounter sequences like the, `ing`, or `tion` in English text.
It seems rather wasteful to treat every occurrence of these sequences as completely independent bytes when we could instead represent them using a single reusable unit.

What if we could identify the most frequently occurring sequences and treat them as individual units?

This would allow us to represent text using fewer units, resulting in shorter sequences for our Transformer models to process.
At the same time, we wouldn't have to give up the flexibility of representing arbitrary text, since we could always fall back to the underlying bytes.

And this is the central idea behind subword-tokenisation, also-referred-to-simply-as tokenisation.

Instead of treating individual bytes as tokens, we learn a collection of frequently occurring sequences of bytes and use these as our basic units of representation. 
These units, which we call subwords, can then be combined to represent arbitrary text.

The interesting question, of course, is how do we decide which sequences of bytes are worth grouping together?

And that's precisely what we're going to explore next.
