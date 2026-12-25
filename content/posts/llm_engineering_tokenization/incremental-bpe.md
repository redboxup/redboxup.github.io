---
title: "Incremental BPE"
math: true
---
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
