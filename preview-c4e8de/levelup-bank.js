/* THE BANKED STACK (Ang's decision 2026-12-17: "I like the stacked idea, lock it up"; mockup approved for the
   build the same night). One pink coin per target reached, stacked; a split-flap count beside it; a small grey
   tag when a trade that banked a target has ended. Built from the approved mockup (LevelUp_TP_stack_mockup.html)
   and matching it on purpose - looks get tuned later, in the mockup first.

   ONE FILE FOR BOTH PAGES, like levelup-words.js: the board card (mini), the Active Now tile (mini) and the
   detail page (.is-large) all call LevelUpBank.render(). The CSS lives in here too and is injected once, so
   there is exactly one copy of the coin anywhere in the codebase.

   WHAT IT TAKES (four facts, nothing else - see the plan's section 3):
     LevelUpBank.render(el, { reached, total, reachedAt, stoppedAt }, { key, still })
       reached    targets reached, 0..total
       total      targets the setup defined (3, or 2, or 1). Coin number `total` carries the gold rim.
       reachedAt  one timestamp per target reached (carried, not drawn: the ladder prints the times)
       stoppedAt  when the trade ended after banking at least one target, else null
       key        WHICH TRADE this element shows (asset|side|instance|surface). The board rebuilds every card
                  every 60 seconds, so "have I shown this before" cannot live on the element the way the
                  mockup did it - it lives here, per key, for the life of the page. Same behaviour as the
                  mockup, different plumbing (Ang agreed 2026-12-18).
       still      true = paint the final state with no motion (tests, and the mockup's refresh button)

   WHAT MOVES (the plan's section 2, verbatim in behaviour):
     - first time a trade is seen on this page: nothing moves, except on a COMPLETE trade, where the gold coin
       drops again (Ang's rule: "every time somebody clicks in or out"). That drop waits until the card is on
       screen (Ang, 2026-12-18: 14 completed cards sit far below the fold; a drop nobody sees is noise), and
       it happens once per page visit per trade. A page restored from the back-forward cache counts as a new
       visit (pageshow persisted), which is the "clicks out and back" case on an iPhone.
     - a target hits while the page is open (reached went up for a key we have seen): the new coin drops, the
       count flips when it lands; two in one update drop 120ms apart and the count flips once.
     - the last target hits while the page is open: gold coin drops, each coin shines once bottom to top, the
       sparkle twinkles once, and `lu-bank-complete` fires once on the element. Nothing listens to it yet:
       the board has no streamer (the one on the shelved pie branch never shipped). Ang 2026-12-18: the shine
       and sparkle are the celebration in this fix.
     - the stop hits after banking: no coin motion; the grey tag fades in. Stopped with nothing banked: the
       element hides itself and the card's existing STOPPED treatment stands.
     - reached goes down (a feed correction): coins removed, digit set, no motion.
     - prefers-reduced-motion: nothing moves, ever.

   WORDS: only the count and the tag, both from levelup-words.js BANK (`of`, `no_longer_valid`). The tag's
   phrase is PROVISIONAL - Chelsea confirms it (it is also her phrase for a watch that never triggered, see
   CURRENT_STATE). The count is a fact and needs no approval. */
