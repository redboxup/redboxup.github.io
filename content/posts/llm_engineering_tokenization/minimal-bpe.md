---
title: "Minimal BPE"
math: true
---
We've now understood the BPE training algorithm at a high level.
But we haven't really discussed how expensive each of its operations is.

That's because the actual time and memory requirements depend on how we choose to implement each phase.

Let's start by building the simplest implementation that works. We'll worry about optimising encoding and decoding later.
For now, our focus is entirely on training.

## Pretokenisation
We first split the corpus into individual documents using the `<|endoftext|>` token.
We then apply the pretokenisation regex to each document to obtain a sequence of pretokens. 
Finally, we convert each pretoken into its UTF-8 byte representation.
The resulting dataset is a list of byte sequences, one for each pretoken, which will serve as the input to the BPE training algorithm.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 2</b> $\operatorname{Pretokenise}(T, R)$</span></p>
  <ol>
    <li><span>$(T_1, \dots, T_m) \leftarrow \operatorname{Split}(T)$</span><span class="why">cut at each <code>&lt;|endoftext|&gt;</code></span></li>
    <li><span>$P \leftarrow [\,]$</span></li>
    <li><span><b>for</b> $j = 1, \dots, m$ <b>do</b></span></li>
    <li class="in"><span>$P \leftarrow P + \operatorname{FindAll}(R, T_j)$</span><span class="why">add the pretokens of $T_j$</span></li>
    <li><span>$D \leftarrow [\, \operatorname{Bytes}(p) : p \in P \,]$</span><span class="why">each pretoken as a byte sequence</span></li>
    <li><span><b>return</b> $D$</span></li>
  </ol>
</div>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(n)$ time · $O(n)$ memory</span></summary>

**Symbols.** $n$ is the corpus size in bytes, $m$ the number of documents, and $t$ the number of pretokens. Every pretoken holds at least one byte, so $t \le n$.

| Line | Step | Time | Memory added |
| --- | --- | --- | --- |
| 1 | Split $T$ into documents | $O(n)$ | $O(n)$ |
| 3–4 | FindAll on each document, collected into $P$ | $O(n)$ in total | $O(t)$ |
| 5 | Bytes on each pretoken | $O(n)$ | $O(n)$ |

</details>


## Count Adjacent Pairs

Once pretokenisation is complete, we have our dataset $D$, a list of byte sequences.
Each sequence corresponds to a pretoken, or a word-like unit obtained by applying our regex to the text and encoding the result using UTF-8.

We can now begin BPE training.
Initially, each byte is treated as an individual token.
Our goal is to iteratively find the most frequently occurring adjacent token pair and replace it with a newly created token representing their concatenation.
As a result, tokens gradually grow from individual bytes into longer byte sequences.

To find which pair to merge, we first need to count how frequently each adjacent token pair occurs across the dataset.
We do this by creating a counter $C$ by iterating over every pretoken and counting its consecutive token pairs. 
Importantly, we only count pairs within a pretoken, never across pretoken boundaries.

The resulting counter $C$, stores the frequency of every adjacent token pair in the dataset, is returned by this algorithm.

<!-- <p class="algo-code">In the code: the pretokenisation lines of <code>run_train_bpe</code> in <code>minbpe.py</code>.</p> -->

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 3</b> $\operatorname{CountPairs}(D)$</span></p>
  <ol>
    <li><span>$C \leftarrow$ an empty map from pairs to counts</span></li>
    <li><span><b>for each</b> $w = (w_1, \dots, w_k)$ in $D$ <b>do</b></span><span class="why">iterate over each pretoken's tokens</span></li>
    <li class="in"><span><b>for</b> $i = 1, \dots, k - 1$ <b>do</b></span></li>
    <li class="in2"><span>$C[w_i, w_{i+1}] \leftarrow C[w_i, w_{i+1}] + 1$</span></li>
    <li><span><b>return</b> $C$</span></li>
  </ol>
</div>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(n)$ time · $O(p)$ memory</span></summary>

**Symbols.** $n$ is the corpus size in bytes, $t$ the number of pretokens, and $p$ the number of distinct pairs in $C$. A pretoken of $k$ entries has $k - 1$ pairs, so $D$ holds at most $n - t$ pairs and $p \le n - t$. Reading or updating one count in $C$ takes $O(1)$ on average.

| Line | Step | Time | Memory added |
| --- | --- | --- | --- |
| 1 | Make an empty map | $O(1)$ | $O(1)$ |
| 2–4 | Add 1 for each adjacent pair | $O(n)$ in total | $O(p)$ |

