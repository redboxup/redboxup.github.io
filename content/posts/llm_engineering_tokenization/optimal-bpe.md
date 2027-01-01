---
title: "Priority Queue"
math: true
---
With incremental pair counting, a merge costs only the pretokens it touches.
Finding the pair to merge still costs every pair.
$\operatorname{MaxPair}$ reads all $p$ counts on every merge, and for most of training $p$ grows, because each new token makes new pairs with its neighbours.
On the 5 MB TinyStories sample, after 9,743 merges, the scans read 241 times as much as the merges themselves.

A max-heap keeps the largest entry on top, so the highest count can be read without looking at the others.
The difficulty is that a merge changes many counts at once, and finding and fixing an entry inside a heap is slow.
So we let the heap go out of date, and fix an entry only when it reaches the top.

## Pseudocode

This is Algorithm 1c again.
The counter $C$ now also keeps a heap of the pair counts, and $\operatorname{MaxPair}$ reads the pair from its top instead of scanning $c$.
The highlighted lines are the ones whose algorithms change.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 1d</b> $\operatorname{TrainBPE}(T, V, R)$ + Priority Queue</span></p>
  <p class="algo-io"><b>Input:</b> a text corpus $T$, a vocabulary size $V$, a pretokenisation regex $R$<br>
  <b>Output:</b> a vocabulary $\mathcal{V}$ and an ordered list of merges $M$</p>
  <ol>
    <li><span>$\mathcal{V} \leftarrow \{\, i \mapsto \text{byte}(i) : 0 \le i \lt 256 \,\}$</span></li>
    <li><span>$M \leftarrow [\,]$</span></li>
    <li><span>$F \leftarrow \operatorname{Pretokenise}(T, R)$</span><span class="why">Algorithm 2c</span></li>
    <li class="new"><span>$C \leftarrow \operatorname{CountPairs}(F)$</span><span class="why">Algorithm 3d: also builds the heap</span></li>
    <li><span><b>for</b> $k = 0, \dots, V - 257$ <b>do</b></span></li>
    <li class="in new"><span>$(x, y) \leftarrow \operatorname{MaxPair}(C)$</span><span class="why">Algorithm 4b: from the heap</span></li>
    <li class="in new"><span>$C \leftarrow \operatorname{Merge}(C, (x, y))$</span><span class="why">Algorithm 5d: also keeps the heap</span></li>
    <li class="in"><span>$\mathcal{V}[256 + k] \leftarrow xy$</span></li>
    <li class="in"><span>append $(x, y)$ to $M$</span></li>
    <li><span><b>return</b> $\mathcal{V}, M$</span></li>
  </ol>
</div>

The loop itself doesn't change.
What changes is inside $C$: it now holds a heap, $\operatorname{CountPairs}$ builds it, $\operatorname{Merge}$ keeps it usable, and $\operatorname{MaxPair}$ reads from it.
The merges come out the same: on the 5 MB TinyStories sample, all 9,743 merges match incrementalbpe's.

<p class="algo-code">In the code: <code>run_train_bpe</code> in <code>optimalbpe.py</code>.</p>

## The Heap Pair Counter

$C$ holds everything it held on the last page, the table $E$, the pair counts $c$ and the index $I$, and one more thing:

- $H$, a max-heap of entries $(\hat{c}, (x, y))$, where $\hat{c}$ is the count of $(x, y)$ at the moment the entry was pushed.

$H$ is ordered by $\hat{c}$, and entries with the same $\hat{c}$ are ordered by the pair, the greater pair first.
That is the same tie rule as in Algorithm 4.

When a count changes, the heap is not updated, so an entry can be stale: its $\hat{c}$ no longer matches the count in $c$.
A pair can even have several entries.
What keeps this correct is one rule:
every pair that still occurs has an entry in $H$ whose $\hat{c}$ is at least its current count.

The rule is enough to find the maximum.
Take the top entry $(\hat{c}, (x, y))$, and suppose its $\hat{c}$ matches the current count of $(x, y)$.
Every other pair has a count no bigger than the $\hat{c}$ of its own entry, and that is no bigger than the $\hat{c}$ at the top.
So no pair has a higher count than $(x, y)$.
If another pair has the same count, its entry has the same $\hat{c}$ and sits below the top, so it is the smaller pair, and the tie goes the right way.

<p class="algo-code">In the code: the class <code>HeapPairCounter</code> in <code>counters.py</code>, a subclass of <code>IncrementalPairCounter</code>. $H$ is <code>pair_heap</code>. Python’s <code>heapq</code> only gives a min-heap, so an entry is stored as <code>(-count, ReverseLex(pair))</code>: the minus sign puts the highest count on top, and <code>ReverseLex</code> reverses the comparison of pairs, so that the greater pair comes first.</p>


## Count Adjacent Pairs

