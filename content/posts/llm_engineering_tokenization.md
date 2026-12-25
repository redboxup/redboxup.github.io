---
title: "LLM101: Tokenisation"
date: 2026-12-25
blurb: "One tokenisation to rule them all"
math: true
draft: false
---
## Introduction

I am not going to lie, guys, I don't like tokenisation.

I've always been happy abstracting away the process of tokenisation, and to be very honest, this first topic might just be the make-or-break point for this entire series.
If I can power through my lack of enthusiasm for this topic, there's a pretty good chance I'll see this project through to the very end.

From my general lethargy towards tokenisation, you might think that I don't find the process itself particularly interesting (which you would be right to conclude).
But don't mistake my lack of interest in understanding tokenisation, to imply that process itself is unimportant.

On the contrary, tokenisation is a fundamental part of language modelling, and the way we approach it can have a significant impact on how well our models work.

There has been quite a bit of research into alternative approaches that try to do away with tokenisation altogether. 
But so far (unfortunately), tokenisation remains one of the most important steps in training language models and is still used by all frontier models.
So, like it or not, we're stuck with it for the time being.

Anway, enough talking about how much I dislike it.
Let's first quickly talk about what tokenisation is and why we need to do it!!

## Text representation for LLMs

### How to represent text on computers?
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

### Unicode code points and UTF-8 encoding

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

### Can we use UTF-8 bytes as input to our models?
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

## Byte Pair Encoding

### Toy Example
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

### GPT-2 Tokeniser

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


## Scaling BPE to Large Text Corpora

here we will motivate the real-core of what I started.

### BPE implementation

[No need to give example walkthrough, a high level description with maybe a citation to someoone who can explain it better.]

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

### Minimal BPE implementation
Lets start with training bare minimum bpe algorithm that can work on a simple text sequence.
encode and decode will be optimised at the end.

$D$ is a list of entries $D[d] = (w_d, n_d)$: a word $w_d$, written as a sequence of tokens, and its weight $n_d$. $C$ holds the pair counts $c$, where $c[x, y]$ is the total weight of places where token $x$ is directly followed by token $y$. This box is the same for all five versions. Only the four steps it calls change.

<p class="algo-code">In the code: <code>run_train_bpe</code> in each of the five files.</p>

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 2</b> $\operatorname{Pretokenise}(T, S, R)$</span></p>
  <ol>
    <li><span>$(T_1, \dots, T_m) \leftarrow \operatorname{Split}(T, S)$</span><span class="why">cut at every special token</span></li>
    <li><span>$P \leftarrow [\, \operatorname{bytes}(w) : w \in \operatorname{FindAll}(R, T_j) \,]_{j=1}^{m}$</span><span class="why">every match</span></li>
    <li><span>$D \leftarrow [\, (p, 1) : p \in P \,]$</span><span class="why">one entry per occurrence</span></li>
    <li><span><b>return</b> $D$</span></li>
  </ol>
</div>

$\operatorname{bytes}(w)$ is $w$ in UTF-8, one token per byte. Every weight is 1 for now. Weights start to matter in Algorithm 2b.

<p class="algo-code">In the code: the pretokenisation lines of <code>run_train_bpe</code> in <code>minbpe.py</code>.</p>

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 3</b> $\operatorname{CountPairs}(D)$</span></p>
  <ol>
    <li><span>$c[x, y] \leftarrow 0$ for every pair $(x, y)$</span></li>
    <li><span><b>for</b> $d = 1, \dots, |D|$ <b>do</b></span></li>
    <li class="in"><span><b>for each</b> adjacent pair $(x, y)$ in $w_d$ <b>do</b></span><span class="why">a repeat counts again</span></li>
    <li class="in2"><span>$c[x, y] \leftarrow c[x, y] + n_d$</span></li>
    <li><span><b>return</b> $C = c$</span></li>
  </ol>
</div>

<p class="algo-code">In the code: <code>get_pair_counts</code>.</p>

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 4</b> $\operatorname{MaxPair}(C)$</span></p>
  <ol>
    <li><span><b>return</b> $\arg\max_{(x, y)}\, c[x, y]$</span><span class="why">ties: the larger pair</span></li>
  </ol>
