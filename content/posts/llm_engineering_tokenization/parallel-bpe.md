---
title: "Parallel Pretokenisation"
math: true
---
Frequency compression made the merges cheap, but it left pretokenisation as it was.
Algorithm 2b still reads the whole corpus into memory and works through it on a single core.

Memory is the bigger problem.
In the frequency compression code, peak memory is about 25 bytes for every byte of text, so 2 GiB of text needs 50.4 GiB of memory.

Both problems have the same fix, because a frequency count can be split up.
Count the words in each half of a book, add the two counts together, and you get the count for the whole book.
So we cut the corpus into chunks, count each chunk on its own, and add up the counts at the end.
The chunks can be counted at the same time on different cores, and no single process ever needs the whole file in memory.

There is one catch: a cut must never fall in the middle of a word.
If it did, the two halves would be counted as two different words.
So we only cut just before an `<|endoftext|>`, where Algorithm 2b would split the text anyway.

Only $\operatorname{Pretokenise}$ changes.
It still returns the counter $F$, so $\operatorname{CountPairs}$, $\operatorname{MaxPair}$ and $\operatorname{Merge}$ are the same as in frequency compression.

## Parallel Pretokenisation

Algorithm 2c first decides where to cut the file.
It then hands each chunk to a worker, a separate process running on its own core.
Each worker runs Algorithm 2b on its chunk and returns a counter, and the counters are added up at the end.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 2c</b> $\operatorname{Pretokenise}(T, R)$, in parallel</span><span class="rep">replaces Algorithm 2b</span></p>
  <ol>
    <li><span>$(b_0, \dots, b_q) \leftarrow \operatorname{FindBoundaries}(T, q)$</span><span class="why">Algorithm 6: byte positions, not text</span></li>
    <li><span><b>for</b> $j = 1, \dots, q$, in parallel, <b>do</b></span></li>
    <li class="in"><span>$T^{(j)} \leftarrow$ bytes $b_{j-1}$ up to $b_j$ of $T$, read from disk</span><span class="why">one worker per chunk</span></li>
    <li class="in"><span>$F_j \leftarrow \operatorname{Pretokenise}(T^{(j)}, R)$</span><span class="why">Algorithm 2b on one chunk</span></li>
    <li><span>$F \leftarrow F_1 + \dots + F_q$</span><span class="why">add the frequencies of equal pretokens</span></li>
    <li><span><b>return</b> $F$</span></li>
  </ol>
</div>

Line 1 returns positions in the file, not text.
$\operatorname{FindBoundaries}$, in the next section, chooses them so that each cut falls just before an `<|endoftext|>`.

Line 3 is what keeps memory down.
Each worker reads only its own chunk from disk, and the main process never reads the text at all.
All it receives is the counters.

Line 5 adds the counters together.
A pretoken that appears in several chunks has an entry in each of their counters, and its frequencies are added.
Since no pretoken crosses a cut, the result is exactly the $F$ that Algorithm 2b would give on the whole file.

$q$, the number of chunks, and the number of workers are settings we choose.
There can be more chunks than workers: when a worker finishes one chunk, it picks up the next.

<p class="algo-code">In the code: <code>process_chunk</code> and <code>parallel_process_chunks</code> in <code>chunking.py</code>.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(n/W + KL)$ time · $O(Wn/q + L)$ memory</span></summary>

**Symbols.** $W$ is the number of workers and $q$ the number of chunks, with $q \ge W$. $n$, $K$ and $L$ are as before.

| Step | Runs | Time per run | Memory |
| --- | --- | --- | --- |
| Pretokenise one chunk | $q$ times, $W$ at once | $O(n/q)$ | $O(n/q)$ per worker |
| Add up the chunk counts | once | $O(qL)$ at most | $O(L)$ |
| The merge loop | as in frequency compression | $O(KL)$ | $O(L)$ |

**Time.** The workers take the chunks $W$ at a time, so pretokenising takes $\lceil q/W \rceil$ rounds of $O(n/q)$ each. That is $O(n/W)$ when $W$ divides $q$. The rounds explain a result in the workers figures: with 36 chunks, 16 workers need three rounds but 18 need only two, so 18 workers are faster. The merge loop is unchanged and still runs on one core, which limits the overall speed-up. For 2 GiB, pretokenising took 57.6 s and the merges took 60 min.

**Memory.** The main process never loads the text and holds only $F$. The peak is in the workers. Each one holds its chunk about three times over: as raw bytes, as the decoded string, and as the pieces after the split. Python also stores a string at 1, 2 or 4 bytes per character, depending on its widest character, so a single emoji makes a decoded chunk four times its size in bytes.

