---
title: "Byte Pair Encoding"
---
## Toy Example
We've established that we want to group frequently occurring sequences of bytes into reusable units.
But how exactly do we go about doing this?

One way to approach this problem is through an algorithm called Byte Pair Encoding (BPE).

The idea is surprisingly simple.
We start with individual bytes and iteratively merge the most frequently occurring adjacent pair of tokens.
We repeat this process until we've reached a predefined number of merges.

Rather than throwing a bunch of pseudocode at you right away, let's see how this works through a small example.

{{< bpedemo >}}

From the demo above, we can see that initially every character is treated as an individual token.
Since we're using an ASCII-only example, each character also corresponds to exactly one UTF-8 byte.
This gives us an initial sequence of 76 tokens.

Now, look at the adjacent pairs of tokens. Some pairs occur much more frequently than others. For instance, the pair `k` followed by `e` appears several times throughout the text.

What if we could replace every occurrence of this pair with a single new token?

That's exactly what BPE does.

Press Next in the demonstration and watch what happens.
The selected pair is merged into a new token, and every occurrence of that pair is replaced throughout the text. 
Notice how the total number of tokens decreases as a result.

But we're not done yet!

After each merge, we recount the frequencies of adjacent pairs in the updated sequence.
This is important because merging one pair can create new adjacent pairs that weren't present before.
We then select the most frequent pair again and repeat the process.

Go ahead and press Next a few more times.
You'll notice that the sequence gradually becomes more compact as frequently occurring patterns are merged into larger tokens.

This is the central idea behind Byte Pair Encoding.
Starting with individual bytes, we iteratively merge the most frequent adjacent pair until we reach a stopping criterion.

In our example, we started with 76 tokens and ended up with just 30 after 15 merges.
That's quite a reduction, considering we haven't actually changed the text we're representing!

Of course, this is just a toy example.
When training an actual tokenizer, we perform these merges over a much larger text corpus, learning a vocabulary of reusable tokens that can then be used to encode and decode previously unseen text.

## GPT-2 Tokeniser

We've now seen how BPE learns to construct a vocabulary by repeatedly merging frequently occurring pairs.
But what does this look like when we use a tokeniser trained on an actual text corpus?

Let's take GPT-2 as an example.
GPT-2 uses a variant of BPE called byte-level BPE, where the initial vocabulary consists of individual bytes rather than characters. 
The merges are learned from a large text corpus and are then fixed when we use the tokeniser.

Let's take a look at this in action.
Feel free to type anything into the box below and see how GPT-2's tokeniser breaks it down.

{{< tokeniser >}}

Tokenisation has some rather interesting idiosyncrasies, and the best way to appreciate them is to play around with a tokenizer yourself.
Here are a few things worth experimenting with:
- **Whitespace:** Try `world` and `hello world`. Notice how spaces can be part of tokens themselves.
- **Capitalisation:** Try `hello` and `HELLO`. Eventhough these are the same word, they can have different tokenisations. 
- **Common vs. Uncommon words:** Try `information` and `reformation`. Notice how `information` is represented by a single token while `reformation` is broken into smaller chunks.
- **Numbers:** Try `123456789`, `123 456 789`, and `20261214`. Numbers can be split into rather unintuitive chunks.
- **Emojis:** Try `👋`, `😊`, and `🚀`. A single visually identifiable emoji can sometimes be represented by multiple tokens.
- **Token Boundaries:** If you are keen-eyed, you might also notice that as you finish typing a word, some of its previously seperate chunks merge into a single token.