</div>

<p class="algo-code">In the code: the <code>max(…)</code> call in <code>run_train_bpe</code>.</p>

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 5</b> $\operatorname{Merge}(D, C, (a, b))$</span></p>
  <ol>
    <li><span><b>for</b> $d = 1, \dots, |D|$ <b>do</b></span><span class="why">every entry</span></li>
    <li class="in"><span>$w_d \leftarrow \operatorname{Replace}(w_d, a, b)$</span></li>
    <li><span>$C \leftarrow \operatorname{CountPairs}(D)$</span><span class="why">recount from scratch</span></li>
    <li><span><b>return</b> $D, C$</span></li>
  </ol>
</div>

$\operatorname{Replace}(w, a, b)$ scans $w$ left to right and replaces each non-overlapping $a, b$ with $ab$. So with $a = b = x$, the word $(x, x, x)$ becomes $(xx, x)$.

<p class="algo-code">In the code: <code>merge</code>, then <code>get_pair_counts</code> at the top of the next pass.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(Kn)$ time · $O(n)$ memory</span></summary>

**Symbols.** $n$ is the corpus size in bytes, $K$ the number of merges, and $p$ the number of distinct pairs, at most $n$.

| Step | Runs | Time per run | Memory |
| --- | --- | --- | --- |
| Pretokenise | once | $O(n)$ | $O(n)$ |
| CountPairs | $K + 1$ times | $O(n)$ | $O(p)$ |
| MaxPair | $K$ times | $O(p)$ | none |
| Merge, apart from its recount | $K$ times | $O(n)$ | $O(n)$ |

**Time: $O(Kn)$.** The rows add up to $O(n + Kn + Kp)$, and $p \le n$. Every merge reads the whole corpus twice, once to replace and once to recount, and nothing carries over from one merge to the next.

**Memory: $O(n)$, with a large constant.** Every byte is its own entry in a Python list, which costs about 27 bytes of memory per byte of text (measured on a 5 MB TinyStories sample). In `minbpe.py`, `merge` builds the new lists while the old ones still exist, and the text stays loaded, so the peak is a little over twice that.

**Measured.** Merge time grows in step with the corpus: 6.6 min for 2 MiB of OpenWebText, 26 min for 8 MiB. Peak memory is about 60 bytes per byte of text: 491 MiB for 8 MiB, 7.6 GiB for 128 MiB.

</details>

This simple algorithm was used to build minimum BPE (minBPE) by karpathy. 
This is perfectly fine algorithm to use if you plan to tokenize texts in the order of mega-bytes.

Now lets set the following target for ourself
1) Train tiny stories text no gpu in less than 30 mins and less than 30 gb memory
2) Train open webtext no gpu in less than 12 hours and less than 100 gb memory

lets incremementally keep optimising untill we hit goals.
Lets first theoretically set down the asymptotic notation on memory and flops. 

<!-- <figure class="algo-map">
  <table>
    <thead><tr><th>Version</th><th>Pretokenise</th><th>CountPairs</th><th>MaxPair</th><th>Merge</th></tr></thead>
    <tbody>
      <tr><td>minbpe</td><td><span class="chip">2</span></td><td><span class="chip">3</span></td><td><span class="chip">4</span></td><td><span class="chip">5</span></td></tr>
      <tr><td>frequencybpe</td><td><span class="chip">2b</span></td><td><span class="same">—</span></td><td><span class="same">—</span></td><td><span class="same">—</span></td></tr>
      <tr><td>parallelbpe</td><td><span class="chip">2c</span></td><td><span class="same">—</span></td><td><span class="same">—</span></td><td><span class="same">—</span></td></tr>
      <tr><td>incrementalbpe</td><td><span class="same">—</span></td><td><span class="chip">3b</span></td><td><span class="same">—</span></td><td><span class="chip">5b</span></td></tr>
      <tr><td>optimalbpe</td><td><span class="same">—</span></td><td><span class="chip">3c</span></td><td><span class="chip">4b</span></td><td><span class="chip">5c</span></td></tr>
    </tbody>
  </table>
  <figcaption>A dash means the same box as the row above. Algorithm 1, the main loop, is the same in every row.</figcaption>
