---
title: "Optimal BPE"
math: true
---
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