**Measured.** With 16 workers and 512 MiB chunks, the peak is 53.7 GiB for 8 GiB of text, about 7 bytes for every byte of the chunks in progress. That is an upper bound, because memory shared between workers is counted once for each worker. Bigger files were run with more chunks, so each chunk stayed near 512 MiB and the peak hardly grew: 55.0 GiB for the full 11.9 GB file.

</details>


## Find Boundaries

We want $q$ chunks of about the same size, so that the workers finish at about the same time.
The simplest cuts are evenly spaced: at $0$, $n/q$, $2n/q$ and so on, where $n$ is the size of the file in bytes.
But an evenly spaced cut can land in the middle of a word.
It can even land in the middle of a character, since UTF-8 uses up to four bytes for one character, and then the worker couldn't decode its chunk at all.
So $\operatorname{FindBoundaries}$ moves each cut forward to the next `<|endoftext|>`.

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 6</b> $\operatorname{FindBoundaries}(T, q)$</span></p>
  <p class="algo-io"><b>Input:</b> a text corpus $T$, which is $n$ bytes long, and $q$, the number of chunks to divide it into<br>
  <b>Output:</b> the chunk boundaries $b_0 \lt b_1 \lt \dots \lt b_q$, as byte positions in $T$</p>
  <ol>
    <li><span>$s \leftarrow \lfloor n / q \rfloor$</span><span class="why">target chunk size, in bytes</span></li>
    <li><span>$b_i \leftarrow i \cdot s$ for $i = 0, \dots, q - 1$, and $b_q \leftarrow n$</span><span class="why">evenly spaced first guesses</span></li>
    <li><span><b>for</b> $i = 1, \dots, q - 1$ <b>do</b></span></li>
    <li class="in"><span><b>while</b> $b_i \lt n$ <b>do</b></span></li>
    <li class="in2"><span><b>if</b> the 4 KB of $T$ from $b_i$ hold an <code>&lt;|endoftext|&gt;</code>, set $b_i$ to its start and go to the next $i$</span></li>
    <li class="in2"><span>$b_i \leftarrow b_i + 4096$</span><span class="why">not found: look 4 KB further</span></li>
    <li class="in"><span>$b_i \leftarrow n$</span><span class="why">no token after the guess</span></li>
    <li><span><b>return</b> the distinct values among $b_0, \dots, b_q$, in order</span><span class="why">may be fewer than $q + 1$</span></li>
  </ol>
</div>

Line 1 doesn't need to read the file, because the operating system records every file's size.

Lines 4–7 start at a guess and read forward 4 KB at a time until they find an `<|endoftext|>`.
The cut then moves to the start of that token.
There is usually one close by, so each boundary costs a few kilobytes of reading, not a pass over the file.
A token can also straddle two blocks, with its first bytes at the end of one and the rest at the start of the next.
The code handles this by keeping the last few bytes of each block and putting them in front of the next one.

Each chunk runs from one boundary up to, but not including, the next.
So every chunk after the first starts with an `<|endoftext|>`, and $\operatorname{Split}$ in Algorithm 2b removes it, just as it would in the whole file.

Two guesses can move forward to the same token, for example when one document is longer than a whole chunk.
They then become a single boundary, which is why line 8 keeps only the distinct values, and there are fewer chunks than asked for.

<p class="algo-code">In the code: <code>find_chunk_boundaries</code> in <code>chunking.py</code>.</p>


## Experiments

The setup is the same as on the frequency compression page: growing prefixes of OpenWebText, a vocabulary of 1,000 tokens, and the same machine.
The runs here also go on to 8 GB and to the full 11.9 GB training file.
Pretokenisation uses Algorithm 2c, and the merge loop is the one from frequency compression, unchanged.

Memory is what this page set out to fix.
At the 2 GB prefix, peak memory falls from 50.4 GiB to 14.9 GiB.
More importantly, it stops growing with the corpus.
The peak is now set by the workers, each holding one chunk, so from 8 GB to the full file it barely moves: 53.7 GiB, then 55.0 GiB.

{{< bpefig "par-memory" >}}

Pretokenising also gets much faster: at the 2 GB prefix, it drops from 14 minutes to under a minute.
But the run as a whole is only about 19% shorter.
The merge loop hasn't changed and still runs on one core, and it is now 98% of the time.

{{< bpefig "par-phases" >}}

How much faster pretokenising gets depends on the number of workers.
Doubling the workers almost halves the time up to 4 workers, and helps less after that.
18 workers beat 16 because the file was cut into 36 chunks.
16 workers need three rounds, and in the last round most of them wait, while 18 workers need exactly two.
Past 18, the machine runs out of physical cores.

{{< bpefig "par-workers" >}}

Pretokenisation is no longer the problem; the merge loop is.
The next page makes it incremental, so that each merge only touches the words that contain the merged pair.