</figure> -->

### Frequency BPE

[Idea: most words repeat. Store each distinct word once, with its count. Only `Pretokenise` changes.]

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 2b</b> $\operatorname{Pretokenise}(T, S, R)$, counting repeats</span><span class="rep">replaces Algorithm 2</span></p>
  <ol>
    <li><span>$(T_1, \dots, T_m) \leftarrow \operatorname{Split}(T, S)$</span><span class="why">cut at every special token</span></li>
    <li><span>$P \leftarrow [\, \operatorname{bytes}(w) : w \in \operatorname{FindAll}(R, T_j) \,]_{j=1}^{m}$</span><span class="why">every match</span></li>
    <li class="new"><span>$D \leftarrow \operatorname{Count}(P)$</span><span class="why">each distinct word once</span></li>
    <li><span><b>return</b> $D$</span></li>
  </ol>
</div>

$\operatorname{Count}(P)$ gives each distinct word once, with the number of times it occurs as its weight. Algorithms 3, 4 and 5 don’t change. They already loop over entries and use the weights, so each now takes one step per distinct word instead of one per occurrence. $P$ still holds every occurrence for a moment, so peak memory doesn’t fall yet.

<p class="algo-code">In the code: <code>Counter(pretoken_bytes)</code> in <code>frequencybpe.py</code>.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(n + KL)$ time · $O(n)$ memory</span></summary>

**Symbols.** $L$ is the total length, in tokens, of the distinct words, so $p \le L \le n$. $n$ and $K$ as before.

| Step | Runs | Time per run | Memory |
| --- | --- | --- | --- |
| Pretokenise | once | $O(n)$ | $O(n)$ for $P$, then $O(L)$ |
| CountPairs | $K + 1$ times | $O(L)$ | $O(p)$ |
| MaxPair | $K$ times | $O(p)$ | none |
| Merge, apart from its recount | $K$ times | $O(L)$ | $O(L)$ |

**Time: $O(n + KL)$.** The text is read once. After that, every merge costs $L$ instead of $n$. On the 5 MB TinyStories sample, 1.26 million word occurrences are only 8,126 distinct words, and $n$ is 95 times $L$. The ratio grows with the corpus, because a bigger corpus mostly repeats words it already has.

**Memory: still $O(n)$.** $P$ holds every occurrence before $\operatorname{Count}$ runs. In `frequencybpe.py`, $P$ and the text also stay referenced until training ends, so they are never freed.

**Measured.** The merge phase takes 34.5 s for 2 MiB, 87.7 s for 8 MiB, 3.8 min for 32 MiB and 9.4 min for 128 MiB: about 2.5 times longer for each 4 times more text. Peak memory still grows in step with the corpus, at about 25 bytes per byte of text: 3.3 GiB for 128 MiB, 50.4 GiB for 2 GiB.

</details>

### Parallel BPE

[Idea: count words in parallel, chunk by chunk, without loading the whole file. Only `Pretokenise` changes again, and it reuses Algorithm 2b for each chunk.]

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 2c</b> $\operatorname{Pretokenise}(T, S, R)$, in parallel</span><span class="rep">replaces Algorithm 2b</span></p>
  <ol>
    <li><span>$(T^{(1)}, \dots, T^{(q)}) \leftarrow \operatorname{Chunk}(T, q)$</span><span class="why">cuts at <code>&lt;|endoftext|&gt;</code></span></li>
    <li><span><b>for</b> $j = 1, \dots, q$, in parallel, <b>do</b></span></li>
    <li class="in"><span>$D_j \leftarrow$ Algorithm 2b on $T^{(j)}$</span><span class="why">one worker per chunk</span></li>
    <li><span>$D \leftarrow D_1 + \dots + D_q$</span><span class="why">add weights of equal words</span></li>
    <li><span><b>return</b> $D$</span></li>
  </ol>
