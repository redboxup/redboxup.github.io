---
title: "Incremental Pair Encoding"
math: true
---
With pretokenisation in parallel, the merge loop is now almost all of the running time: 98% of it at the 2 GB prefix.
Each pass of the loop still reads every distinct pretoken twice.
$\operatorname{CountPairs}$ reads all of $F$ to count the pairs, and $\operatorname{Merge}$ reads all of $F$ again to build $F'$.

But a merge changes only the pretokens that contain the merged pair.
Every other pretoken keeps the same pairs, so its share of the counts stays the same.
On the 5 MB TinyStories sample, over the first 743 merges, a merge touches on average 38 of the 8,126 distinct pretokens.

So instead, we count the pairs once, before the loop.
After each merge we update only the counts of the pretokens that changed.
To find those pretokens quickly, we keep an index from each pair to the pretokens that contain it.

## Pseudocode

This is Algorithm 1b again, with the parallel pretokenisation from the last page.
The pair counts now live in an incremental pair counter $C$, which is built once and then kept up to date.
The highlighted lines are the ones that change.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 1c</b> $\operatorname{TrainBPE}(T, V, R)$ + Incremental Pair Counting</span></p>
  <p class="algo-io"><b>Input:</b> a text corpus $T$, a vocabulary size $V$, a pretokenisation regex $R$<br>
  <b>Output:</b> a vocabulary $\mathcal{V}$ and an ordered list of merges $M$</p>
  <ol>
    <li><span>$\mathcal{V} \leftarrow \{\, i \mapsto \text{byte}(i) : 0 \le i \lt 256 \,\}$</span></li>
    <li><span>$M \leftarrow [\,]$</span></li>
    <li><span>$F \leftarrow \operatorname{Pretokenise}(T, R)$</span><span class="why">Algorithm 2c</span></li>
    <li class="new"><span>$C \leftarrow \operatorname{CountPairs}(F)$</span><span class="why">once, before the loop</span></li>
    <li><span><b>for</b> $k = 0, \dots, V - 257$ <b>do</b></span></li>
    <li class="in"><span>$(x, y) \leftarrow \operatorname{MaxPair}(C)$</span><span class="why">Algorithm 4</span></li>
    <li class="in new"><span>$C \leftarrow \operatorname{Merge}(C, (x, y))$</span><span class="why">changes only what the merge touches</span></li>
    <li class="in"><span>$\mathcal{V}[256 + k] \leftarrow xy$</span></li>
    <li class="in"><span>append $(x, y)$ to $M$</span></li>
    <li><span><b>return</b> $\mathcal{V}, M$</span></li>
  </ol>
</div>

$\operatorname{CountPairs}$ has moved out of the loop, and $\operatorname{Merge}$ now changes $C$ instead of building a new $F$.
After line 4 the loop never reads $F$ again, because $C$ holds its own copy of every pretoken.

<p class="algo-code">In the code: <code>run_train_bpe</code> in <code>incrementalbpe.py</code>.</p>

## The Incremental Pair Counter

$C$ is an object that holds three things:

- $E$, a table of the distinct pretokens. Entry $d$ of $E$ holds the pretoken $w_d$, as a list of tokens, and its frequency $f_d$.
- $c$, the pair counts: the same map from pairs to counts as before.
- $I$, an index from each pair to the set of numbers $d$ whose pretoken $w_d$ contains it.

Each pretoken gets a number because merging changes it.
In $F$ a pretoken is its own key, so after a merge it would be a different key, and anything that pointed to the old key would be out of date.
The number $d$ stays the same while $w_d$ changes, so $I$ can keep pointing to it.

For the text `the cat and the cat`, $E$ has four entries, numbered 1 to 4: `the` with frequency 1, ` cat` with 2, ` and` with 1, and ` the` with 1.
The pair `th` occurs in pretokens 1 and 4, so $I$ maps it to the set $\{1, 4\}$, and its count in $c$ is 2.

