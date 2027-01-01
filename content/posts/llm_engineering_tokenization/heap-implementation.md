---
title: "Heap Implementation"
math: true
---
The heap on the [Priority Queue]({{< relref "optimal-bpe" >}}) page is the third version of it.
The first version learned the right merges, but it was slower than incrementalbpe, the implementation it was meant to improve on.
At the 2 GB prefix its merges took 23 minutes, against 1.8 minutes for incrementalbpe.
This page explains what it did wrong, and how two fixes brought it down to 2.1 minutes.

All three versions keep the same rule from the Priority Queue page: every pair that still occurs has an entry in the heap $H$ whose stored count is at least its current count.
They differ only in when they push a new entry.

## The Old Heap

The old heap pushed an entry every time a count changed.
The pushes were inside $\operatorname{AddWord}$ and $\operatorname{RemoveWord}$, so every change to $c$ was followed at once by a new entry with the new count.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 7</b> $\operatorname{AddWord}(C, d)$, old heap</span></p>
  <ol>
    <li><span><b>for each</b> distinct pair $(x, y)$ in $w_d$, occurring $r$ times, <b>do</b></span></li>
    <li class="in"><span>$c[x, y] \leftarrow c[x, y] + r f_d$</span></li>
    <li class="in"><span>add $d$ to $I[x, y]$</span></li>
    <li class="in new"><span>push $(c[x, y], (x, y))$ onto $H$</span><span class="why">after every change</span></li>
  </ol>
</div>

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 8</b> $\operatorname{RemoveWord}(C, d)$, old heap</span></p>
  <ol>
    <li><span><b>for each</b> distinct pair $(x, y)$ in $w_d$, occurring $r$ times, <b>do</b></span></li>
    <li class="in"><span>$c[x, y] \leftarrow c[x, y] - r f_d$</span></li>
    <li class="in"><span>remove $d$ from $I[x, y]$</span></li>
    <li class="in"><span><b>if</b> $c[x, y] = 0$ <b>then</b> delete $(x, y)$ from $c$ and $I$</span></li>
    <li class="in new"><span><b>else</b> push $(c[x, y], (x, y))$ onto $H$</span><span class="why">after every change</span></li>
  </ol>
</div>

Because every change pushed an exact entry, the newest entry of each pair was always up to date.
So $\operatorname{MaxPair}$ never had to correct an entry.
It popped entries from the top until it found one that matched.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 4b</b> $\operatorname{MaxPair}(C)$, old heap</span></p>
  <ol>
    <li><span><b>loop</b></span></li>
    <li class="in"><span>$(\hat{c}, (x, y)) \leftarrow$ the top of $H$</span></li>
    <li class="in"><span><b>if</b> $c[x, y] = \hat{c}$ <b>then return</b> $(x, y)$</span></li>
    <li class="in new"><span><b>else</b> pop the top of $H$</span><span class="why">stale: a newer entry exists</span></li>
  </ol>
</div>

Building the counter had the same habit.
$\operatorname{CountPairs}$ added each pretoken with $\operatorname{AddWord}$, so it pushed one entry for every distinct pair of every pretoken, instead of building the heap from $c$ in one step.
Merging was Algorithm 5c, followed by the same rebuild check as now.

This is correct, and it learns the same merges.
It is slow for three reasons, and all three come from pushing too often.

<p class="algo-code">In the code: <code>HeapPairCounter</code> in the first committed version of <code>counters.py</code>.</p>

## Why It Was Slow

**Too many entries.**
A merge removes every pretoken it touches and adds it back.
A pair that occurs in many of those pretokens changes once for each of them, and the old heap pushed an entry every time.
Only the last of those entries can be up to date; the others are stale the moment they are pushed.
On the 5 MB TinyStories sample, with a vocabulary of 1,000, the old heap pushed 337 entries per merge.
Building the counter pushed another 46,915, where one heapify of the 796 pairs would have done.

**Rebuilds.**
The heap is rebuilt from $c$ when it holds more than $2\lvert c \rvert + 10^4$ entries.
The old heap reached that limit again and again, and more often the bigger the corpus.
On the full training file it was rebuilt 374 times in 743 merges, about once every two merges.
Each rebuild reads every pair and allocates a new entry for each.

