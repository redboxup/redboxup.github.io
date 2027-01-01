---
title: "Frequency Compression"
math: true
---
Minimal BPE reads every pretoken in the corpus on every merge.
Most of that reading is repeated work, because most words repeat.
Every copy of ` the` is split into the same pairs and merged in the same way, so working through it a thousand times gives the same answer a thousand times.

So instead, we store each distinct word once, together with the number of times it occurs, and do the work once per distinct word.
On the 5 MB TinyStories sample, this turns 1.26 million pretokens into 8,126 entries.

## Pseudocode

This is Algorithm 1 again.
The data now lives in a counter $C$, which holds each distinct word once with its frequency, and the pair counts.
The highlighted lines are the ones that change.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 1b</b> $\operatorname{TrainBPE}(T, V, R)$ + Frequency Compression</span></p>
  <p class="algo-io"><b>Input:</b> a text corpus $T$, a vocabulary size $V$, a pretokenisation regex $R$<br>
  <b>Output:</b> a vocabulary $\mathcal{V}$ and an ordered list of merges $M$</p>
  <ol>
    <li><span>$\mathcal{V} \leftarrow \{\, i \mapsto \text{byte}(i) : 0 \le i \lt 256 \,\}$</span></li>
    <li><span>$M \leftarrow [\,]$</span></li>
    <li class="new"><span>$F \leftarrow \operatorname{Pretokenise}(T, R)$</span><span class="why">optimised Algorithm 2</span></li>
    <li><span><b>for</b> $k = 0, \dots, V - 257$ <b>do</b></span></li>
    <li class="in new"><span>$C \leftarrow \operatorname{CountPairs}(F)$</span></li>
    <li class="in"><span>$(x, y) \leftarrow \operatorname{MaxPair}(C)$</span><span class="why">Algorithm 4</span></li>
    <li class="in new"><span>$F \leftarrow \operatorname{Merge}(F, (x, y))$</span></li>
    <li class="in"><span>$\mathcal{V}[256 + k] \leftarrow xy$</span></li>
    <li class="in"><span>append $(x, y)$ to $M$</span></li>
    <li><span><b>return</b> $\mathcal{V}, M$</span></li>
  </ol>
</div>

## Pretokenisation

In minimal BPE, pretokenisation returned $D$, a list with one byte sequence for every pretoken in the corpus.
If ` the` appeared ten thousand times, $D$ held ten thousand copies of it.

We now store each distinct pretoken once, together with its frequency, the number of times it occurs.
As before, we split the corpus into documents at each `<|endoftext|>` token and apply the pretokenisation regex to each document.
But instead of appending each pretoken to a list, we convert it to its UTF-8 bytes and add 1 to its count in a map $F$.
A pretoken we've seen before only raises its count.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 2b</b> $\operatorname{Pretokenise}(T, R)$</span></p>
  <ol>
    <li><span>$(T_1, \dots, T_m) \leftarrow \operatorname{Split}(T)$</span><span class="why">cut at each <code>&lt;|endoftext|&gt;</code></span></li>
    <li class="new"><span>$F \leftarrow$ an empty map from byte sequences to frequencies</span></li>
    <li><span><b>for</b> $j = 1, \dots, m$ <b>do</b></span></li>
    <li class="in new"><span><b>for each</b> $p$ in $\operatorname{FindAll}(R, T_j)$ <b>do</b></span><span class="why">each pretoken of $T_j$</span></li>
    <li class="in2 new"><span>$F[\operatorname{Bytes}(p)] \leftarrow F[\operatorname{Bytes}(p)] + 1$</span><span class="why">a repeat only raises its count</span></li>
    <li><span><b>return</b> $F$</span></li>
  </ol>
</div>

For example, the text `the cat and the cat` has the pretokens `the`, ` cat`, ` and`, ` the` and ` cat`.
` cat` occurs twice, so $F$ stores its four bytes once, with frequency 2.
`the` and ` the` are counted separately, because the leading space makes them different byte sequences.

