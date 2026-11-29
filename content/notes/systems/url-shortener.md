---
title: "URL shortener"
blurb: "The standard first case study. Read-heavy, cache-friendly, and the ID scheme is the only real decision."
kind: case-study
weight: 10
confidence: ok
---

## Requirements

**Functional.** Shorten a long URL to a short code; redirect a code to its
URL; optionally let the user pick a custom code; optionally expire a link.

**Non-functional.** Redirects must be fast (sub-100ms) and highly available —
a broken redirect breaks someone else's page. Shortening can be slower.
Codes are permanent once issued.

**Out of scope.** Analytics, abuse detection, auth. Say so explicitly rather
than let them creep in.

## The numbers

Assume 100M new links per day.

| Quantity        | Working                           | Result        |
| --------------- | --------------------------------- | ------------- |
| Write QPS       | $10^8 / 86400$                    | ~1,160/s      |
| Read QPS        | 100:1 read:write ratio            | ~116,000/s    |
| Storage/row     | code + URL + metadata             | ~500 B        |
| Storage/year    | $10^8 \times 365 \times 500$ B    | ~18 TB/year   |
| Codes needed    | $10^8 \times 365 \times 10$ years | $3.65 \times 10^{11}$ |

Code length: base62 gives $62^7 \approx 3.5 \times 10^{12}$, comfortably
above $3.65 \times 10^{11}$. **Seven characters.**

The 100:1 ratio is the number that decides the architecture. It makes this a
caching problem, not a database problem.

## Design

```
client → CDN/LB → redirect service → cache (Redis) → KV store
                → shorten service  → ID generator  → KV store
```

Two separate services because their load profiles differ by 100×, so they
scale independently.

**Store.** Key–value, keyed by code. No joins, no scans, no transactions
across keys — so a relational database buys nothing here. Partition by hash
of the code, which distributes evenly for free because codes are opaque.

**Cache.** At 116k reads/s with a long-tailed popularity distribution, a
20% memory-to-data ratio gets a very high hit rate. LRU, read-through.

**Redirect.** HTTP 301 is cached by the browser forever — fewer hits for you,
but you lose the ability to change or expire the link. HTTP 302 keeps control
and costs traffic. Pick 302 unless the numbers force otherwise; you can't
undo a 301 someone has cached.

## The ID scheme — the actual decision

| Approach               | Pro                          | Con                                             |
| ---------------------- | ---------------------------- | ----------------------------------------------- |
| Hash the URL, truncate | stateless, dedupes for free  | collisions need a check-and-retry loop          |
| Global counter, base62 | no collisions ever           | single point of contention and failure          |
| Counter ranges per host | no contention, no collisions | gaps on host death; codes become guessable      |
| Random + collision check | unguessable                | an extra read per write; slows as space fills   |

**Choose counter ranges** (each host leases a block of a million from a
coordinator). It removes the hot path's dependency on coordination entirely.
The cost is sequential-ish codes, which leak volume and let people enumerate
links — fix that by permuting the counter with a block cipher before base62
encoding, not by switching to random.

## The bottleneck

Not the database, and not the application tier. It's **cache misses on cold
keys** during a traffic spike — a link going viral means 100k requests/s for
one key that isn't cached yet, hitting a single partition.

Mitigations, cheapest first: request coalescing so N concurrent misses become
one backend read; then replicate hot keys across cache nodes; then put the
long tail behind the CDN.

## Tradeoffs I'd defend

- **KV over relational.** No access pattern needs a join. Revisit only if
  per-user link management becomes a requirement.
- **302 over 301.** Trading bandwidth for the ability to expire a link. A 301
  is irreversible in a way that will eventually matter.
- **Eventual consistency on writes.** A newly created link failing to resolve
  for ~100ms is acceptable; a redirect being slow is not.

## Questions I'd be asked

<details>
<summary>How do you handle custom codes alongside generated ones?</summary>

Same keyspace, but custom codes need a conditional write (insert-if-absent)
to reject duplicates, which generated codes don't. Reserve a prefix or a
length for custom codes so the generator can never collide with one — that
removes the need for the generator to check anything at all.

</details>

<details>
<summary>How would you expire links without scanning the table?</summary>

Store an expiry timestamp on the row and let the store's native TTL evict it.
Check expiry on read as well, since TTL eviction is not instant. Never run a
scan job for this — at 18 TB/year the scan is the problem.

</details>

<details>
<summary>What breaks first if traffic grows 10×?</summary>

Cache memory, before anything else. Read QPS goes to 1.16M/s; keeping the hit
rate requires 10× the cache tier, and at that point the hot-key problem above
stops being an edge case and becomes the steady state.

</details>