{{< bpefig "heap-rebuilds" >}}

**Garbage collection.**
Each entry is a tuple that holds a `ReverseLex` object, and Python's garbage collector keeps track of both.
After enough new objects, Python runs a full collection, which walks every tracked object in the process, not just the new ones.
Here that includes the whole index: a list for every pretoken and a set for every pair.
So the more entries the heap allocates, the more full collections run, and each one costs more as the corpus grows.
On the 5 MB sample, the old heap's merges set off 8 full collections; the final heap's set off none.

That is probably why the gap grows with the corpus.
The old heap's merge loop is 4 times slower than the final heap's at the 2 MB prefix, and about 11 times slower from 32 MB up.

## The First Fix

The first fix moved the pushes out of $\operatorname{AddWord}$ and $\operatorname{RemoveWord}$.
While a merge ran, they only noted which pairs they changed.
When the merge finished, it pushed one entry for each of those pairs that still occurred, with its final count.
$\operatorname{MaxPair}$ still only popped.

At the 128 MB prefix this cut the merge phase from 200 s to 29.2 s.
But incrementalbpe, with no heap at all, took 18.8 s.
A breakdown of the merge phase at 128 MB shows where the time went:

| Part of the merge phase | incrementalbpe | first fix |
| --- | --- | --- |
| Finding the pair | 3.4 s | 0.03 s |
| Updating the pretokens | 14.8 s | 19.5 s |
| Pushing | – | 4.75 s |
| Rebuilding | – | 5.3 s |
| Garbage collection, included in the rows above | 1.5 s | 13.6 s |
| Full collections | 1 | 26 |

The heap made finding the pair almost free, but keeping it cost more than the scan it replaced.
In 743 merges the first fix still pushed 857,568 entries and rebuilt the heap 19 times, because a single merge can change thousands of pairs: the median was 2,424 changed pairs per merge over merges 10 to 100.

Taking the index out of the collector's reach, with `gc.freeze`, helped only a little: in a separate timing, the merge phase went from 29.5 s to 26.5 s.
The real fix had to be fewer pushes.

## The Final Fix

The rule only asks for an entry that is at least the current count.
A pair whose count fell or stayed the same already has one, so it needs no new entry.
Only a pair whose count rose does.
That is the final version, described on the Priority Queue page: it pushes only for rises, and $\operatorname{MaxPair}$ corrects an entry that is too high when it reaches the top.
It also builds the heap with one heapify.

On the 5 MB TinyStories sample, with a vocabulary of 1,000, the three versions compare like this.
All three learn the same 743 merges.

| | old heap | first fix | final heap |
| --- | --- | --- | --- |
| Pushes per merge | 337 | 56 | 11 |
| Stale entries popped | 9,161 | 9,797 | 850 |
| Entries corrected | 0 | 0 | 1,144 |
| Rebuilds | 16 | 1 | 0 |
| Full garbage collections during the merges | 8 | 1 | 0 |

The first fix's code wasn't kept, so its column comes from a reconstruction based on the development scripts.

At the 128 MB prefix the final heap's merge phase takes 17.8 s, level with incrementalbpe, and at 2 GB it takes 2.1 minutes.
It never needed a rebuild, in any run.

{{< bpefig "heap-versions" >}}

One more variant was tried: a key made of bytes in place of the `ReverseLex` object, which saves allocating one object per entry.
It helped the first fix, from 29.5 s to 21.2 s at 128 MB, but once pushes were rare it made almost no difference, so the final code keeps `ReverseLex`.

## What It Comes Down To

All three versions have the same big-O.
A push or a pop costs $O(\log h)$, and a rebuild costs $O(1)$ per push, spread out.
What differs is how many entries they allocate.
In Python every entry is two objects that the garbage collector has to track, and walk on every full collection.
The rule on the Priority Queue page says how few entries are enough: for each pair, one that is at least its count.
The final heap pushes only what the rule needs.