</details>


## Get Max Pair

Now that we have the frequency of every adjacent pair, we can find the most frequently occurring pair by iterating over the counter $C$ and returning the pair with the highest count.

In case of a tie, we need a tie-breaking rule.
We could choose any of the tied pairs, but to keep the implementation deterministic, I'll use lexicographic ordering and return the lexicographically greatest pair.

<!-- <p class="algo-code">In the code: <code>get_pair_counts</code>.</p> -->

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 4</b> $\operatorname{MaxPair}(C)$</span></p>
  <ol>
    <li><span>$c^\ast \leftarrow \max_{(x, y) \in C}\, C[x, y]$</span><span class="why">the highest count, a number</span></li>
    <li><span>$\mathcal{T} \leftarrow \{\, (x, y) \in C : C[x, y] = c^\ast \,\}$</span><span class="why">every pair with that count</span></li>
    <li><span><b>return</b> $\max_{\mathrm{lex}}\, \mathcal{T}$</span><span class="why">the lexicographically greatest pair</span></li>
  </ol>
</div>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(p)$ time · $O(p)$ memory</span></summary>

**Symbols.** $p$ is the number of distinct pairs in $C$, and $\lvert\mathcal{T}\rvert$ the number of pairs tied for the highest count, so $\lvert\mathcal{T}\rvert \le p$. Comparing two counts or two pairs takes $O(1)$ time, since tokens are short.

| Line | Step | Time | Memory added |
| --- | --- | --- | --- |
| 1 | Find the highest count | $O(p)$ | $O(1)$ |
| 2 | Collect the pairs with that count | $O(p)$ | $O(\lvert\mathcal{T}\rvert)$ |
| 3 | Pick the greatest of them | $O(\lvert\mathcal{T}\rvert)$ | $O(1)$ |

</details>


## Merge

Now that we have the most frequent adjacent pair $(x,y)$, we can apply the merge across the entire dataset.
We iterate over every pretoken and replace each occurrence of the consecutive pair $(x,y)$ with a newly created token representing their concatenation.

For now, we construct a new dataset $D$ rather than modifying the existing one in-place.
This keeps the implementation simple, since merging changes the length of each pretoken's sequence while we are traversing it.

<!-- <p class="algo-code">In the code: the <code>max(…)</code> call in <code>run_train_bpe</code>.</p> -->

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 5</b> $\operatorname{Merge}(D, (x, y))$</span></p>
  <ol>
    <li><span>$D' \leftarrow [\,]$</span><span class="why">the new dataset</span></li>
    <li><span><b>for each</b> $w$ in $D$ <b>do</b></span></li>
    <li class="in"><span>append $\operatorname{Replace}(w, x, y)$ to $D'$</span></li>
    <li><span><b>return</b> $D'$</span></li>
  </ol>
</div>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(n)$ time · $O(n)$ memory</span></summary>

**Symbols.** $n$ is the corpus size in bytes. $D$ holds at most $n$ tokens in total, since every merge only makes it shorter. Replace reads each token of $w$ once, and comparing two tokens takes $O(1)$ time, since tokens are short.

| Line | Step | Time | Memory added |
| --- | --- | --- | --- |
| 1 | Make an empty list | $O(1)$ | $O(1)$ |
| 2–3 | Replace on each pretoken, collected into $D'$ | $O(n)$ in total | $O(n)$ |

</details>

$\operatorname{Replace}(w, x, y)$ scans $w$ left to right and replaces each non-overlapping $x, y$ with $xy$. So if $x$ and $y$ are the same token $a$, the word $(a, a, a)$ becomes $(aa, a)$.

Merge doesn't touch $C$.
The next pass of the training loop recounts the pairs from scratch with $\operatorname{CountPairs}(D)$, which gives the counts we use to pick the next pair.


## In Summary
This simple algorithm was used to build minimal BPE ([minBPE](https://github.com/karpathy/minbpe)) by karpathy. 
This is perfectly fine algorithm to use if you plan to tokenise texts in the order of mega-bytes.

Because every merge reads the whole corpus again, so training takes time proportional to the corpus size times the number of merges.
With a 10,000-token vocabulary, that's minutes for a megabyte of text, hours for a few megabytes, and weeks for the 2 GB TinyStories training set.
These are rough figures, timed on a Mac with an Apple M4 chip and 16 GB of memory.

The takeaway is that while this implementation is easy to understand, it does a lot of redundant work.

In the following sections, we'll optimise the algorithm one component at a time, gradually eliminating these inefficiencies until we arrive at an implementation that can scale to much larger corpora.