Two operations keep $c$ and $I$ in step with $E$.
$\operatorname{AddWord}$ adds the pairs of one pretoken, and $\operatorname{RemoveWord}$ takes them away again.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 7</b> $\operatorname{AddWord}(C, d)$</span></p>
  <ol>
    <li><span><b>for each</b> adjacent pair $(x, y)$ in $w_d$ <b>do</b></span><span class="why">a repeat counts again</span></li>
    <li class="in"><span>$c[x, y] \leftarrow c[x, y] + f_d$</span><span class="why">as in Algorithm 3b</span></li>
    <li class="in"><span>add $d$ to $I[x, y]$</span><span class="why">a set, so $d$ is stored once</span></li>
  </ol>
</div>

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 8</b> $\operatorname{RemoveWord}(C, d)$</span></p>
  <ol>
    <li><span><b>for each</b> adjacent pair $(x, y)$ in $w_d$ <b>do</b></span></li>
    <li class="in"><span>$c[x, y] \leftarrow c[x, y] - f_d$</span></li>
    <li class="in"><span>remove $d$ from $I[x, y]$</span></li>
    <li class="in"><span><b>if</b> $c[x, y] = 0$ <b>then</b> delete $(x, y)$ from $c$ and $I$</span><span class="why">the pair no longer occurs</span></li>
  </ol>
</div>

$\operatorname{RemoveWord}$ is $\operatorname{AddWord}$ in reverse, with one addition in line 4.
A pair whose count falls to zero is deleted.
Without that, $c$ would fill up with pairs that no longer occur anywhere, and $\operatorname{MaxPair}$ would keep reading them.

<p class="algo-code">In the code: the class <code>IncrementalPairCounter</code> in <code>counters.py</code>. $E$ is <code>words</code> and <code>word_freq</code>, $c$ is <code>pair_counts</code>, and $I$ is <code>pair_to_words</code>. AddWord and RemoveWord are <code>_add_word</code> and <code>_remove_word</code>. They first count the pairs of the pretoken with a <code>Counter</code>, then change each distinct pair once, by its number of repeats times the frequency. The result is the same.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(\ell)$ time per call · $O(L + p)$ memory for $C$</span></summary>

**Symbols.** $\ell$ is the length of $w_d$ in tokens, $L$ the total length, in tokens, of the distinct pretokens, and $p$ the number of distinct pairs in $c$. Reading or updating one entry of $c$ or $I$ takes $O(1)$ on average.

| Algorithm | Step | Time | Memory added |
| --- | --- | --- | --- |
| 7 | Add $f_d$ and $d$ for each of the $\ell - 1$ pairs of $w_d$ | $O(\ell)$ | at most $\ell - 1$ entries |
| 8 | Subtract $f_d$ and remove $d$ for each pair | $O(\ell)$ | none |

**Memory.** $E$ holds $L$ tokens. $I$ stores $d$ once for every distinct pair in $w_d$, so it holds at most $L$ numbers. $c$ holds $p$ counts. So $C$ takes $O(L + p)$ memory.
In Python the index costs far more than the numbers it holds, because every pair has its own set, and a set takes 216 bytes even when it holds a single number.

</details>


## Count Adjacent Pairs

$\operatorname{CountPairs}$ now builds the counter.
It numbers the entries of $F$, copies each one into $E$, and adds its pairs with $\operatorname{AddWord}$.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 3c</b> $\operatorname{CountPairs}(F)$</span></p>
  <ol>
    <li class="new"><span>$C \leftarrow (E, c, I)$, all empty</span></li>
    <li class="new"><span><b>for each</b> $(w, f)$ in $F$, numbered $d = 1, \dots, u$, <b>do</b></span><span class="why">$u$ distinct pretokens</span></li>
    <li class="in new"><span>$w_d \leftarrow w$ and $f_d \leftarrow f$</span><span class="why">entry $d$ of $E$</span></li>
    <li class="in new"><span>$\operatorname{AddWord}(C, d)$</span><span class="why">Algorithm 7</span></li>
    <li><span><b>return</b> $C$</span></li>
  </ol>
