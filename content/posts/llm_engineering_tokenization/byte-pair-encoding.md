---
title: "Byte Pair Encoding"
math: true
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
When training an actual tokeniser, we perform these merges over a much larger text corpus, learning a vocabulary of reusable tokens that can then be used to encode and decode previously unseen text.

## GPT-2 Tokeniser

In our toy example, we started with individual bytes and progressively merged frequently occurring pairs to create new tokens.

Each time we perform a merge, we introduce a new token into our collection of available tokens. This collection is what we call a _vocabulary_.

A vocabulary is essentially a lookup table that maps each token to a unique integer ID. These IDs are what we ultimately use to represent text as a sequence of numbers that can be fed into a language model.

For example, let's take GPT-2's tokeniser.
It uses byte-level BPE and has a vocabulary of 50,257 tokens. Here's how this vocabulary is constructed.

We start with 256 individual byte values, each assigned a unique ID corresponding to its byte value (IDs 0-255).
Every time BPE merges a pair of existing tokens, the resulting new token is assigned the next available ID.
After 50,000 merges, we have introduced 50,000 additional tokens (IDs 256-50,255).
Finally, we reserve an additional ID for the special token `<|endoftext|>`, which GPT-2 uses to mark document boundaries.
This gives us a vocabulary of 50,257 entries, with IDs ranging from 0 to 50,256.

So, what does this look like in practice?

Feel free to type anything into the box below and see how GPT-2's tokeniser breaks it down.

{{< tokeniser >}}

Tokenisation has some rather interesting idiosyncrasies, and the best way to appreciate them is to play around with a tokeniser yourself.
Here are a few things worth experimenting with:
- **Whitespace:** Try `world` and `hello world`. Notice how spaces can be part of tokens themselves.
- **Capitalisation:** Try `hello` and `HELLO`. Eventhough these are the same word, they can have different tokenisations. 
- **Common vs. Uncommon words:** Try `information` and `reformation`. Notice how `information` is represented by a single token while `reformation` is broken into smaller chunks.
- **Numbers:** Try `123456789`, `123 456 789`, and `20261214`. Numbers can be split into rather unintuitive chunks.
- **Emojis:** Try `👋`, `😊`, and `🚀`. A single visually identifiable emoji can sometimes be represented by multiple tokens.
- **Token Boundaries:** If you are keen-eyed, you might also notice that as you finish typing a word, some of its previously seperate chunks merge into a single token.

One thing worth keeping in mind is that these token boundaries aren't arbitrary. 
They are a consequence of the vocabulary learned during BPE training, along with the tokeniser's pre-tokenisation rules.

What is pre-tokenisation, you ask?
Great question, nerd.
You must have been real popular in school, huh?
I will answer that in the next section.
For now, just think of it as a preprocessing step to tokenisation. That's why it's called _pre_-tokenisation.

Anyway, hopefully, by now, I've given you an intuitive feel for what training a BPE tokeniser looks like and how the resulting tokeniser can break text down into tokens.

Now, let's get down to the brass tacks and discuss the actual algorithm in detail.

## Pseudocode

This is the algorithm for byte-pair encoding.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 1</b> $\operatorname{TrainBPE}(T, V, R)$</span></p>
  <p class="algo-io"><b>Input:</b> a text corpus $T$, a vocabulary size $V$, a pretokenisation regex $R$<br>
  <b>Output:</b> a vocabulary $\mathcal{V}$ and an ordered list of merges $M$</p>
  <ol>
    <li><span>$\mathcal{V} \leftarrow \{\, i \mapsto \text{byte}(i) : 0 \le i \lt 256 \,\}$</span><span class="why">initialise vocabulary</span></li>
    <li><span>$M \leftarrow [\,]$</span></li>
    <li><span>$D \leftarrow \operatorname{Pretokenise}(T, R)$</span></li>
    <li><span><b>for</b> $k = 0, \dots, V - 257$ <b>do</b></span></li>
    <li class="in"><span>$C \leftarrow \operatorname{CountPairs}(D)$</span></li>
    <li class="in"><span>$(x, y) \leftarrow \operatorname{MaxPair}(C)$</span></li>
    <li class="in"><span>$D \leftarrow \operatorname{Merge}(D, (x, y))$</span></li>
    <li class="in"><span>$\mathcal{V}[256 + k] \leftarrow xy$</span><span class="why">mint new token for $xy$</span></li>
    <li class="in"><span>append $(x, y)$ to $M$</span></li>
    <li><span><b>return</b> $\mathcal{V}, M$</span></li>
  </ol>
</div>

Now, let us try to iron-out the details.
At a high level, training a BPE tokeniser can be broken down into two phases.