$\operatorname{CountPairs}$ builds $E$, $c$ and $I$ exactly as on the last page, then builds the heap from $c$ in one step.
Every entry starts out exact, so the rule holds.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 3d</b> $\operatorname{CountPairs}(F)$</span></p>
  <ol>
    <li><span>$(E, c, I) \leftarrow$ Algorithm 3c on $F$</span><span class="why">as on the last page</span></li>
    <li class="new"><span>$H \leftarrow$ a max-heap of $(c[x, y], (x, y))$ for every pair in $c$</span><span class="why">one heapify</span></li>
    <li class="new"><span><b>return</b> $C = (E, c, I, H)$</span></li>
  </ol>
</div>

<p class="algo-code">In the code: <code>HeapPairCounter.__init__</code>, which calls <code>_rebuild_heap</code> once the index is built.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(L + p)$ time · $O(L + p)$ memory</span></summary>

**Symbols.** $L$ is the total length, in tokens, of the distinct pretokens, and $p$ the number of distinct pairs in $c$.

| Line | Step | Time | Memory added |
| --- | --- | --- | --- |
| 1 | Algorithm 3c | $O(L)$ | $O(L + p)$ |
| 2 | Heapify $p$ entries | $O(p)$ | $O(p)$ |

Heapifying all the entries at once takes $O(p)$, less than pushing them one at a time, which would take $O(p \log p)$.

</details>


## Find the Most Frequent Pair

$\operatorname{MaxPair}$ looks at the top of $H$.
If the top entry is up to date, it is the answer.
If not, it is fixed and the heap is looked at again.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 4b</b> $\operatorname{MaxPair}(C)$</span></p>
  <ol>
    <li class="new"><span><b>loop</b></span></li>
    <li class="in new"><span>$(\hat{c}, (x, y)) \leftarrow$ the top of $H$</span><span class="why">$\hat{c}$: the count it was pushed with</span></li>
    <li class="in new"><span><b>if</b> $c[x, y] = \hat{c}$ <b>then return</b> $(x, y)$</span><span class="why">up to date, so the maximum</span></li>
    <li class="in new"><span><b>else if</b> $(x, y)$ is not in $c$ <b>then</b> pop the top of $H$</span><span class="why">the pair no longer occurs</span></li>
    <li class="in new"><span><b>else</b> replace the top with $(c[x, y], (x, y))$</span><span class="why">its count fell</span></li>
  </ol>
</div>

Line 3 is the rule at work.
In line 5 the count can only have fallen. By the rule, the pair has an entry whose $\hat{c}$ is at least its current count, and no entry sits above the top.
The replaced entry is exact, so it moves down to its place in the heap, and the loop looks at the new top.

<p class="algo-code">In the code: <code>HeapPairCounter.get_maxfreq_pair</code>. Line 5 is <code>heapq.heapreplace</code>, which pops the top and pushes the new entry in one step.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(\log h)$ time per pass of the loop · no memory added</span></summary>

**Symbols.** $h$ is the number of entries in $H$.

| Line | Step | Time | Memory added |
| --- | --- | --- | --- |
| 2–3 | Read the top and compare | $O(1)$ | none |
| 4 | Pop the top | $O(\log h)$ | none |
| 5 | Replace the top | $O(\log h)$ | none |

Each pass of the loop returns, removes an entry, or corrects an entry whose count fell.
Removals can’t outnumber the entries that were pushed.
Corrections have no tidy worst-case bound, but they are rare.
On the 5 MB TinyStories sample there are 1.5 per merge over the first 743 merges, and 0.4 per merge over all 9,743.

</details>


## Merge

$\operatorname{Merge}$ updates $E$, $c$ and $I$ as on the last page.
Then it pushes new entries, but only for pairs whose count rose.

A pair whose count fell or stayed the same keeps its old entry.
That entry is now too high or exact, which the rule allows, and $\operatorname{MaxPair}$ corrects it if it reaches the top.
A pair whose count rose has entries that are now too low, which breaks the rule, so it needs a new one.
Those are mostly pairs that contain the new token $xy$.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 5d</b> $\operatorname{Merge}(C, (x, y))$</span></p>
  <ol>
    <li><span>$(E, c, I) \leftarrow$ Algorithm 5c on $C, (x, y)$</span><span class="why">as on the last page</span></li>
    <li class="new"><span><b>for each</b> pair $z$ whose count rose in line 1 <b>do</b></span></li>
    <li class="in new"><span>push $(c[z], z)$ onto $H$</span><span class="why">keeps the rule</span></li>
    <li class="new"><span><b>if</b> $\lvert H \rvert \gt 2\,\lvert c \rvert + 10^4$ <b>then</b> rebuild $H$ from $c$</span><span class="why">clears stale entries</span></li>
    <li><span><b>return</b> $C$</span></li>
  </ol>
</div>

$\lvert c \rvert$ is the number of pairs that still occur.
A pair that was deleted in line 1 keeps its entries, and line 4 of Algorithm 4b pops them when they reach the top.
Line 4 here rebuilds the heap from scratch if stale entries ever make up more than about half of it.
In our runs that never happened: none of the 35 runs of this version rebuilt its heap.

