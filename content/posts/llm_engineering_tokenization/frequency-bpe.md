---
title: "Frequency BPE"
math: true
---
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
