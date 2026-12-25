---
title: "Parallel BPE"
math: true
---
[Idea: count words in parallel, chunk by chunk, without loading the whole file. Only `Pretokenise` changes again, and it reuses Algorithm 2b for each chunk.]

<div class="algo">
  <p class="algo-title"><span><b>Algorithm 2c</b> $\operatorname{Pretokenise}(T, S, R)$, in parallel</span><span class="rep">replaces Algorithm 2b</span></p>
  <ol>
    <li><span>$(T^{(1)}, \dots, T^{(q)}) \leftarrow \operatorname{Chunk}(T, q)$</span><span class="why">cuts at <code>&lt;|endoftext|&gt;</code></span></li>
    <li><span><b>for</b> $j = 1, \dots, q$, in parallel, <b>do</b></span></li>
    <li class="in"><span>$D_j \leftarrow$ Algorithm 2b on $T^{(j)}$</span><span class="why">one worker per chunk</span></li>
    <li><span>$D \leftarrow D_1 + \dots + D_q$</span><span class="why">add weights of equal words</span></li>
    <li><span><b>return</b> $D$</span></li>
  </ol>
</div>

$\operatorname{Chunk}$ splits the file into $q$ pieces of about equal size, then moves each cut forward to the next `<|endoftext|>`, so no word is split across two chunks. Each worker reads its own chunk from disk. The main process never holds the whole text, only the counts. $q$ and the number of workers are settings.

<p class="algo-code">In the code: <code>find_chunk_boundaries</code>, <code>process_chunk</code> and <code>parallel_process_chunks</code> in <code>chunking.py</code>.</p>

<details class="analysis">
<summary><span class="what">Time and memory</span><span class="res">$O(n/W + KL)$ time · $O(Wn/q + L)$ memory</span></summary>

**Symbols.** $W$ is the number of workers and $q$ the number of chunks, with $q \ge W$. $n$, $K$ and $L$ as before.

| Step | Runs | Time per run | Memory |
| --- | --- | --- | --- |
| Pretokenise one chunk | $q$ times, $W$ at once | $O(n/q)$ | $O(n/q)$ per worker |
| Add up the chunk counts | once | $O(qL)$ at most | $O(L)$ |
| The merge loop | as in frequencybpe | $O(KL)$ | $O(L)$ |

**Time.** Workers take chunks $W$ at a time, so pretokenising takes $\lceil q/W \rceil$ rounds of $O(n/q)$ each, which is $O(n/W)$ when $W$ divides $q$. With 36 chunks, 16 workers need three rounds and 18 need two, which is why 18 workers beat 16 in the workers figures. The merge loop is unchanged and runs on one core, so it caps the speed-up: for 2 GiB, pretokenising took 57.6 s and the merges 60 min.

**Memory.** The main process never loads the text. It holds only $D$. The peak is in the workers: each holds its chunk about three times over, as the raw bytes, the decoded string and the pieces after the split. Python also stores a string at 1, 2 or 4 bytes per character, set by its widest character, so a single emoji makes a decoded chunk four times its size in bytes.

**Measured.** The peak is 53.7 GiB for 8 GiB, with 16 workers and 512 MiB chunks: about 7 bytes per byte of the chunks in progress. That is an upper bound, since memory shared between workers is counted once per worker. The runs used more chunks for bigger files, which kept each chunk near 512 MiB, so the peak hardly grew after that: 55.0 GiB for the full 11.9 GB file.

</details>