On real text the saving is large.
On the 5 MB TinyStories sample, the corpus has 1.26 million pretokens but only 8,126 distinct ones, so each entry of $F$ stands for about 155 occurrences.

<p class="algo-code">In the code: the pretokenising loop in <code>run_train_bpe</code> in <code>frequencybpe.py</code>. It first builds the full list <code>pretoken_bytes</code> and then counts it with <code>Counter(pretoken_bytes)</code>. The result is the same $F$, but the full list is held in memory while it is built. Each pretoken is a tuple rather than a list, because a <code>Counter</code> key can’t be a list.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(n)$ time · $O(n)$ memory</span></summary>

**Symbols.** $n$ is the corpus size in bytes, $t$ the number of pretokens, $u$ the number of distinct pretokens, and $L$ their total length in bytes. Every distinct pretoken also occurs in the corpus, so $u \le t$ and $L \le n$. Updating the count of a pretoken of length $\ell$ takes $O(\ell)$ time on average, since the whole pretoken has to be read to find its entry.

| Line | Step | Time | Memory added |
| --- | --- | --- | --- |
| 1 | Split $T$ into documents | $O(n)$ | $O(n)$ |
| 2 | Make an empty map | $O(1)$ | $O(1)$ |
| 3–5 | FindAll on each document, and Bytes and one count update for each pretoken | $O(n)$ in total | $O(L)$ |

Time is still $O(n)$, since every byte of the text is read.
Memory is still $O(n)$, because of the split documents in line 1.
What has shrunk is what we keep: $F$ takes $O(L)$ memory, where $D$ took $O(n)$.
On the 5 MB TinyStories sample, $n$ is 95 times $L$.

</details>


## Count Adjacent Pairs

Pair counting works as before, but on $F$ instead of $D$.
We iterate over every entry of $F$, a distinct pretoken $w$ with its frequency $f$, and count its adjacent pairs.
A pretoken that occurs $f$ times contributes each of its pairs $f$ times, so we add $f$ where Algorithm 3 added 1.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 3b</b> $\operatorname{CountPairs}(F)$</span></p>
  <ol>
    <li><span>$C \leftarrow$ an empty map from pairs to counts</span></li>
    <li class="new"><span><b>for each</b> $(w, f)$ in $F$, with $w = (w_1, \dots, w_k)$, <b>do</b></span></li>
    <li class="in"><span><b>for</b> $i = 1, \dots, k - 1$ <b>do</b></span></li>
    <li class="in2 new"><span>$C[w_i, w_{i+1}] \leftarrow C[w_i, w_{i+1}] + f$</span><span class="why">once for every occurrence</span></li>
    <li><span><b>return</b> $C$</span></li>
  </ol>
</div>

In the example, ` cat` has frequency 2, so it adds 2 to each of the pairs ` c`, `ca` and `at`.

The counts in $C$ come out exactly the same as in Algorithm 3.
The difference is that the loop now visits each distinct pretoken once instead of every occurrence.
Because $C$ is the same, $\operatorname{MaxPair}$ doesn't change, and Algorithm 4 picks the same pair as before.

<p class="algo-code">In the code: <code>get_pair_counts</code>.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(L)$ time · $O(p)$ memory</span></summary>

**Symbols.** $L$ is the total length, in tokens, of the distinct pretokens in $F$, and $p$ the number of distinct pairs in $C$. An entry of $k$ tokens has $k - 1$ pairs, so $F$ holds at most $L - u$ pairs and $p \le L - u$. Reading or updating one count in $C$ takes $O(1)$ on average.

| Line | Step | Time | Memory added |
| --- | --- | --- | --- |
| 1 | Make an empty map | $O(1)$ | $O(1)$ |
| 2–4 | Add $f$ for each adjacent pair of each distinct pretoken | $O(L)$ in total | $O(p)$ |

Algorithm 3 took $O(n)$ time. This takes $O(L)$, and it runs once per merge, so the saving is repeated on every pass of the training loop.

