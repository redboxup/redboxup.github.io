/* ============================================================
   gpt2-bpe.js — GPT-2's tokeniser, in the browser.

   Loaded only by the `tokeniser` shortcode, so only on pages
   that actually use the figure. No library, no build step.

   Three stages, which are the three stages of the real thing:

     1. SPLIT   cut the text into words with GPT-2's regex.
     2. BYTES   turn each word into bytes, then show each byte
                as a printable character.
     3. MERGE   glue pairs back together using the 50,000
                learnt merge rules in /data/gpt2-merges.txt.
                This is byte-pair encoding.

   Stage 3 is the interesting one and it is about 25 lines.
   ============================================================ */

(function () {
  "use strict";

  /* ---------------------------------------------------------
     STAGE 1 — the pre-split pattern.

     This is GPT-2's own regular expression, unchanged. Read it
     as a list of alternatives, tried left to right:

       'd 'll 'm ...      English contractions, kept whole
       ' ?\p{L}+'         letters, with an optional leading space
       ' ?\p{N}+'         digits, with an optional leading space
       ' ?[^\s\p{L}\p{N}]+'  punctuation runs
       '\s+(?!\S)'        trailing whitespace
       '\s+'              any other whitespace

     The optional leading space is the whole reason a token is
     usually written " the" and not "the": the space belongs to
     the word that follows it.
     --------------------------------------------------------- */
  var PATTERN =
    /'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu;

  /* ---------------------------------------------------------
     STAGE 2 — the byte alphabet.

     A token is a sequence of BYTES, but bytes 0-32 are control
     characters with no visible form, which would make the merge
     list unreadable and unprintable. So GPT-2 maps every byte to
     some printable character: the 188 bytes that are already
     printable map to themselves, and the other 68 are shifted up
     into an unused block of Unicode.

     The famous consequence: byte 32 (a space) becomes 'Ġ'. That
     is why the merge file is full of them.
     --------------------------------------------------------- */
  function byteAlphabet() {
    var bytes = [];
    var i;
    for (i = 33; i <= 126; i++) bytes.push(i); // ! .. ~
    for (i = 161; i <= 172; i++) bytes.push(i); // ¡ .. ¬
    for (i = 174; i <= 255; i++) bytes.push(i); // ® .. ÿ

    var chars = bytes.slice(); // these map to themselves
    var shifted = 0;
    for (i = 0; i < 256; i++) {
      if (bytes.indexOf(i) === -1) {
        bytes.push(i);
        chars.push(256 + shifted); // park it above U+0100
        shifted++;
      }
    }

    var toChar = {}; // byte  -> printable character
    var toByte = {}; // character -> byte  (for showing it back)
    for (i = 0; i < bytes.length; i++) {
      var ch = String.fromCharCode(chars[i]);
      toChar[bytes[i]] = ch;
      toByte[ch] = bytes[i];
    }
    return { toChar: toChar, toByte: toByte };
  }

  var ALPHABET = byteAlphabet();

  /* ---------------------------------------------------------
     STAGE 3 — the merge loop. This is BPE itself.

     `ranks` maps a pair like "Ġ t" to its line number in the
     merge file. A low number means the pair was merged early
     during training, which means it was common.

     Repeatedly: find the lowest-ranked adjacent pair anywhere in
     the word, merge every occurrence of it, and look again. Stop
     when no adjacent pair appears in the list at all. What is
     left is the token sequence.
     --------------------------------------------------------- */
  function merge(word, ranks) {
    var parts = Array.from(word); // start from single characters
    if (parts.length < 2) return parts;

    for (;;) {
      var bestRank = Infinity;
      var bestAt = -1;

      for (var i = 0; i < parts.length - 1; i++) {
        var rank = ranks.get(parts[i] + " " + parts[i + 1]);
        if (rank !== undefined && rank < bestRank) {
          bestRank = rank;
          bestAt = i;
        }
      }

      if (bestAt === -1) break; // nothing left to merge: done

      var left = parts[bestAt];
      var right = parts[bestAt + 1];
      var out = [];
      var j = 0;
      while (j < parts.length) {
        if (j < parts.length - 1 && parts[j] === left && parts[j + 1] === right) {
          out.push(left + right);
          j += 2;
        } else {
          out.push(parts[j]);
          j += 1;
        }
      }
      parts = out;
    }
    return parts;
  }

  /* --- the three stages, run in order ---------------------- */
  function tokenise(text, ranks, cache) {
    var words = text.match(PATTERN) || [];
    var tokens = [];

    for (var i = 0; i < words.length; i++) {
      var word = words[i];

      /* Stage 2: UTF-8 bytes, then the printable alphabet. */
      var encoded = "";
      var utf8 = new TextEncoder().encode(word);
      for (var b = 0; b < utf8.length; b++) {
        encoded += ALPHABET.toChar[utf8[b]];
      }

      /* Stage 3, with a cache: the same word in the same text
         always splits the same way, so do it once. */
      var pieces = cache.get(encoded);
      if (pieces === undefined) {
        pieces = merge(encoded, ranks);
        cache.set(encoded, pieces);
      }
      tokens = tokens.concat(pieces);
    }
    return tokens;
  }

  /* ---------------------------------------------------------
     Turning a token back into something readable.

     A token is a run of bytes and may be half of a character —
     an emoji is four bytes and often several tokens — so the
     bytes are decoded leniently and anything incomplete shows as
     '�'. Spaces are drawn as '·' so a leading space, which
     is the point of half the examples, is actually visible.
     --------------------------------------------------------- */
  var DECODER = new TextDecoder("utf-8", { fatal: false });

  function readable(token) {
    var bytes = new Uint8Array(token.length);
    for (var i = 0; i < token.length; i++) {
      bytes[i] = ALPHABET.toByte[token[i]];
    }
    return DECODER.decode(bytes)
      .replace(/ /g, "·")
      .replace(/\n/g, "⏎");
  }

  /* --- drawing the figure ---------------------------------- */
  function render(figure, tokens) {
    var out = figure.querySelector(".tok-out");
    var count = figure.querySelector(".tok-count");

    out.textContent = ""; // clear, without using innerHTML
    for (var i = 0; i < tokens.length; i++) {
      var span = document.createElement("span");
      span.className = "tok tok-c" + (i % 5); // cycle 5 colours
      span.textContent = readable(tokens[i]);
      out.appendChild(span);
    }

    count.textContent =
      tokens.length === 1 ? "1 token" : tokens.length + " tokens";
  }

  /* ---------------------------------------------------------
     Start-up.

     The merge file is ~456 KB (about 200 KB over the wire, since
     it is served gzipped), so it is fetched once and shared by
     every figure on the page. Until it arrives the figures show
     the static example already in the HTML, which is also what a
     reader with JavaScript turned off sees.
     --------------------------------------------------------- */
  var figures = document.querySelectorAll(".tok-figure");
  if (!figures.length) return;

  var source = figures[0].getAttribute("data-merges");

  fetch(source)
    .then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.text();
    })
    .then(function (body) {
      var ranks = new Map();
      var lines = body.split("\n");
      for (var i = 0; i < lines.length; i++) {
        if (lines[i]) ranks.set(lines[i], i);
      }

      var cache = new Map();

      figures.forEach(function (figure) {
        var box = figure.querySelector(".tok-input");

        var update = function () {
          render(figure, tokenise(box.value, ranks, cache));
        };

        box.addEventListener("input", update);
        box.removeAttribute("readonly"); // live now: let them type
        figure.classList.add("is-ready");
        update(); // replace the static example
      });
    })
    .catch(function (error) {
      figures.forEach(function (figure) {
        var note = figure.querySelector(".tok-count");
        if (note) note.textContent = "could not load the merge list";
      });
      console.error("gpt2-bpe:", error);
    });
})();