</div>

$\operatorname{Chunk}$ splits the file into $q$ pieces of about equal size, then moves each cut forward to the next `<|endoftext|>`, so no word is split across two chunks. Each worker reads its own chunk from disk. The main process never holds the whole text, only the counts. $q$ and the number of workers are settings.

<p class="algo-code">In the code: <code>find_chunk_boundaries</code>, <code>process_chunk</code> and <code>parallel_process_chunks</code> in <code>chunking.py</code>.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(n/W + KL)$ time · $O(Wn/q + L)$ memory</span></summary>

**Symbols.** $W$ is the number of workers and $q$ the number of chunks, with $q \ge W$. $n$, $K$ and $L$ as before.

| Step | Runs | Time per run | Memory |
| --- | --- | --- | --- |
| Pretokenise one chunk | $q$ times, $W$ at once | $O(n/q)$ | $O(n/q)$ per worker |
| Add up the chunk counts | once | $O(qL)$ at most | $O(L)$ |
| The merge loop | as in frequencybpe | $O(KL)$ | $O(L)$ |

**Time.** Workers take chunks $W$ at a time, so pretokenising takes $\lceil q/W \rceil$ rounds of $O(n/q)$ each, which is $O(n/W)$ when $W$ divides $q$. With 36 chunks, 16 workers need three rounds and 18 need two, which is why 18 workers beat 16 in the workers figures. The merge loop is unchanged and runs on one core, so it caps the speed-up: for 2 GiB, pretokenising took 57.6 s and the merges 60 min.

**Memory.** The main process never loads the text. It holds only $D$. The peak is in the workers: each holds its chunk about three times over, as the raw bytes, the decoded string and the pieces after the split. Python also stores a string at 1, 2 or 4 bytes per character, set by its widest character, so a single emoji makes a decoded chunk four times its size in bytes.

**Measured.** The peak is 53.7 GiB for 8 GiB, with 16 workers and 512 MiB chunks: about 7 bytes per byte of the chunks in progress. That is an upper bound, since memory shared between workers is counted once per worker. The runs used more chunks for bigger files, which kept each chunk near 512 MiB, so the peak hardly grew after that: 55.0 GiB for the full 11.9 GB file.

</details>

### Incremental BPE

[Idea: after a merge, update only the words that contained the pair. `CountPairs` gains an index from each pair to the words that contain it, and `Merge` uses it.]

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 3b</b> $\operatorname{CountPairs}(D)$, with an index</span><span class="rep">replaces Algorithm 3</span></p>
  <ol>
    <li class="new"><span>$c[x, y] \leftarrow 0$ and $I[x, y] \leftarrow \varnothing$ for every pair $(x, y)$</span></li>
    <li><span><b>for</b> $d = 1, \dots, |D|$ <b>do</b></span></li>
    <li class="in"><span><b>for each</b> adjacent pair $(x, y)$ in $w_d$ <b>do</b></span><span class="why">a repeat counts again</span></li>
    <li class="in2"><span>$c[x, y] \leftarrow c[x, y] + n_d$</span></li>
    <li class="in2 new"><span>add $d$ to $I[x, y]$</span><span class="why">entries that contain $(x, y)$</span></li>
    <li class="new"><span><b>return</b> $C = (c, I)$</span></li>
  </ol>
</div>

Lines 3–5 are what “add $d$’s pairs to $c$ and $I$” means in Algorithm 5b. Removing them is the same with $-n_d$, taking $d$ out of $I[x, y]$.