The first is pretokenisation, where we split the input corpus into smaller pieces called *pretokens* using a regular expression (_reg-ex_, for short).

The second is training, where we repeatedly count adjacent token pairs, select the most frequent pair, and merge it to create a new token.

Let's walk through these two phases in a little more detail.

## Pretokenisation

Before we can start counting adjacent pairs, we need to decide which parts of the text BPE is allowed to merge.

This is where pretokenisation comes in.

We use a regular expression to split the input text into smaller pieces called *pretokens*.
These boundaries are important because BPE only considers adjacent pairs within the same pretoken.
It never merges tokens across pretoken boundaries.

For example, consider the sentence:

```text
we'll learn tokenisation!
```

A GPT-2-style pretokenisation regex might split this into:

```text
["we", "'ll", " learn", " tokenisation", "!"]
```

Notice that the contraction has been separated, whitespace is attached to the following word, and punctuation forms its own pretoken.

Importantly, pretokenisation does not remove any information from the original text.
It simply establishes boundaries that constrain which tokens can be merged during training.

This has a couple of useful consequences.
It reduces the number of possible pairs BPE needs to consider and prevents it from learning merges across certain linguistic and formatting boundaries.

Once we've split the corpus into pretokens, we can move on to the actual training process.

## Training

This is where the interesting part begins.

Given our collection of pretokens, we repeatedly perform three operations:

1. Count all adjacent token pairs.
2. Select the most frequently occurring pair.
3. Merge all occurrences of the selected pair into a new token.

We repeat these operations until we've reached our target vocabulary size.

Let's look at each operation individually.

**Counting Adjacent Pairs:** 
We begin by going through every pretoken and counting how frequently each adjacent pair of tokens occurs.

For example, suppose our corpus contains the following pretokens:

```text
["t", "h", "e"]
["t", "h", "e"]
["t", "h", "a", "t"]
```

We can enumerate all adjacent pairs and construct a frequency counter:

```text
("t", "h") : 3
("h", "e") : 2
("h", "a") : 1
("a", "t") : 1
```

Notice that the pair `("t", "h")` occurs three times, while `("h", "e")` occurs twice.
These frequencies tell us which pairs are most common throughout the corpus.

**Selecting the Most Frequent Pair:**
Now that we have our pair counter, selecting the next pair to merge is straightforward.
We simply find the pair with the highest frequency.

From our previous example, this would be:

```text
("t", "h") : 3  ← selected
("h", "e") : 2
("h", "a") : 1
("a", "t") : 1
```

In other words, we select the pair `("t", "h")` because it occurs most frequently throughout the corpus.

If multiple pairs share the same frequency, we need a deterministic tie-breaking rule to decide which one gets selected.

With our pair selected, we're ready to perform the merge.

**Merging the Selected Pair:**
This is the final operation in each iteration.
We go through every pretoken and replace all occurrences of the selected adjacent pair with a new token.
In our example, we've selected `("t", "h")`. We therefore replace every occurrence of this pair with a new token `th`.

Before merging:

```text
["t", "h", "e"]
["t", "h", "e"]
["t", "h", "a", "t"]
```

After merging:

```text
["th", "e"]
["th", "e"]
["th", "a", "t"]
```

We also add the newly created token to our vocabulary and append the corresponding pair to our ordered list of merges.

And that's it! We've completed one iteration of BPE training.

But why do we need to repeat the entire process?

Remember that merging a pair changes the neighbouring tokens.
In our example, merging `t` and `h` creates a new adjacent pair `("th", "e")`, which wasn't present before.

Consequently, the frequencies of adjacent pairs change after every merge.
We therefore need to recount them before selecting the next pair.

We repeat this process until we've reached our desired vocabulary size.

## From a Minimal Implementation to an Optimised One

We've now broken down BPE training into a handful of relatively simple operations. 
Pretokenise the corpus, count adjacent pairs, select the most frequent one, and merge it.

Implementing these operations directly gives us a working BPE trainer.

However, training on a small toy corpus is very different from training on millions or billions of bytes of text.

Our straightforward implementation repeatedly traverses the corpus to count pairs, searches through the pair counter to find the most frequent one, and traverses the corpus again to perform each merge.

As the corpus grows, these operations quickly become expensive.

So, we'll approach the implementation progressively.
We'll first build a minimal implementation that closely follows the pseudocode above.
Then, we'll identify its computational bottlenecks and introduce optimisations to reduce both training time and memory consumption.

If you're someone who enjoys grinding DSA problems, you'll probably find this entire process quite fun.

And I hate you for it.

It's not that I dislike DSA. I'm just not particularly good at it, and seeing people who are makes me painfully insecure.

No offence!

Anyway, let's get started!