</div>

The counts in $c$ come out the same as in Algorithm 3b, so $\operatorname{MaxPair}$ picks the same pairs as before.
The difference is that this runs once, instead of once per merge.

<p class="algo-code">In the code: <code>IncrementalPairCounter.__init__</code> and <code>_build_index</code>. The numbers come from <code>enumerate</code> over <code>pretoken_counts</code>, starting at 0. Each pretoken is copied from a tuple into a list, so that it can be changed in place. <code>run_train_bpe</code> keeps <code>pretoken_counts</code> for the whole loop, so $F$ stays in memory next to $E$.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(L)$ time · $O(L + p)$ memory</span></summary>

**Symbols.** $u$ is the number of distinct pretokens, $L$ their total length in tokens, and $p$ the number of distinct pairs.

| Line | Step | Time | Memory added |
| --- | --- | --- | --- |
| 1 | Make an empty counter | $O(1)$ | $O(1)$ |
| 2–4 | Copy each distinct pretoken into $E$ and add its pairs | $O(L)$ in total | $O(L + p)$ |

Algorithm 3b took $O(L)$ time on every merge. Algorithm 3c takes $O(L)$ once.

</details>


## Merge

$\operatorname{Merge}$ now changes $C$ in place.
Only the pretokens listed in $I[x, y]$ contain the pair, so only they change.
For each one, we remove its old pairs, replace $x, y$ with $xy$, and add its new pairs.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 5c</b> $\operatorname{Merge}(C, (x, y))$</span></p>
  <ol>
    <li class="new"><span>$A \leftarrow$ a copy of $I[x, y]$</span><span class="why">line 3 changes $I$</span></li>
    <li class="new"><span><b>for each</b> $d$ in $A$ <b>do</b></span><span class="why">only pretokens that contain $x, y$</span></li>
    <li class="in new"><span>$\operatorname{RemoveWord}(C, d)$</span><span class="why">its old pairs</span></li>
    <li class="in"><span>$w_d \leftarrow \operatorname{Replace}(w_d, x, y)$</span></li>
    <li class="in new"><span>$\operatorname{AddWord}(C, d)$</span><span class="why">its new pairs</span></li>
    <li><span><b>return</b> $C$</span></li>
  </ol>
</div>

$A$ has to be a copy.
$\operatorname{RemoveWord}$ takes each $d$ out of $I[x, y]$, and deletes the set once the count of $x, y$ reaches zero.

In the example, the first merge is `th`.
Five pairs share the highest count, 2, and `th` is the lexicographically greatest of them.
$A$ is $\{1, 4\}$, the pretokens `the` and ` the`.
Removing them brings the counts of `th`, `he` and ` t` to zero, so those pairs are deleted.
Replace turns `the` into the tokens `th` and `e`, and ` the` into a space, `th` and `e`.
Adding them back gives the new pair `th` followed by `e` a count of 2, and the space followed by `th` a count of 1.
Pretokens 2 and 3, ` cat` and ` and`, are never read.

After the merge, $x, y$ is gone from $c$: every pretoken that had it was removed, and Replace leaves none behind.
Every other count was already right, so $c$ is exactly what $\operatorname{CountPairs}$ would give on the merged pretokens.

<p class="algo-code">In the code: <code>IncrementalPairCounter.merge</code>. It removes, replaces and adds back in three passes over $A$ rather than one. The result is the same.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(a_k)$ time · $O(a_k)$ memory</span></summary>

**Symbols.** $a_k$ is the total length, in tokens, of the pretokens in $A$ at merge $k$.

| Line | Step | Time | Memory added |
| --- | --- | --- | --- |
| 1 | Copy $I[x, y]$ | $O(\lvert A \rvert)$ | $O(\lvert A \rvert)$ |
| 2–5 | RemoveWord, Replace and AddWord on each pretoken in $A$ | $O(a_k)$ in total | $O(a_k)$ for the replaced pretokens |