</details>


## Merge

Merging also works on $F$.
We iterate over every entry of $F$, replace each occurrence of the pair $(x, y)$ in the pretoken with the new token $xy$, and store the result in a new map $F'$ with the same frequency.

As in minimal BPE, we build a new map rather than changing $F$ in place, because merging changes the pretokens while we are going through them.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 5b</b> $\operatorname{Merge}(F, (x, y))$</span></p>
  <ol>
    <li class="new"><span>$F' \leftarrow$ an empty map from token sequences to frequencies</span><span class="why">the new map</span></li>
    <li class="new"><span><b>for each</b> $(w, f)$ in $F$ <b>do</b></span></li>
    <li class="in new"><span>$F'[\operatorname{Replace}(w, x, y)] \leftarrow f$</span><span class="why">the frequency carries over</span></li>
    <li><span><b>return</b> $F'$</span></li>
  </ol>
</div>

$\operatorname{Replace}(w, x, y)$ is the same as in minimal BPE.
It scans $w$ left to right and replaces each non-overlapping $x, y$ with $xy$.

The frequency can be copied across unchanged because a merge never turns two distinct pretokens into the same one.
They still spell different bytes, and every pretoken has gone through the same merges, so no two entries of $F'$ collide.

Merge doesn't touch $C$.
The next pass of the training loop recounts the pairs from scratch with $\operatorname{CountPairs}(F)$.

<p class="algo-code">In the code: <code>merge</code>.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(L)$ time · $O(L)$ memory</span></summary>

**Symbols.** $L$ is the total length, in tokens, of the distinct pretokens in $F$. It only gets smaller as merges are made. Replace reads each token of $w$ once, and storing the result in $F'$ reads it once more to find its entry.

| Line | Step | Time | Memory added |
| --- | --- | --- | --- |
| 1 | Make an empty map | $O(1)$ | $O(1)$ |
| 2–3 | Replace on each distinct pretoken, stored in $F'$ | $O(L)$ in total | $O(L)$ |

Algorithm 5 took $O(n)$ time and memory. This takes $O(L)$ for both.

</details>


## Experiments

We trained minimal BPE and frequency compression on growing prefixes of OpenWebText, from 2 MB to 2 GB, with a vocabulary of 1,000 tokens, which is 743 merges.
These runs used a large multi-core server, so the times differ from the rough laptop figures on the Minimal BPE page.
[Machine details to add.]
A few runs would have taken far too long, so they did only the first 20 merges, and the rest of their time was estimated from complete runs at smaller sizes.
The figures draw those points hollow.
Two of minbpe's runs, at 32 MB and 512 MB, crashed the first time.
They were redone later under a profiler, which made them about 30% slower, so those two estimates are a little high.

Frequency compression is faster at every size, and the gap grows with the corpus.
It is 11 times faster at 2 MB and 17 times faster at 8 MB.
From 32 MB up minbpe's times are estimates, and the gap keeps growing: about 34 times at 32 MB and 42 times at 128 MB.
At 512 MB minbpe would take about 37 hours, against 26 minutes for frequency compression.
minbpe's merges read every occurrence, so its time grows in step with the text.
Frequency compression's merges read only the distinct pretokens, and a bigger corpus mostly repeats pretokens it has already seen.

{{< bpefig "freq-time" >}}

Almost all of the saving is in the merge loop.
At 8 MB, pretokenisation takes a few seconds in both, while the merges drop from 26 minutes to 88 seconds.

{{< bpefig "freq-phases" >}}

Memory is a different story.
The code still reads the whole corpus and builds the full list of pretokens before counting them, so peak memory grows in step with the text.
It is about 25 bytes for every byte of text: 50.4 GiB for the 2 GB prefix.
At that rate, the full 11.9 GB training file would need about 280 GiB, more than the machine has.

{{< bpefig "freq-memory" >}}

The next page fixes this by pretokenising the corpus one chunk at a time.