<p class="algo-code">In the code: <code>IncrementalPairCounter._build_index</code> and <code>_add_word</code> in <code>counters.py</code>.</p>

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 5b</b> $\operatorname{Merge}(D, C, (a, b))$, updating in place</span><span class="rep">replaces Algorithm 5</span></p>
  <ol>
    <li class="new"><span>$A \leftarrow I[a, b]$</span><span class="why">a copy: the loop changes $I$</span></li>
    <li class="new"><span><b>for each</b> $d \in A$ <b>do</b></span><span class="why">only words containing $a, b$</span></li>
    <li class="in new"><span>remove $d$’s pairs from $c$ and $I$</span><span class="why">its old pairs</span></li>
    <li class="in"><span>$w_d \leftarrow \operatorname{Replace}(w_d, a, b)$</span></li>
    <li class="in new"><span>add $d$’s pairs to $c$ and $I$</span><span class="why">its new pairs</span></li>
    <li><span><b>return</b> $D, C$</span></li>
  </ol>
</div>

A word’s pairs change only if the word contains $a, b$, so every other count is already right and the recount in Algorithm 5 is gone. $\operatorname{MaxPair}$ is still Algorithm 4: a scan of every pair, on every merge.

<p class="algo-code">In the code: <code>IncrementalPairCounter.merge</code>. It removes, replaces and re-adds in three passes over $A$ rather than one. The result is the same.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(n/W + L + \sum_k a_k + Kp)$ time · $O(L + p)$ memory</span></summary>

**Symbols.** $a_k$ is the total length, in tokens, of the distinct words that contain the pair merged at step $k$. The rest as before.

| Step | Runs | Time per run | Memory |
| --- | --- | --- | --- |
| Pretokenise | once | as in parallelbpe | as in parallelbpe |
| CountPairs | once | $O(L)$ | $O(L)$ for $I$, $O(p)$ for $c$ |
| MaxPair | $K$ times | $O(p)$ | none |
| Merge | $K$ times | $O(a_k)$ | none extra |

**Time.** $\operatorname{Merge}$ now costs only the words it touches, and there are few of them. On the 5 MB TinyStories sample with 743 merges, $\sum_k a_k$ is 0.4% of $KL$, the merge work frequencybpe does. What is left is $Kp$, the scan in $\operatorname{MaxPair}$. On the same sample the scan is 22 times the merge work after 743 merges, and 241 times after 9,743: $a_k$ shrinks as the merged pairs get rarer, while $p$ stays in the thousands.

**Memory: $O(L + p)$.** $I$ stores each word once for every distinct pair in it, so it is no bigger than $L$. But it is one Python set per pair, which costs far more than the numbers it holds. The measured peak is still set by pretokenising, as in parallelbpe.

**Measured.** For 2 GiB of OpenWebText the merge phase takes 1.8 min, against 60 min for parallelbpe. The scan shows as the vocabulary grows: on TinyStories the merges take 2.42 s for a vocabulary of 1,000 and 37.5 s for 10,000; on OpenWebText, 5.9 min for 1,000 and 4.2 h for 32,000.

</details>

### Optimal BPE

[Idea: find the top pair with a heap instead of scanning every pair. `MaxPair` is new; `CountPairs` and `Merge` each gain a few lines to build and keep the heap.]

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 3c</b> $\operatorname{CountPairs}(D)$, with a heap</span><span class="rep">replaces Algorithm 3b</span></p>
  <ol>
    <li><span>$(c, I) \leftarrow$ Algorithm 3b on $D$</span></li>
    <li class="new"><span>$H \leftarrow$ a max-heap of every $(c[x, y], (x, y))$</span><span class="why">ties: the larger pair</span></li>
    <li class="new"><span><b>return</b> $C = (c, I, H)$</span></li>
  </ol>
</div>

<p class="algo-code">In the code: <code>HeapPairCounter.__init__</code> and <code>_rebuild_heap</code>.</p>

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 4b</b> $\operatorname{MaxPair}(C)$, from the heap</span><span class="rep">replaces Algorithm 4</span></p>
  <ol>
    <li><span><b>loop</b></span></li>
    <li class="in"><span>$(\hat{c}, (x, y)) \leftarrow$ the top of $H$</span><span class="why">$\hat{c}$: the count it was pushed with</span></li>
    <li class="in"><span><b>if</b> $c[x, y] = \hat{c}$ <b>then return</b> $(x, y)$</span><span class="why">up to date, so the maximum</span></li>
    <li class="in"><span><b>else if</b> $c[x, y] = 0$ <b>then</b> pop the top of $H$</span><span class="why">the pair is gone</span></li>
    <li class="in"><span><b>else</b> replace the top with $(c[x, y], (x, y))$</span><span class="why">its count fell</span></li>
  </ol>
