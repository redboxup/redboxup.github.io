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
    <li><span><b>for each</b> $w = (w_1, \dots, w_k)$ in $D$ <b>do</b></span><span class="why">iterate over each pretoken's byte sequence</span></li>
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

<!-- <p class="algo-code">In the code: <code>get_pair_counts</code>.</p> -->

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 4</b> $\operatorname{MaxPair}(C)$</span></p>
  <ol>
    <li><span><b>return</b> $\arg\max_{(x, y)}\, C[x, y]$</span></li>
  </ol>
</div>


## Merge

<!-- <p class="algo-code">In the code: the <code>max(…)</code> call in <code>run_train_bpe</code>.</p> -->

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

</details>

This simple algorithm was used to build minimum BPE (minBPE) by karpathy. 
This is perfectly fine algorithm to use if you plan to tokenize texts in the order of mega-bytes.

Now lets set the following target for ourself
1) Train tiny stories text no gpu in less than 30 mins and less than 30 gb memory
2) Train open webtext no gpu in less than 12 hours and less than 100 gb memory

lets incremementally keep optimising untill we hit goals.
Lets first theoretically set down the asymptotic notation on memory and flops. 