In the example from the last page, the first merge is `th`.
The pairs `th`, `he` and ` t` are deleted, and their entries stay in the heap.
The pair `th` followed by `e` rose from 0 to 2, and the space followed by `th` from 0 to 1, so both are pushed.
The next $\operatorname{MaxPair}$ finds `th` followed by `e` on top: it has the highest count, 2, and is the greatest of the pairs with that count.
Its entry is exact, so it is returned at once, and the stale entries are left for later.

<p class="algo-code">In the code: <code>HeapPairCounter.merge</code>. To know which counts rose, <code>_add_word</code> and <code>_remove_word</code> record in <code>counts_before_merge</code> the count of each pair the first time a merge touches it, and <code>merge</code> compares those with the counts at the end.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(a_k \log h)$ time · $O(1)$ memory per push</span></summary>

**Symbols.** $a_k$ is the total length, in tokens, of the pretokens the merge touches, and $h$ the number of entries in $H$.

| Line | Step | Time | Memory added |
| --- | --- | --- | --- |
| 1 | Algorithm 5c | $O(a_k)$ | $O(a_k)$ |
| 2–3 | Push each pair whose count rose | $O(\log h)$ per push | $O(1)$ per push |
| 4 | Rebuild, when it runs | $O(h)$ | none |

Every pair whose count rose lies in a pretoken the merge touched, so there are at most $a_k$ pushes.
A rebuild costs $O(h)$, but it only runs once more than half of $H$ is stale, and it throws that half away.
Each entry thrown away was pushed once, so a rebuild adds $O(1)$ per push.
Since $h$ stays below about $2p + 10^4$, $\log h$ is $O(\log p)$.

</details>


## The Whole Run

With the heap, no step of the loop reads all the pairs any more.

<details class="analysis">
<summary><span class="what">Time for the whole run</span><span class="res">$O(n/W + L + \sum_k a_k \log p)$ time in practice</span></summary>

**Symbols.** $n$ is the corpus size in bytes, $W$ the number of workers, and $K$ the number of merges. The rest as above.

| Step | Runs | Time per run |
| --- | --- | --- |
| Pretokenise (Algorithm 2c) | once | $O(n/W)$ |
| CountPairs (Algorithm 3d) | once | $O(L + p)$ |
| MaxPair (Algorithm 4b) | $K$ times | $O(\log h)$ per pass |
| Merge (Algorithm 5d) | $K$ times | $O(a_k \log h)$ |

The $Kp$ term from the last page is gone.
“In practice” is there because the corrections in $\operatorname{MaxPair}$ have no bound of their own; measured, there are 1.5 per merge or fewer.
Memory is still $O(L + p)$: $H$ adds at most about $2p + 10^4$ entries.

</details>

## The Old Heap

The first version of this heap pushed a new entry after every change to a count, not only after a rise.
Every entry was exact when pushed, so $\operatorname{MaxPair}$ never corrected an entry: it only popped entries that didn’t match.
It also built the heap by pushing once for every pair of every pretoken, instead of one heapify.

The bound is the same, but it made millions of short-lived entries.
Allocating them kept setting off full garbage collections over the whole index, as the comment in <code>counters.py</code> describes.
It also filled up with stale entries: the 29 runs of the old heap rebuilt it 3,166 times, 57 times in a single 2 MB run.
The appendix page [Heap Implementation]({{< relref "heap-implementation" >}}) goes through what went wrong, and the Experiments section below compares the two.

## Experiments

The setup is the same as on the earlier pages: OpenWebText up to the full 11.9 GB training file, on the same machine.
Pretokenisation is Algorithm 2c, and the index is the one from incremental pair encoding.
Only the way the next pair is found changes.

At a vocabulary of 1,000 the heap doesn't help.
On the full file the run takes 15 minutes, against 13 for incrementalbpe.
With only 743 merges there are too few pairs for the scan to cost much, and keeping the heap costs a little more than the scans it saves.
Memory is the same as before: 14.9 GiB at the 2 GB prefix and 55.0 GiB on the full file.

The heap pays off when the vocabulary grows.
With a vocabulary of 32,000 on the full file, the merges take 13 minutes, against 4.2 hours for incrementalbpe.
The heap is slower up to a vocabulary of about 2,200 and ahead from then on.
On TinyStories, with a vocabulary of 10,000, the merges take 2.5 s against 37.5 s.

{{< bpefig "opt-vocab" >}}

The time per merge shows where the difference comes from.
incrementalbpe's merges get slower as the vocabulary grows, because every merge scans a table of pairs that keeps growing.
The heap's merges get cheaper instead: late in training one takes about 2 ms, against 0.7 s.

{{< bpefig "opt-per-merge" >}}

The old heap, described above, has the same big-O, but from the 32 MB prefix up its merge loop is about 11 times slower, and the whole run 6 to 9 times slower.

{{< bpefig "opt-old-heap" >}}

Training a 32,000-token vocabulary on the full 11.9 GB file now takes 20 minutes from start to finish, against 4.3 hours with incrementalbpe.