(function (root) {
  'use strict';

  var CSS = [
    '.lu-bank{--pink:#FA0398;--pink-hi:#ff7ccb;--pink-lo:#a50265;--pink-deep:#6a0140;--flap:#1d1a23;--flap-hinge:#000;--flap-fg:#fff;--flap-muted:#b9b0c3;--flap-faint:#7f768b;--plate:rgba(30,6,22,.11);--tag:#6f6779;--mark-ink:#2a0019;',
    '  --lu-mark:url("bb_mark.png");',
    '  display:inline-flex;flex-wrap:wrap;max-width:100%;align-items:flex-end;gap:10px;--cw:38px;--ch:13px;--ct:5px;--sep:2px;--fh:22px;--fs:13px;',
    '  font-family:"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace;line-height:1}',
    '.lu-bank.is-large{--cw:86px;--ch:29px;--ct:11px;--sep:3px;--fh:42px;--fs:25px;gap:20px}',
    '.lu-stack{position:relative;isolation:isolate;box-sizing:border-box;display:flex;flex-direction:column-reverse;align-items:center;width:calc(var(--cw) + 10px);height:calc(var(--ch) + var(--ct)*3 + var(--sep)*2 + var(--ch)*.2);padding-bottom:calc(var(--ch)*.2)}',
    '.lu-stack::before{content:"";position:absolute;left:0;right:0;bottom:0;height:calc(var(--ch)*.62);border-radius:50%;background:var(--plate)}',
    '.lu-coin{position:relative;flex:none;width:var(--cw);height:calc(var(--ch) + var(--ct))}',
    '.lu-coin + .lu-coin{margin-bottom:calc(var(--sep) - var(--ch))}',
    '.lu-coin:nth-child(2){left:calc(var(--cw)*.04)}',
    '.lu-coin:nth-child(3){left:calc(var(--cw)*-.03)}',
    '.lu-coin::before{content:"";position:absolute;left:0;right:0;top:calc(var(--ch)/2);bottom:0;box-shadow:0 calc(var(--sep) - .5px) 0 rgba(18,0,11,.78);border-radius:0 0 calc(var(--cw)/2) calc(var(--cw)/2) / 0 0 calc(var(--ch)/2) calc(var(--ch)/2);',
    '  background:repeating-linear-gradient(90deg,rgba(0,0,0,.26) 0 1px,transparent 1px 3px),linear-gradient(90deg,var(--pink-deep),var(--pink-lo) 16%,var(--pink) 44%,var(--pink-hi) 55%,var(--pink-lo) 84%,var(--pink-deep))}',
    '.lu-coin::after{content:"";position:absolute;left:0;right:0;top:0;height:var(--ch);border-radius:50%;background:radial-gradient(ellipse at 36% 28%,var(--pink-hi) 0%,var(--pink) 46%,#d3027e 100%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.38)}',
    '.lu-mark{position:absolute;left:0;right:0;top:0;height:var(--ch);z-index:1;--m-size:84% 82%;--m-bold:calc(var(--cw)*.003)}',
    '.lu-mark::before,.lu-mark::after{content:"";position:absolute;inset:0;-webkit-mask-image:var(--lu-mark),var(--lu-mark),var(--lu-mark),var(--lu-mark);mask-image:var(--lu-mark),var(--lu-mark),var(--lu-mark),var(--lu-mark);',
    '  -webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-size:var(--m-size);mask-size:var(--m-size);',
    '  -webkit-mask-position:calc(50% - var(--m-bold)) 46%,calc(50% + var(--m-bold)) 46%,50% calc(46% - var(--m-bold)),50% calc(46% + var(--m-bold));',
    '  mask-position:calc(50% - var(--m-bold)) 46%,calc(50% + var(--m-bold)) 46%,50% calc(46% - var(--m-bold)),50% calc(46% + var(--m-bold))}',
    '.lu-mark::before{display:none}',
    '.lu-mark::after{background:var(--mark-ink);opacity:.93}',
    '.lu-coin:not(:last-child) .lu-mark{display:none}',
    '.lu-coin.is-final::after{box-sizing:border-box;border-style:solid;border-color:transparent;border-width:calc(var(--ch)*.12) calc(var(--cw)*.07);',
    '  background:radial-gradient(ellipse at 36% 28%,var(--pink-hi) 0%,var(--pink) 46%,#d3027e 100%) padding-box,conic-gradient(from 25deg,#fff6c6,#f6c33a 9%,#ffffff 17%,#ecb02a 27%,#fff3b4 38%,#f8cd52 48%,#ffffff 57%,#e9ab22 68%,#fff5c2 79%,#f5c441 90%,#fff6c6) border-box;',
    '  box-shadow:0 0 0 .6px rgba(122,80,0,.6)}',
    '.lu-coin.is-final::before{background:repeating-linear-gradient(90deg,#ffe27a 0 .5px,transparent .5px 3px),linear-gradient(90deg,transparent 0 40%,rgba(255,255,255,.55) 52%,transparent 64%),linear-gradient(90deg,var(--pink-deep),var(--pink-lo) 16%,var(--pink) 44%,var(--pink-hi) 55%,var(--pink-lo) 84%,var(--pink-deep))}',
    '.lu-coin.is-final .lu-mark{--m-size:74% 70%}',
    '.lu-glint{position:absolute;z-index:2;right:calc(var(--cw)*.05);top:calc(var(--ch)*-.2);width:calc(var(--ch)*.78);height:calc(var(--ch)*.78);filter:drop-shadow(0 0 .5px #a56f00) drop-shadow(0 0 calc(var(--ch)*.12) rgba(255,214,90,.9))}',
    '.lu-glint::before,.lu-glint::after{content:"";position:absolute;background:#fffdf2;clip-path:polygon(50% 0,57% 43%,100% 50%,57% 57%,50% 100%,43% 57%,0 50%,43% 43%)}',
    '.lu-glint::before{inset:0}',
    '.lu-glint::after{width:46%;height:46%;left:calc(var(--cw)*-.62);top:calc(var(--ch)*.72)}',
    '.lu-stack.is-complete-once .lu-glint{animation:lu-twinkle .9s ease-out .2s both}',
    '.lu-coin.is-load-drop .lu-glint{animation:lu-twinkle .9s ease-out .62s both}',
    '.lu-bank.is-large .lu-coin:not(.is-final)::after{box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.4)}',
    '.lu-count{display:inline-flex;align-items:center;gap:3px;font-weight:700;font-size:var(--fs);line-height:var(--fh);font-variant-numeric:tabular-nums;color:var(--flap-fg);margin-bottom:calc(var(--ch)*.2)}',
    '.lu-tile{position:relative;display:inline-block;box-sizing:border-box;min-width:calc(var(--fh)*.8);height:var(--fh);padding:0 calc(var(--fh)*.2);text-align:center;background:var(--flap);border-radius:3px;overflow:hidden}',
    '.lu-tile::after{content:"";position:absolute;left:0;right:0;top:50%;height:1px;margin-top:-.5px;z-index:3;background:linear-gradient(90deg,var(--flap-hinge) 0 calc(var(--fh)*.13),transparent calc(var(--fh)*.13) calc(100% - var(--fh)*.13),var(--flap-hinge) calc(100% - var(--fh)*.13))}',
    '.lu-tile.is-word{font-size:.7em;letter-spacing:.08em;color:var(--flap-muted)}',
    '.lu-flap{padding:0;width:calc(var(--fh)*.8);perspective:calc(var(--fh)*5);color:var(--flap-faint)}',
    '.lu-bank.has-banked .lu-flap{color:var(--pink-hi)}',
    '.lu-flap .h{position:absolute;left:0;right:0;height:50%;overflow:hidden;background:var(--flap)}',
    '.lu-flap .h.t{top:0}',
    '.lu-flap .h.b{bottom:0}',
    '.lu-flap .h i{display:block;font-style:normal;height:var(--fh);line-height:var(--fh);text-align:center}',
    '.lu-flap .h.b i{transform:translateY(-50%)}',
    '.lu-flap .h.fold{z-index:2;backface-visibility:hidden}',
    '.lu-flap .h.t.fold{transform-origin:50% 100%;animation:lu-fold-top .2s ease-in forwards}',
    '.lu-flap .h.b.fold{transform-origin:50% 0;transform:rotateX(90deg);animation:lu-fold-bot .2s ease-out .2s forwards}',
    '.lu-stopped{align-self:center;white-space:nowrap;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;font-weight:600;font-size:10px;line-height:1;letter-spacing:.1em;color:var(--tag);border:1px solid currentColor;border-radius:3px;padding:3px 5px;margin-left:2px}',
    '.lu-bank.is-large .lu-stopped{font-size:12px;padding:5px 8px}',
    '.lu-stopped.is-in{animation:lu-fade .25s ease-out both}',
    '.lu-coin.is-dropping{animation:lu-drop .44s cubic-bezier(.3,.7,.3,1) both}',
    '.lu-stack.is-complete-once .lu-coin{animation:lu-shine .75s ease-out both}',
    '.lu-stack.is-complete-once .lu-coin:nth-child(2){animation-delay:.09s}',
    '.lu-stack.is-complete-once .lu-coin:nth-child(3){animation-delay:.18s}',
    '@keyframes lu-drop{0%{transform:translateY(calc(var(--ch)*-2));opacity:0}55%{transform:translateY(0);opacity:1}76%{transform:translateY(calc(var(--ch)*-.17))}100%{transform:none;opacity:1}}',
    '@keyframes lu-fold-top{to{transform:rotateX(-90deg)}}',
    '@keyframes lu-fold-bot{to{transform:rotateX(0)}}',
    '@keyframes lu-shine{0%{filter:brightness(1)}35%{filter:brightness(1.6)}100%{filter:brightness(1)}}',
    '@keyframes lu-fade{from{opacity:0}to{opacity:1}}',
    '@keyframes lu-twinkle{0%{transform:scale(.2) rotate(-30deg);opacity:0}45%{transform:scale(1.45) rotate(8deg);opacity:1}100%{transform:none;opacity:1}}',
    '@media (prefers-reduced-motion:reduce){.lu-coin,.lu-flap .h,.lu-stopped,.lu-stack .lu-coin,.lu-stack .lu-glint{animation:none!important}}'
  ].join('\n');

  var cssDone = false;
  function ensureCss(doc) {
    if (cssDone || !doc || !doc.createElement) return;
    var host = doc.head || (doc.getElementsByTagName && doc.getElementsByTagName('head')[0]) || doc.body;
    if (!host || !host.appendChild) return;
    var st = doc.createElement('style'); st.id = 'lu-bank-css'; st.textContent = CSS;
    host.appendChild(st); cssDone = true;
  }

  function words() {
    var W = root.LevelUpWords && root.LevelUpWords.BANK;
    return { of: (W && W.of) || 'OF', noLongerValid: (W && W.no_longer_valid) || 'NO LONGER VALID' };
  }
  function reduced() {
    try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }

  /* THE PAGE'S MEMORY. key -> { reached, stopped, dropped }. One entry per trade per surface for the life of the
     page; the element is disposable (the board rebuilds it every minute), this is not. */
  var SEEN = {};
  function reset() { SEEN = {}; }
  if (root.addEventListener) {
    /* an iPhone restoring the board from the back-forward cache is "clicking back in": the drops replay */
    root.addEventListener('pageshow', function (e) { if (e && e.persisted) { reset(); } });
  }

  function setDigit(flap, v) {
    flap.setAttribute('data-v', String(v));
    var all = flap.querySelectorAll('.h i');
    for (var i = 0; i < all.length; i++) { var h = all[i].parentNode; if (!(h.classList && h.classList.contains('fold'))) all[i].textContent = String(v); }
  }
  function firstNotFold(flap, sel) {
    var list = flap.querySelectorAll(sel);
    for (var i = 0; i < list.length; i++) if (!list[i].classList.contains('fold')) return list[i];
    return null;
  }
  function flip(flap, to) {
    if (flap.getAttribute('data-v') === String(to)) return;
    var top = firstNotFold(flap, '.h.t'), bot = firstNotFold(flap, '.h.b');
    if (!top || !bot || !top.cloneNode) { setDigit(flap, to); return; }
    var foldTop = top.cloneNode(true), foldBot = bot.cloneNode(true);
    foldTop.classList.add('fold'); foldBot.classList.add('fold');
    foldBot.querySelector('i').textContent = String(to);
    top.querySelector('i').textContent = String(to);
    flap.setAttribute('data-v', String(to));
    flap.appendChild(foldTop); flap.appendChild(foldBot);
    var done = function () { bot.querySelector('i').textContent = String(to); if (foldTop.parentNode) foldTop.parentNode.removeChild(foldTop); if (foldBot.parentNode) foldBot.parentNode.removeChild(foldBot); };
    if (foldBot.addEventListener) foldBot.addEventListener('animationend', done, { once: true }); else done();
  }

  /* Built from elements, never from markup strings: nothing here is escaped, so nothing can be mis-escaped,
     and the board's own test stand-in (which parses one element per innerHTML) sees the real tree. */
  function mk(doc, tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = String(text);
    return e;
  }
  function half(doc, which) {
    var h = mk(doc, 'span', 'h ' + which); h.appendChild(mk(doc, 'i', '', '0')); return h;
  }
  function build(doc, el, total, W) {
    el.classList.add('lu-bank');
    el.setAttribute('role', 'img');
    while (el.firstChild) el.removeChild(el.firstChild);
    var stack = mk(doc, 'span', 'lu-stack'); stack.setAttribute('aria-hidden', 'true'); el.appendChild(stack);
    var count = mk(doc, 'span', 'lu-count'); count.setAttribute('aria-hidden', 'true');
    var flap = mk(doc, 'span', 'lu-tile lu-flap'); flap.setAttribute('data-v', '0');
    flap.appendChild(half(doc, 't')); flap.appendChild(half(doc, 'b'));
    count.appendChild(flap);
    count.appendChild(mk(doc, 'span', 'lu-tile is-word', W.of));
    count.appendChild(mk(doc, 'span', 'lu-tile lu-total', total));
    el.appendChild(count);
    var tag = mk(doc, 'span', 'lu-stopped', W.noLongerValid); tag.hidden = true; el.appendChild(tag);
  }

  function coinEl(doc, i, total) {
    var isFinal = i === total - 1;
    var c = mk(doc, 'span', 'lu-coin' + (isFinal ? ' is-final' : ''));
    c.appendChild(mk(doc, 'i', 'lu-mark'));
    if (isFinal) c.appendChild(mk(doc, 'i', 'lu-glint'));
    return c;
  }

  /* the gold coin's drop on a completed trade: when the card is on screen, once per page visit */
  function loadDropWhenSeen(el, top, mem) {
    var go = function () {
      if (mem.dropped) return;
      mem.dropped = true;
      var glint = top.querySelector('.lu-glint');
      top.classList.add('is-dropping', 'is-load-drop');
      top.style.animationDelay = '200ms';
      if (top.addEventListener) {
        top.addEventListener('animationend', function landed(e) {
          if (e && e.target !== top) return;
          top.classList.remove('is-dropping'); top.style.animationDelay = '';
          top.removeEventListener('animationend', landed);
        });
        if (glint && glint.addEventListener) glint.addEventListener('animationend', function () { top.classList.remove('is-load-drop'); }, { once: true });
      }
    };
    if (typeof root.IntersectionObserver === 'function') {
      var io = new root.IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) if (entries[i].isIntersecting) { io.disconnect(); go(); return; }
      }, { threshold: 0.6 });
      io.observe(el);
    } else go();   // no observer (old browser, or the test harness): drop now
  }

  function render(el, data, opts) {
    if (!el || !data) return;
    var doc = el.ownerDocument || root.document;
    ensureCss(doc);
    var W = words();
    var total = Math.max(1, data.total | 0 || 3);
    var reached = Math.max(0, Math.min(total, data.reached | 0));
    var stopped = data.stoppedAt != null;
    var key = (opts && opts.key) || null;
    var mem = key ? SEEN[key] : null;
    var firstSeen = !mem;
    if (!mem) mem = { reached: 0, stopped: false, dropped: false };
    if (key) SEEN[key] = mem;

    var fresh = !el.classList.contains('lu-bank') || !el.querySelector('.lu-stack') || String(el.getAttribute('data-total')) !== String(total);
    if (fresh) { build(doc, el, total, W); el.setAttribute('data-total', String(total)); }
    var still = reduced() || !!(opts && opts.still);
    var stack = el.querySelector('.lu-stack'), flap = el.querySelector('.lu-flap'), tag = el.querySelector('.lu-stopped');

    el.hidden = stopped && reached === 0;             // nothing banked, stopped: no component at all
    el.classList.toggle('has-banked', reached > 0);
    el.setAttribute('aria-label', reached + ' ' + W.of.toLowerCase() + ' ' + total + (stopped ? ', ' + W.noLongerValid.toLowerCase() : ''));

    /* coins: the element may be brand new (rebuilt card) while the trade is known - then only the coins the
       trade gained since we last saw it animate; the rest are painted still */
    var animateFrom = firstSeen ? reached : Math.min(mem.reached, reached);   // index of the first coin that is NEW to the page
    var added = Math.max(0, reached - animateFrom);
    var have = stack.children.length;
    for (var i = have; i < reached; i++) {
      var c = coinEl(doc, i, total);
      if (!still && i >= animateFrom) {
        c.classList.add('is-dropping');
        c.style.animationDelay = ((i - animateFrom) * 120) + 'ms';
        if (c.addEventListener) c.addEventListener('animationend', (function (cc) { return function () { cc.classList.remove('is-dropping'); cc.style.animationDelay = ''; }; })(c), { once: true });
      }
      stack.appendChild(c);
    }
    while (stack.children.length > reached) stack.removeChild(stack.lastChild);   // feed correction, no motion

    /* Ang's rule: a completed trade's gold coin drops again on every visit - once per trade, when on screen */
    if (firstSeen && reached === total && reached > 0 && !still) loadDropWhenSeen(el, stack.lastChild, mem);

    var lastLands = 250 + Math.max(0, added - 1) * 120;
    if (still || added === 0) setDigit(flap, reached);
    else root.setTimeout(function () { flip(flap, reached); }, lastLands);

    tag.hidden = !(stopped && reached > 0);
    tag.classList.toggle('is-in', !still && !firstSeen && stopped && !mem.stopped);

    if (!still && added > 0 && reached === total) {
      root.setTimeout(function () {
        stack.classList.add('is-complete-once');
        try { el.dispatchEvent(new root.CustomEvent('lu-bank-complete', { bubbles: true })); } catch (e) { /* no CustomEvent here: nothing listens yet anyway */ }
        root.setTimeout(function () { stack.classList.remove('is-complete-once'); }, 1100);
      }, lastLands + 230);
    }
    mem.reached = reached; mem.stopped = stopped;
  }

  /* FROM THE BOARD'S OWN FACTS. mechanicalFor() on either page already returns the ladder of facts for the
     current instance - tp (reached, per target), tpAt (when), endedAt (stop or terminal time) - and card_state
     says whether the trade is running, finished with targets, or stopped. This is the ONE mapping from those
     to the four inputs above, so neither page carries a copy. Null when there is nothing to show (not triggered). */
  function fromFacts(m, state) {
    if (!m || !m.tp || !m.tp.length) return null;
    var total = m.tp.length, reached = 0;
    for (var i = 0; i < total; i++) if (m.tp[i]) reached++;
    var ended = state === 'FINISHED_STOPPED' || (state === 'FINISHED_WIN' && reached < total);
    var at = []; for (var j = 0; j < (m.tpAt || []).length; j++) if (m.tpAt[j]) at.push(m.tpAt[j]);
    return { reached: reached, total: total, reachedAt: at, stoppedAt: ended ? (m.endedAt || true) : null };
  }

  root.LevelUpBank = { render: render, fromFacts: fromFacts, reset: reset, _seen: function () { return SEEN; } };
})(typeof self !== 'undefined' ? self : this);