</div>

This relies on one rule, which Algorithm 5c keeps: every pair with $c[x, y] > 0$ has an entry in $H$ whose count is at least $c[x, y]$. The top entry has the largest stored count $\hat{c}$. If it is up to date, every other pair’s count is at most its own stored count, which is at most $\hat{c}$. So $(x, y)$ is the maximum, and ties go the right way because $H$ breaks them by the larger pair.

<p class="algo-code">In the code: <code>HeapPairCounter.get_maxfreq_pair</code>.</p>

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 5c</b> $\operatorname{Merge}(D, C, (a, b))$, keeping the heap</span><span class="rep">replaces Algorithm 5b</span></p>
  <ol>
    <li><span>$D, (c, I) \leftarrow$ Algorithm 5b on $D, (c, I), (a, b)$</span></li>
    <li class="new"><span><b>for each</b> pair $(x, y)$ whose count rose in line 1 <b>do</b></span></li>
    <li class="in new"><span>push $(c[x, y], (x, y))$ onto $H$</span><span class="why">keeps the rule</span></li>
    <li class="new"><span><b>if</b> $|H| \gt 2\,|c| + 10^4$ <b>then</b> rebuild $H$ from $c$</span><span class="why">clears old entries</span></li>
    <li><span><b>return</b> $D, C$</span></li>
  </ol>
</div>

A pair whose count fell or stayed the same keeps its old entry. That entry is now too high or exact, which the rule allows, and Algorithm 4b fixes it if it reaches the top. Only pairs whose count rose need a new entry, and those are mostly pairs that contain the new token $ab$. $|c|$ is the number of pairs with a count above zero.

<p class="algo-code">In the code: <code>HeapPairCounter.merge</code>, with the counts before the merge recorded in <code>_add_word</code> and <code>_remove_word</code>.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(n/W + L + \sum_k a_k \log p)$ time in practice · $O(L + p)$ memory</span></summary>

**Symbols.** $h$ is the number of entries in $H$. The rest as before.

| Step | Runs | Time per run | Memory |
| --- | --- | --- | --- |
| CountPairs | once | $O(L + p)$ | $O(L + p)$ |
| MaxPair | $K$ times | $O(\log h)$ per pass of its loop | none |
| Merge | $K$ times | $O(a_k \log h)$ | $O(1)$ per push |

**Time.** A merge pushes one entry for each pair whose count rose. Those pairs all lie in the words it touched, so there are at most $a_k$ pushes. A rebuild costs $O(h)$, but it only runs once more than half of $H$ is stale, and it throws that half away. Each entry thrown away was pushed once, so a rebuild adds $O(1)$ per push. Each pass of the loop in Algorithm 4b returns, removes an entry, or corrects an entry whose count fell. Removals can't outnumber pushes. Corrections have no tidy worst-case bound, but they are rare: on the 5 MB sample, 1.5 per merge over 743 merges and 0.4 per merge over 9,743. Since $h$ stays below about $2p + 10^4$, $\log h$ is $O(\log p)$, and the $Kp$ scan is gone.

**Memory: $O(L + p)$.** $H$ adds at most about $2p + 10^4$ entries.

**Measured.** For a vocabulary of 10,000 on TinyStories the merges take 2.50 s, against 37.5 s for incrementalbpe. For 32,000 on OpenWebText they take 13 min, against 4.2 h. Up to a vocabulary of 2,000 on OpenWebText the heap is slightly slower: there, keeping it costs more than the scans it saves.

**The old heap.** It pushed a new entry after every change to a count, not only after a rise. The bound is the same, but it made millions of short-lived entries, and allocating them kept setting off full garbage collections over the whole index, as the comment in `counters.py` describes. Same big-O, 9 to 14 times slower from 32 MiB up.

</details>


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
