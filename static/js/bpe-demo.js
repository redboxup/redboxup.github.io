/* ============================================================
   bpe-demo.js — byte-pair encoding, one merge at a time.

   Loaded only by the `bpedemo` shortcode, so only on pages that
   use the demo. No library, no build step.

   The demo works on one fixed sentence, which the shortcode puts
   in the figure's data-text attribute. On load, this file trains
   BPE on that sentence all the way to the end and keeps every
   step. The buttons then only choose which step to show, so Back
   is free.

   The training is the post's Algorithm 1, at toy scale:

     1. SPLIT   cut the sentence into words with GPT-2's regex,
                then each word into single characters.
     2. COUNT   count every adjacent pair inside every word.
     3. MERGE   join the most frequent pair wherever it occurs,
                then go back to 2. Stop when no pair appears
                twice.

   Real BPE starts from all 256 bytes. This starts from the
   characters in the sentence. For plain English text that is
   the same thing, and it keeps the merge list readable.
   ============================================================ */

(function () {
  "use strict";

  /* GPT-2's split pattern, the same one gpt2-bpe.js uses. The
     optional leading space in ' ?\p{L}+' is why a space belongs
     to the word after it: " like" is one word, so a merge never
     crosses a space. */
  var PATTERN =
    /'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu;

  /* Spaces are drawn as '·', as in the tokeniser figure. */
  function show(text) {
    return text.replace(/ /g, "·");
  }

  /* ---------------------------------------------------------
     A token is { t: its text, c: its colour, 0 to 4 }. A word
     is a list of tokens. A token made by the latest merge also
     has fresh: true, which the CSS underlines.
     --------------------------------------------------------- */

  /* STEP 2: count every adjacent pair, inside each word only.
     The key joins the two halves with an invisible character,
     so the pair "to" + "ke" can't be confused with "t" + "oke". */
  function countPairs(words) {
    var counts = new Map();
    for (var w = 0; w < words.length; w++) {
      var word = words[w];
      for (var i = 0; i < word.length - 1; i++) {
        var key = word[i].t + "\u0000" + word[i + 1].t;
        var pair = counts.get(key);
        if (!pair) {
          pair = { a: word[i].t, b: word[i + 1].t, n: 0 };
          counts.set(key, pair);
        }
        pair.n += 1;
      }
    }
    return counts;
  }

  /* The most frequent pair. Ties go to the larger pair, as in
     Algorithm 4 of the post: compare the left halves first, then
     the right. */
  function maxPair(counts) {
    var best = null;
    counts.forEach(function (p) {
      if (
        !best ||
        p.n > best.n ||
        (p.n === best.n && (p.a > best.a || (p.a === best.a && p.b > best.b)))
      ) {
        best = p;
      }
    });
    return best;
  }

  /* STEP 3: the post's Replace. Scan the word left to right and
     join each a, b into one token. The new token keeps the colour
     of its left half, so every other token keeps its colour and
     only the merged ones change from one step to the next. */
  function replace(word, a, b) {
    var out = [];
    for (var i = 0; i < word.length; i++) {
      if (i < word.length - 1 && word[i].t === a && word[i + 1].t === b) {
        out.push({ t: a + b, c: word[i].c, fresh: true });
        i += 1; // skip the right half: it is inside the new token
      } else {
        out.push({ t: word[i].t, c: word[i].c });
      }
    }
    return out;
  }

  /* Training, run once at load. steps[k] is the sentence after k
     merges, and steps[k].merge is the merge that made it (none
     for step 0). */
  function train(text) {
    var at = 0;
    var words = (text.match(PATTERN) || []).map(function (w) {
      return Array.from(w, function (ch) {
        return { t: ch, c: at++ % 5 }; // colours cycle, as in the tokeniser
      });
    });

    var steps = [{ words: words, merge: null }];
    for (;;) {
      var best = maxPair(countPairs(words));
      if (!best || best.n < 2) break; // no pair appears twice: done
      words = words.map(function (w) {
        return replace(w, best.a, best.b);
      });
      steps.push({ words: words, merge: best });
    }
    return steps;
  }

  /* --- drawing --------------------------------------------- */

  function el(tag, className, text) {
    var e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /* A token's name, small, as in "t + o → to". */
  function chip(text) {
    return el("code", "", show(text));
  }

  function plural(n, one, many) {
    return n + " " + (n === 1 ? one : many);
  }

  /* "t + o → to", as three chips. */
  function mergeParts(m) {
    return [chip(m.a), " + ", chip(m.b), " → ", chip(m.a + m.b)];
  }

  /* The tokens, one coloured span each, clearing out the old ones
     without using innerHTML. Each token keeps the colour it was
     given in training. If that would match a neighbour, it moves
     to the next colour that matches neither, so a boundary
     between two tokens never disappears. */
  function drawTokens(out, words) {
    var flat = [].concat.apply([], words); // all words, one list
    var prev = -1;
    out.textContent = "";
    for (var i = 0; i < flat.length; i++) {
      var c = flat[i].c;
      var next = i + 1 < flat.length ? flat[i + 1].c : -1;
      while (c === prev || c === next) c = (c + 1) % 5;
      var cls = "tok tok-c" + c + (flat[i].fresh ? " bpe-new" : "");
      out.appendChild(el("span", cls, show(flat[i].t)));
      prev = c;
    }
    return flat.length;
  }

  /* --- one figure ------------------------------------------ */

  function setUp(figure) {
    var text = figure.getAttribute("data-text");
    var steps = train(text);
    var last = steps.length - 1;
    var alphabet = new Set(Array.from(text)).size; // distinct characters
    var k = 0; // the step on screen

    function find(selector) {
      return figure.querySelector(selector);
    }
    var stepLine = find(".bpe-step");
    var count = find(".tok-count");
    var out = find(".tok-out");
    var back = find(".bpe-back");
    var next = find(".bpe-next");
    var reset = find(".bpe-reset");
    var note = find(".bpe-note");
    var vocab = find(".bpe-vocab");
    var list = find(".bpe-list");
    var empty = find(".bpe-empty");

    function draw() {
      /* The header: which merge made this step. */
      stepLine.textContent = "";
      if (k === 0) {
        stepLine.textContent = "Every character is its own token";
      } else {
        var m = steps[k].merge;
        stepLine.append("Merge " + k + " of " + last + ": ");
        stepLine.append.apply(stepLine, mergeParts(m));
        stepLine.append(", " + plural(m.n, "time", "times"));
      }

      var size = drawTokens(out, steps[k].words);
      count.textContent = plural(size, "token", "tokens");

      /* The merges learnt so far, newest marked. */
      list.textContent = "";
      for (var i = 1; i <= k; i++) {
        var li = el("li", i === k ? "bpe-latest" : "");
        li.appendChild(el("span", "bpe-n", String(i)));
        li.append.apply(li, mergeParts(steps[i].merge));
        list.appendChild(li);
      }
      empty.hidden = k > 0;
      vocab.textContent =
        "vocabulary: " + alphabet + " characters + " + plural(k, "merge", "merges");

      back.disabled = k === 0;
      reset.disabled = k === 0;
      next.disabled = k === last;
      note.textContent = k === last ? "Done: no pair appears twice now." : "";
    }

    /* A disabled button can't keep keyboard focus, so when the
       one in use switches off, focus moves to one that still
       works instead of being dropped. */
    next.addEventListener("click", function () {
      if (k < last) k += 1;
      draw();
      if (k === last) reset.focus();
    });
    back.addEventListener("click", function () {
      if (k > 0) k -= 1;
      draw();
      if (k === 0) next.focus();
    });
    reset.addEventListener("click", function () {
      k = 0;
      draw();
      next.focus();
    });

    draw(); // replaces the unsplit sentence, and enables the buttons
  }

  document.querySelectorAll(".bpe-demo").forEach(setUp);
})();