Frequency compression read all $L$ tokens on every merge, once in Algorithm 3b and once in Algorithm 5b.
This reads only $a_k$, and $a_k$ is small.
On the 5 MB TinyStories sample, over 743 merges, it adds up to 0.7% of what Algorithm 5b reads over the same merges.

</details>


## Find the Most Frequent Pair

$\operatorname{MaxPair}$ doesn't change.
It is still Algorithm 4, run on $c$, and it reads every count to find the highest.
That is now the expensive part.
A merge costs only the pretokens it touches, and those get fewer as the merged pairs get rarer.
$\operatorname{MaxPair}$ costs $p$ every time, and for most of training $p$ grows, because each new token makes new pairs with its neighbours.

<p class="algo-code">In the code: the <code>max</code> over <code>get_pair_counts()</code> in <code>run_train_bpe</code>. It finds the highest count and the greatest pair in one pass, by comparing (count, pair).</p>

<details class="analysis">
<summary><span class="what">Time for the whole run</span><span class="res">$O(n/W + L + \sum_k a_k + Kp)$ time</span></summary>

**Symbols.** $n$ is the corpus size in bytes, $W$ the number of workers, $K$ the number of merges, and $p$ the number of distinct pairs in $c$. The rest as above.

| Step | Runs | Time per run |
| --- | --- | --- |
| Pretokenise (Algorithm 2c) | once | $O(n/W)$ |
| CountPairs (Algorithm 3c) | once | $O(L)$ |
| MaxPair (Algorithm 4) | $K$ times | $O(p)$ |
| Merge (Algorithm 5c) | $K$ times | $O(a_k)$ |

On the 5 MB TinyStories sample, the scans in $\operatorname{MaxPair}$ read 22 times as much as the merges after 743 merges, and 241 times as much after 9,743.
Over the first 743 merges a merge touches 38 pretokens on average, but over all 9,743 only 5.
Meanwhile $p$ rises from 796 to a peak of 7,908 around merge 2,000. It falls after that, because the sample is small: more and more of its 8,126 pretokens become single tokens, which have no pairs.

</details>


## Experiments

The setup is the same as on the earlier pages: growing prefixes of OpenWebText, up to the full 11.9 GB training file, a vocabulary of 1,000 tokens, and the same machine.
Pretokenisation is Algorithm 2c, as in parallelbpe. Only the pair counting and the merges change.

The whole run is 13 to 22 times faster than parallelbpe.
On the full file it takes 13 minutes instead of 3.5 hours.
The gap is widest at the 128 MB prefix and narrows after that, because pretokenising, which hasn't changed, takes a bigger share of the run.

{{< bpefig "incr-time" >}}

On the full file, the merge loop drops from 3.4 hours to 5.9 minutes, 35 times faster.
Pretokenising is now 53% of the run.
The first part of the run is a little longer than in parallelbpe, because the first pair count also builds the index $I$.

{{< bpefig "incr-phases" >}}

Memory doesn't change.
The peak is 14.9 GiB at the 2 GB prefix and 55.0 GiB on the full file, the same as parallelbpe.
The index is large, but the peak is still reached while pretokenising.

A vocabulary of 1,000 is small, so the last experiment trains a vocabulary of 32,000 on the full file.
The first 743 merges take 5.9 minutes; all 31,743 take 4.2 hours.
The time per merge shows why.
The first merges take seconds, because the pairs they merge are in many words.
As the pairs get rarer, each merge touches fewer words, and around merge 500 a merge takes 58 ms.
After that it climbs again, to 0.7 s by the end.
That climb is the scan in $\operatorname{MaxPair}$: it reads every pair count, and every new token makes new pairs with its neighbours.

{{< bpefig "incr-vocab" >}}

The merges themselves are now cheap; finding the pair to merge is not.
The next page keeps the pair counts in a heap, so that $\operatorname{MaxPair}$ no longer reads all of them.
