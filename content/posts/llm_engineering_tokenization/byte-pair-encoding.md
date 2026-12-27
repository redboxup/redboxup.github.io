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

This is the algorithm for byte-pair encoding
<div class="algo">
  <p class="algo-title"><span><b>Algorithm 1</b> $\operatorname{TrainBPE}(T, V, S, R)$</span></p>
  <p class="algo-io"><b>Input:</b> a text corpus $T$, a vocabulary size $V$, special tokens $S$, a pretokenisation regex $R$<br>
  <b>Output:</b> a vocabulary $\mathcal{V}$ and an ordered list of merges $M$</p>
  <ol>
    <li><span>$\mathcal{V} \leftarrow \{\, i \mapsto \text{byte } i : 0 \le i \le 255 \,\}$</span><span class="why">the 256 single bytes</span></li>
    <li><span>add each token in $S$ to $\mathcal{V}$, at the last ids</span><span class="why">never merged</span></li>
    <li><span>$M \leftarrow [\,]$</span></li>
    <li><span>$D \leftarrow \operatorname{Pretokenise}(T, S, R)$</span><span class="why">words, with weights</span></li>
    <li><span>$C \leftarrow \operatorname{CountPairs}(D)$</span><span class="why">pair statistics</span></li>
    <li><span><b>for</b> $k = 0, \dots, V - 257 - |S|$ <b>do</b></span></li>
    <li class="in"><span>$(a, b) \leftarrow \operatorname{MaxPair}(C)$</span><span class="why">the most frequent pair</span></li>
    <li class="in"><span>$\mathcal{V}[256 + k] \leftarrow ab$</span><span class="why">$ab$: the two joined</span></li>
    <li class="in"><span>append $(a, b)$ to $M$</span></li>
    <li class="in"><span>$D, C \leftarrow \operatorname{Merge}(D, C, (a, b))$</span><span class="why">$a, b$ becomes $ab$</span></li>
    <li><span><b>return</b> $\mathcal{V}, M$</span></li>
  </ol>
</div>
