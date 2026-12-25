---
title: "Minimal BPE"
math: true
---
The basic BPE algorithm is relatively straightforward when applied to a small text corpus.
However, training a tokenizer on internet-scale data introduces a different set of challenges.
As the corpus grows, efficiently counting and merging frequent token pairs becomes a computational and memory-intensive task.


## BPE implementation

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

## Minimal BPE implementation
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
