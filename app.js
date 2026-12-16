/* Keyflow — Typing Speed & Accuracy Engine */

(() => {
  const STORAGE_KEY = "keyflow_v1";

  const MODE_OPTIONS = {
    time: [
      { label: "15", value: 15 },
      { label: "30", value: 30 },
      { label: "60", value: 60 },
      { label: "120", value: 120 }
    ],
    words: [
      { label: "10", value: 10 },
      { label: "25", value: 25 },
      { label: "50", value: 50 },
      { label: "100", value: 100 }
    ],
    quote: [
      { label: "all", value: "all" },
      { label: "short", value: "short" },
      { label: "medium", value: "medium" },
      { label: "long", value: "long" }
    ],
    custom: [{ label: "edit text", value: "edit" }]
  };

  const THEME_LABELS = {
    obsidian: "Obsidian",
    nordic: "Nordic",
    matcha: "Matcha",
    midnight: "Midnight",
    paper: "Paper"
  };

  const CARET_STYLES = [
    { id: "line", label: "Line", glyph: "|" },
    { id: "block", label: "Block", glyph: "▮" },
    { id: "underline", label: "Under", glyph: "_" }
  ];

  const CUSTOM_PRESETS = {
    prose:
      "Clean typography and deliberate rhythm transform typing from a mechanical chore into quiet flow. Keep your shoulders relaxed and let accuracy lead speed.",
    code:
      "const debounce = (fn, wait = 150) => { let timer; return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), wait); }; };",
    pangram:
      "Pack my box with five dozen liquor jugs. Sphinx of black quartz, judge my vow. Quick zephyrs blow, vexing daft Jim."
  };

  // Persistent state
  let store = loadStore();

  // Active test state
  let state = {
    mode: store.settings.mode || "time",
    timeLimit: store.settings.timeLimit || 30,
    wordLimit: store.settings.wordLimit || 25,
    quoteLength: store.settings.quoteLength || "all",
    wordlist: store.settings.wordlist || "common",
    punctuation: Boolean(store.settings.punctuation),
    numbers: Boolean(store.settings.numbers),
    zenMode: store.settings.zenMode !== undefined ? Boolean(store.settings.zenMode) : true,
    caretStyle: store.settings.caretStyle || "line",
    theme: store.settings.theme || "obsidian",
    customText:
      store.settings.customText ||
      "Practice makes permanent. Focus on steady rhythm, clean keystrokes, and relaxed posture.",
    quoteAuthor: "",

    words: [],
    wordStates: [], // [{ target, typed }]
    wordEls: [],
    wordIdx: 0,

    status: "idle", // "idle" | "running" | "finished"
    startTime: 0,
    endTime: 0,
    timerId: null,
    lastRecordedSec: 0,
    timeline: [], // [{ sec, wpm, raw, errors }]
    secBucket: { correct: 0, raw: 0, errors: 0 },

    totalKeystrokes: 0,
    correctKeystrokes: 0,
    keyMisses: {}, // { char: count }

    scrollOffsetY: 0,
    caretIdleTimer: null,
    tabPressedAt: 0,
    lastResultSummary: "",
    copyTimer: null
  };

  // DOM references
  const $ = (id) => document.getElementById(id);
  const el = {
    appShell: $("app-shell"),
    configBar: $("config-bar"),
    modifierGroup: $("modifier-group"),
    modifierDivider: $("modifier-divider"),
    modeGroup: $("mode-group"),
    submodeGroup: $("submode-group"),
    wordlistDivider: $("wordlist-divider"),
    wordlistGroup: $("wordlist-group"),

    zenToggle: $("zen-toggle"),
    caretToggle: $("caret-toggle"),
    caretPreviewGlyph: $("caret-preview-glyph"),
    caretStyleLabel: $("caret-style-label"),

    themePicker: $("theme-picker"),
    themeTrigger: $("theme-trigger"),
    themeMenu: $("theme-menu"),
    activeThemeLabel: $("active-theme-label"),

    soundToggle: $("sound-toggle"),
    soundIconOn: $("sound-icon-on"),
    soundIconOff: $("sound-icon-off"),
    historyBtn: $("history-btn"),
    brandReset: $("brand-reset"),

    typingView: $("typing-view"),
    resultsView: $("results-view"),

    liveCounter: $("live-counter"),
    liveCounterLabel: $("live-counter-label"),
    liveWpm: $("live-wpm"),
    liveAcc: $("live-acc"),
    liveProgressBar: $("live-progress-bar"),
    capslockBadge: $("capslock-badge"),
    quoteAuthorPill: $("quote-author-pill"),

    typingBoxWrapper: $("typing-box-wrapper"),
    typingInput: $("typing-input"),
    wordsViewport: $("words-viewport"),
    wordsTrack: $("words-track"),
    caret: $("caret"),
    blurOverlay: $("blur-overlay"),

    restartBtn: $("restart-btn"),
    repeatBtn: $("repeat-btn"),
    resNextBtn: $("res-next-btn"),
    resRepeatBtn: $("res-repeat-btn"),
    resCopyBtn: $("res-copy-btn"),
    resCopyLabel: $("res-copy-label"),

    resWpm: $("res-wpm"),
    resAcc: $("res-acc"),
    pbBadge: $("pb-badge"),
    resMode: $("res-mode"),
    resRaw: $("res-raw"),
    resConsistency: $("res-consistency"),
    resChars: $("res-chars"),
    resTime: $("res-time"),
    resWeakKeys: $("res-weak-keys"),
    resQuoteCredit: $("res-quote-credit"),
    wpmChart: $("wpm-chart"),
    chartTooltip: $("chart-tooltip"),
    footerPb: $("footer-pb"),

    customModal: $("custom-modal"),
    customTextarea: $("custom-textarea"),
    customWordCount: $("custom-word-count"),
    customPresets: $("custom-presets"),
    customApplyBtn: $("custom-apply-btn"),

    historyModal: $("history-modal"),
    statTotalTests: $("stat-total-tests"),
    statAvgWpm: $("stat-avg-wpm"),
    statBestWpm: $("stat-best-wpm"),
    statAvgAcc: $("stat-avg-acc"),
    trendCard: $("trend-card"),
    trendDelta: $("trend-delta"),
    trendBars: $("trend-bars"),
    pbGrid: $("pb-grid"),
    historyTbody: $("history-tbody"),
    clearHistoryBtn: $("clear-history-btn"),
    clearConfirmActions: $("clear-confirm-actions"),
    clearConfirmYes: $("clear-confirm-yes"),
    clearConfirmNo: $("clear-confirm-no")
  };

  /* ---------------- Persistence ---------------- */

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          settings: parsed.settings || {},
          pbs: parsed.pbs || {},
          history: Array.isArray(parsed.history) ? parsed.history : []
        };
      }
    } catch {
      // ignore corrupted storage
    }
    return { settings: {}, pbs: {}, history: [] };
  }

  function saveStore() {
    store.settings = {
      mode: state.mode,
      timeLimit: state.timeLimit,
      wordLimit: state.wordLimit,
      quoteLength: state.quoteLength,
      wordlist: state.wordlist,
      punctuation: state.punctuation,
      numbers: state.numbers,
      zenMode: state.zenMode,
      caretStyle: state.caretStyle,
      theme: state.theme,
      customText: state.customText,
      sound: KeyflowAudio.isEnabled()
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // ignore storage quota issues
    }
  }

  function getModeKey() {
    if (state.mode === "time") return `time ${state.timeLimit}`;
    if (state.mode === "words") return `words ${state.wordLimit}`;
    if (state.mode === "quote") return `quote ${state.quoteLength}`;
    return "custom";
  }

  /* ---------------- Initialization ---------------- */

  function init() {
    applyTheme(THEME_LABELS[state.theme] ? state.theme : "obsidian", false);

    const soundOn = Boolean(store.settings.sound);
    KeyflowAudio.setEnabled(soundOn);
    updateSoundUI(soundOn);

    updateZenUI();
    applyCaretStyle(state.caretStyle);

    renderConfigUI();
    bindEvents();
    startNewTest({ focus: true });
    updateFooterPB();
  }

  function applyTheme(themeKey, persist = true) {
    state.theme = THEME_LABELS[themeKey] ? themeKey : "obsidian";
    document.documentElement.setAttribute("data-theme", state.theme);
    el.activeThemeLabel.textContent = THEME_LABELS[state.theme];

    el.themeMenu.querySelectorAll(".theme-option").forEach((opt) => {
      const selected = opt.dataset.themeValue === state.theme;
      opt.setAttribute("aria-selected", String(selected));
    });

    if (persist) saveStore();

    if (!el.resultsView.classList.contains("hidden")) {
      requestAnimationFrame(() => KeyflowChart.rerender(el.wpmChart, el.chartTooltip));
    }
  }

  function updateSoundUI(on) {
    el.soundToggle.setAttribute("aria-pressed", String(on));
    el.soundIconOn.classList.toggle("hidden", !on);
    el.soundIconOff.classList.toggle("hidden", on);
  }

  function updateZenUI() {
    el.zenToggle.setAttribute("aria-pressed", String(state.zenMode));
    el.appShell.classList.toggle("zen-active", state.zenMode && state.status === "running");
  }

  function applyCaretStyle(styleId) {
    const found = CARET_STYLES.find((c) => c.id === styleId) || CARET_STYLES[0];
    state.caretStyle = found.id;
    el.caret.setAttribute("data-style", found.id);
    el.caretPreviewGlyph.textContent = found.glyph;
    el.caretStyleLabel.textContent = found.label;
  }

  /* ---------------- Configuration Bar ---------------- */

  function renderConfigUI() {
    const showModifiers =
      (state.mode === "time" || state.mode === "words") && state.wordlist !== "code";
    el.modifierGroup.classList.toggle("hidden", !showModifiers);
    el.modifierDivider.classList.toggle("hidden", !showModifiers);

    el.modifierGroup.querySelectorAll(".toggle-btn").forEach((btn) => {
      const key = btn.dataset.toggle;
      const active = Boolean(state[key]);
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    el.modeGroup.querySelectorAll(".cfg-btn").forEach((btn) => {
      const active = btn.dataset.mode === state.mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    const opts = MODE_OPTIONS[state.mode] || [];
    el.submodeGroup.innerHTML = "";
    opts.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cfg-btn";
      btn.textContent = opt.label;
      const isActive =
        (state.mode === "time" && state.timeLimit === opt.value) ||
        (state.mode === "words" && state.wordLimit === opt.value) ||
        (state.mode === "quote" && state.quoteLength === opt.value);
      if (isActive) btn.classList.add("active");
      btn.setAttribute("aria-pressed", String(isActive));

      btn.addEventListener("click", () => {
        if (state.mode === "custom") {
          openCustomModal();
          return;
        }
        if (state.mode === "time") state.timeLimit = opt.value;
        if (state.mode === "words") state.wordLimit = opt.value;
        if (state.mode === "quote") state.quoteLength = opt.value;
        saveStore();
        renderConfigUI();
        startNewTest({ focus: true });
        updateFooterPB();
      });
      el.submodeGroup.appendChild(btn);
    });

    const showWordlist = state.mode === "time" || state.mode === "words";
    el.wordlistGroup.classList.toggle("hidden", !showWordlist);
    el.wordlistDivider.classList.toggle("hidden", !showWordlist);

    el.wordlistGroup.querySelectorAll("[data-wordlist]").forEach((btn) => {
      const active = btn.dataset.wordlist === state.wordlist;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  /* ---------------- Test Setup & Rendering ---------------- */

  function generateTestWords() {
    state.quoteAuthor = "";
    if (state.mode === "time") {
      return KeyflowData.generateWords(70, {
        wordlist: state.wordlist,
        punctuation: state.punctuation,
        numbers: state.numbers
      });
    }
    if (state.mode === "words") {
      return KeyflowData.generateWords(state.wordLimit, {
        wordlist: state.wordlist,
        punctuation: state.punctuation,
        numbers: state.numbers
      });
    }
    if (state.mode === "quote") {
      const q = KeyflowData.getQuote(state.quoteLength);
      state.quoteAuthor = q.author;
      return q.words;
    }
    const cleaned = state.customText.trim().replace(/\s+/g, " ");
    return cleaned ? cleaned.split(" ") : ["Type", "your", "custom", "text."];
  }

  function startNewTest({ repeat = false, focus = true } = {}) {
    clearTimers();

    const words = repeat && state.words.length ? [...state.words] : generateTestWords();

    state.words = words;
    state.wordStates = words.map((w) => ({ target: w, typed: "" }));
    state.wordIdx = 0;
    state.status = "idle";
    state.startTime = 0;
    state.endTime = 0;
    state.lastRecordedSec = 0;
    state.timeline = [];
    state.secBucket = { correct: 0, raw: 0, errors: 0 };
    state.totalKeystrokes = 0;
    state.correctKeystrokes = 0;
    state.keyMisses = {};
    state.scrollOffsetY = 0;

    el.appShell.classList.remove("zen-active");
    el.typingView.classList.remove("hidden");
    el.resultsView.classList.add("hidden");

    if (state.mode === "quote" && state.quoteAuthor) {
      el.quoteAuthorPill.textContent = `— ${state.quoteAuthor}`;
      el.quoteAuthorPill.classList.remove("hidden");
    } else {
      el.quoteAuthorPill.classList.add("hidden");
    }

    renderWordsDOM();
    markActiveWord();
    updateHUD();
    updateProgressBar(0);

    el.wordsTrack.style.transform = "translateY(0px)";
    el.wordsViewport.classList.remove("is-scrolled");
    el.typingInput.value = "";

    requestAnimationFrame(() => {
      positionCaret();
      if (focus) focusTypingInput();
    });
  }

  function renderWordsDOM() {
    el.wordsTrack.innerHTML = "";
    state.wordEls = [];
    appendWordsToDOM(0, state.words.length);
  }

  function appendWordsToDOM(startIndex, endIndex) {
    const frag = document.createDocumentFragment();
    for (let i = startIndex; i < endIndex; i++) {
      const wordDiv = document.createElement("div");
      wordDiv.className = "word";
      const target = state.words[i];
      for (let c = 0; c < target.length; c++) {
        const span = document.createElement("span");
        span.className = "letter";
        span.textContent = target[c];
        wordDiv.appendChild(span);
      }
      state.wordEls.push(wordDiv);
      frag.appendChild(wordDiv);
    }
    el.wordsTrack.appendChild(frag);
  }

  function markActiveWord() {
    state.wordEls.forEach((wordEl, idx) => {
      wordEl.classList.toggle("active", idx === state.wordIdx);
    });
  }

  function extendTimeModeWordsIfNeeded() {
    if (state.mode !== "time") return;
    if (state.words.length - state.wordIdx > 28) return;

    const more = KeyflowData.generateWords(40, {
      wordlist: state.wordlist,
      punctuation: state.punctuation,
      numbers: state.numbers
    });
    const prevLen = state.words.length;
    state.words.push(...more);
    more.forEach((w) => state.wordStates.push({ target: w, typed: "" }));
    appendWordsToDOM(prevLen, state.words.length);
  }

  function syncWordDOM(index) {
    const wordEl = state.wordEls[index];
    const ws = state.wordStates[index];
    if (!wordEl || !ws) return;

    const { target, typed } = ws;
    while (wordEl.children.length > target.length) {
      wordEl.removeChild(wordEl.lastChild);
    }

    let hasError = false;
    const isCompletedWord = index < state.wordIdx;

    for (let i = 0; i < target.length; i++) {
      const span = wordEl.children[i];
      span.className = "letter";
      if (i < typed.length) {
        if (typed[i] === target[i]) {
          span.classList.add("correct");
        } else {
          span.classList.add("incorrect");
          hasError = true;
        }
      } else if (isCompletedWord) {
        span.classList.add("missed");
        hasError = true;
      }
    }

    if (typed.length > target.length) {
      hasError = true;
      for (let i = target.length; i < typed.length; i++) {
        const extraSpan = document.createElement("span");
        extraSpan.className = "letter extra";
        extraSpan.textContent = typed[i];
        wordEl.appendChild(extraSpan);
      }
    }

    wordEl.classList.toggle("has-error", isCompletedWord && hasError);
  }

  /* ---------------- Caret & Viewport Scrolling ---------------- */

  function positionCaret() {
    const wordEl = state.wordEls[state.wordIdx];
    const ws = state.wordStates[state.wordIdx];
    if (!wordEl || !ws) return;

    const viewportRect = el.wordsViewport.getBoundingClientRect();
    const typedLen = ws.typed.length;
    const letters = wordEl.children;

    let targetLeft = 0;
    let targetTop = 0;
    let charWidth = 16;

    if (letters.length === 0) {
      const wr = wordEl.getBoundingClientRect();
      targetLeft = wr.left - viewportRect.left;
      targetTop = wr.top - viewportRect.top;
    } else if (typedLen < letters.length) {
      const lr = letters[typedLen].getBoundingClientRect();
      targetLeft = lr.left - viewportRect.left;
      targetTop = lr.top - viewportRect.top;
      charWidth = Math.max(10, lr.width);
    } else {
      const lastRect = letters[letters.length - 1].getBoundingClientRect();
      targetLeft = lastRect.right - viewportRect.left;
      targetTop = lastRect.top - viewportRect.top;
      charWidth = Math.max(10, lastRect.width);
    }

    const trackRect = el.wordsTrack.getBoundingClientRect();
    const wordRect = wordEl.getBoundingClientRect();
    const relWordTopInTrack = wordRect.top - trackRect.top;
    const rowGap = parseFloat(getComputedStyle(el.wordsTrack).rowGap) || 10;
    const lineStep = wordRect.height + rowGap;

    const desiredScroll = Math.max(0, Math.floor(relWordTopInTrack / lineStep - 1) * lineStep);
    if (Math.abs(desiredScroll - state.scrollOffsetY) > 1) {
      state.scrollOffsetY = desiredScroll;
      el.wordsTrack.style.transform = `translateY(-${state.scrollOffsetY}px)`;
      el.wordsViewport.classList.toggle("is-scrolled", state.scrollOffsetY > 0);
      requestAnimationFrame(positionCaret);
      return;
    }

    if (state.caretStyle === "block") {
      el.caret.style.width = `${Math.round(charWidth)}px`;
      const blockH = Math.max(24, Math.round(wordRect.height - 8));
      el.caret.style.height = `${blockH}px`;
      const caretOffsetY = Math.max(0, (wordRect.height - blockH) / 2);
      el.caret.style.transform = `translate(${Math.round(targetLeft)}px, ${Math.round(targetTop + caretOffsetY)}px)`;
    } else if (state.caretStyle === "underline") {
      el.caret.style.width = `${Math.round(charWidth)}px`;
      el.caret.style.height = "3px";
      const underY = targetTop + wordRect.height - 6;
      el.caret.style.transform = `translate(${Math.round(targetLeft)}px, ${Math.round(underY)}px)`;
    } else {
      el.caret.style.width = "2.5px";
      const lineH = Math.max(24, Math.round(wordRect.height - 10));
      el.caret.style.height = `${lineH}px`;
      const caretOffsetY = Math.max(0, (wordRect.height - lineH) / 2);
      el.caret.style.transform = `translate(${Math.round(targetLeft)}px, ${Math.round(targetTop + caretOffsetY)}px)`;
    }
  }

  function markCaretActive() {
    el.caret.classList.remove("idle");
    clearTimeout(state.caretIdleTimer);
    state.caretIdleTimer = setTimeout(() => {
      el.caret.classList.add("idle");
    }, 550);
  }

  /* ---------------- Test Lifecycle & Timers ---------------- */

  function beginTestIfIdle() {
    if (state.status !== "idle") return;
    state.status = "running";
    state.startTime = performance.now();
    state.lastRecordedSec = 0;
    updateZenUI();

    state.timerId = setInterval(onTick, 120);
  }

  function onTick() {
    if (state.status !== "running") return;
    const elapsedSec = (performance.now() - state.startTime) / 1000;
    const wholeSec = Math.floor(elapsedSec);

    if (wholeSec > state.lastRecordedSec) {
      for (let s = state.lastRecordedSec + 1; s <= wholeSec; s++) {
        recordSecondSample(s, 1);
      }
      state.lastRecordedSec = wholeSec;
    }

    updateHUD();

    if (state.mode === "time") {
      updateProgressBar((elapsedSec / state.timeLimit) * 100);
      if (elapsedSec >= state.timeLimit) {
        finishTest();
      }
    }
  }

  function updateProgressBar(pct) {
    const clamped = Math.max(0, Math.min(100, pct));
    el.liveProgressBar.style.width = `${clamped.toFixed(1)}%`;
  }

  function recordSecondSample(sec, durationSec) {
    const mins = Math.max(durationSec, 0.25) / 60;
    const wpm = Math.round(state.secBucket.correct / 5 / mins);
    const raw = Math.round(state.secBucket.raw / 5 / mins);

    state.timeline.push({
      sec,
      wpm: Math.max(0, wpm),
      raw: Math.max(0, raw),
      errors: state.secBucket.errors
    });

    state.secBucket = { correct: 0, raw: 0, errors: 0 };
  }

  function clearTimers() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    clearTimeout(state.caretIdleTimer);
  }

  /* ---------------- Input Handling ---------------- */

  function handleCharacterInput(ch) {
    if (state.status === "finished") return;

    const current = state.wordStates[state.wordIdx];
    if (!current) return;

    if (ch === " ") {
      if (current.typed.length === 0) return;

      beginTestIfIdle();
      markCaretActive();

      const wordCorrect = current.typed === current.target;
      state.totalKeystrokes++;
      state.secBucket.raw++;
      if (wordCorrect) {
        state.correctKeystrokes++;
        state.secBucket.correct++;
      } else {
        state.secBucket.errors++;
      }

      KeyflowAudio.playClick(!wordCorrect);

      if (state.wordIdx >= state.words.length - 1) {
        syncWordDOM(state.wordIdx);
        finishTest();
        return;
      }

      const prevIdx = state.wordIdx;
      state.wordIdx++;
      syncWordDOM(prevIdx);
      markActiveWord();
      extendTimeModeWordsIfNeeded();
      positionCaret();
      updateHUD();

      if (state.mode !== "time") {
        updateProgressBar((state.wordIdx / Math.max(1, state.words.length)) * 100);
      }
      return;
    }

    if (current.typed.length >= current.target.length + 12) return;

    beginTestIfIdle();
    markCaretActive();

    const pos = current.typed.length;
    const expected = current.target[pos];
    const isCorrect = expected !== undefined && ch === expected;

    current.typed += ch;
    state.totalKeystrokes++;
    state.secBucket.raw++;

    if (isCorrect) {
      state.correctKeystrokes++;
      state.secBucket.correct++;
    } else {
      state.secBucket.errors++;
      if (expected !== undefined) {
        state.keyMisses[expected] = (state.keyMisses[expected] || 0) + 1;
      }
    }

    KeyflowAudio.playClick(!isCorrect);
    syncWordDOM(state.wordIdx);
    positionCaret();
    updateHUD();

    if (
      state.mode !== "time" &&
      state.wordIdx === state.words.length - 1 &&
      current.typed === current.target
    ) {
      updateProgressBar(100);
      finishTest();
    }
  }

  function handleBackspace(deleteWord = false) {
    if (state.status === "finished") return;
    const current = state.wordStates[state.wordIdx];
    if (!current) return;

    markCaretActive();

    if (deleteWord) {
      if (current.typed.length > 0) {
        current.typed = "";
        syncWordDOM(state.wordIdx);
        positionCaret();
        KeyflowAudio.playClick(false);
        return;
      }
      if (state.wordIdx > 0) {
        const prev = state.wordStates[state.wordIdx - 1];
        if (prev.typed !== prev.target) {
          state.wordIdx--;
          prev.typed = "";
          syncWordDOM(state.wordIdx);
          markActiveWord();
          positionCaret();
          KeyflowAudio.playClick(false);
        }
      }
      return;
    }

    if (current.typed.length > 0) {
      current.typed = current.typed.slice(0, -1);
      syncWordDOM(state.wordIdx);
      positionCaret();
      KeyflowAudio.playClick(false);
      return;
    }

    if (state.wordIdx > 0) {
      const prev = state.wordStates[state.wordIdx - 1];
      if (prev.typed !== prev.target) {
        state.wordIdx--;
        syncWordDOM(state.wordIdx);
        markActiveWord();
        positionCaret();
        KeyflowAudio.playClick(false);
      }
    }
  }

  /* ---------------- Metrics & Results ---------------- */

  function computeCharBreakdown() {
    let correct = 0;
    let incorrect = 0;
    let extra = 0;
    let missed = 0;

    for (let i = 0; i <= state.wordIdx && i < state.wordStates.length; i++) {
      const { target, typed } = state.wordStates[i];
      const isCurrent = i === state.wordIdx;

      const compareLen = isCurrent ? Math.min(target.length, typed.length) : target.length;
      for (let c = 0; c < compareLen; c++) {
        if (c < typed.length) {
          if (typed[c] === target[c]) correct++;
          else incorrect++;
        } else if (!isCurrent) {
          missed++;
        }
      }

      if (typed.length > target.length) {
        extra += typed.length - target.length;
      }

      if (!isCurrent && typed === target) {
        correct++;
      }
    }

    return { correct, incorrect, extra, missed };
  }

  function computeLiveMetrics() {
    if (state.status === "idle") {
      return { wpm: 0, raw: 0, acc: 100 };
    }
    const end = state.endTime || performance.now();
    const elapsedSec = Math.max(0.5, (end - state.startTime) / 1000);
    const mins = elapsedSec / 60;

    const { correct } = computeCharBreakdown();
    const wpm = Math.max(0, Math.round(correct / 5 / mins));
    const raw = Math.max(0, Math.round(state.totalKeystrokes / 5 / mins));
    const acc =
      state.totalKeystrokes > 0
        ? Math.round((state.correctKeystrokes / state.totalKeystrokes) * 100)
        : 100;

    return { wpm, raw, acc };
  }

  function updateHUD() {
    if (state.mode === "time") {
      const elapsed = state.status === "running" ? (performance.now() - state.startTime) / 1000 : 0;
      const remaining = Math.max(0, Math.ceil(state.timeLimit - elapsed));
      el.liveCounter.textContent = String(remaining);
      el.liveCounterLabel.textContent = "sec";
    } else {
      const completed =
        state.status === "finished"
          ? state.words.length
          : Math.min(state.wordIdx, state.words.length);
      el.liveCounter.textContent = `${completed}/${state.words.length}`;
      el.liveCounterLabel.textContent = "words";
    }

    const { wpm, acc } = computeLiveMetrics();
    el.liveWpm.textContent = String(wpm);
    el.liveAcc.textContent = `${acc}%`;
  }

  function computeConsistency(timeline) {
    const vals = timeline.map((p) => p.wpm);
    if (vals.length < 2) return 100;
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    if (mean <= 0) return 0;
    const variance = vals.reduce((sum, v) => sum + (v - mean) ** 2, 0) / vals.length;
    const stdev = Math.sqrt(variance);
    const cv = stdev / mean;
    return Math.max(0, Math.min(100, Math.round((1 - cv) * 100)));
  }

  function renderWeakKeys(weakEntries) {
    el.resWeakKeys.innerHTML = "";
    if (!weakEntries.length) {
      el.resWeakKeys.textContent = "none";
      return;
    }

    weakEntries.forEach(([ch, count]) => {
      const chip = document.createElement("span");
      chip.className = "weak-key-chip";

      const keySpan = document.createElement("span");
      keySpan.textContent = ch === " " ? "spc" : ch;

      const countSpan = document.createElement("span");
      countSpan.className = "weak-key-count";
      countSpan.textContent = `×${count}`;

      chip.appendChild(keySpan);
      chip.appendChild(countSpan);
      el.resWeakKeys.appendChild(chip);
    });
  }

  function finishTest() {
    if (state.status === "finished") return;
    state.status = "finished";
    state.endTime = performance.now();
    clearTimers();

    el.appShell.classList.remove("zen-active");

    const exactElapsedSec = Math.max(0.5, (state.endTime - state.startTime) / 1000);
    const wholeEndSec = Math.max(1, Math.round(exactElapsedSec));

    if (
      state.timeline.length === 0 ||
      state.secBucket.raw > 0 ||
      wholeEndSec > state.lastRecordedSec
    ) {
      const remainderDur = Math.max(0.35, exactElapsedSec - state.lastRecordedSec);
      recordSecondSample(Math.max(state.lastRecordedSec + 1, wholeEndSec), remainderDur);
    }

    const mins = exactElapsedSec / 60;
    const breakdown = computeCharBreakdown();
    const wpm = Math.max(0, Math.round(breakdown.correct / 5 / mins));
    const raw = Math.max(0, Math.round(state.totalKeystrokes / 5 / mins));
    const acc =
      state.totalKeystrokes > 0
        ? Math.round((state.correctKeystrokes / state.totalKeystrokes) * 100)
        : 100;
    const consistency = computeConsistency(state.timeline);

    const modeKey = getModeKey();
    const prevPB = store.pbs[modeKey];
    const isNewPB = wpm > 0 && (!prevPB || wpm > prevPB.wpm);

    if (isNewPB) {
      store.pbs[modeKey] = { wpm, acc, date: Date.now() };
    }

    store.history.unshift({
      wpm,
      raw,
      acc,
      consistency,
      mode: modeKey,
      wordlist: state.mode === "time" || state.mode === "words" ? state.wordlist : "",
      chars: `${breakdown.correct}/${breakdown.incorrect}/${breakdown.extra}/${breakdown.missed}`,
      date: Date.now()
    });
    if (store.history.length > 50) store.history.length = 50;
    saveStore();
    updateFooterPB();

    KeyflowAudio.playComplete();

    el.typingView.classList.add("hidden");
    el.resultsView.classList.remove("hidden");

    el.resWpm.textContent = String(wpm);
    el.resAcc.textContent = `${acc}%`;
    el.pbBadge.classList.toggle("hidden", !isNewPB);

    const wordlistTag =
      state.mode === "time" || state.mode === "words" ? ` (${state.wordlist})` : "";
    el.resMode.textContent = `${modeKey}${wordlistTag}`;
    el.resRaw.textContent = String(raw);
    el.resConsistency.textContent = `${consistency}%`;
    el.resChars.textContent = `${breakdown.correct}/${breakdown.incorrect}/${breakdown.extra}/${breakdown.missed}`;
    el.resTime.textContent = `${exactElapsedSec.toFixed(1)}s`;

    state.lastResultSummary = `Keyflow · ${wpm} WPM · ${acc}% acc · ${raw} raw · ${consistency}% consistency (${modeKey}${wordlistTag})`;
    el.resCopyBtn.classList.remove("copied");
    el.resCopyLabel.textContent = "Copy Result";

    const weakEntries = Object.entries(state.keyMisses)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    renderWeakKeys(weakEntries);

    if (state.mode === "quote" && state.quoteAuthor) {
      el.resQuoteCredit.textContent = `Quote by ${state.quoteAuthor}`;
      el.resQuoteCredit.classList.remove("hidden");
    } else {
      el.resQuoteCredit.classList.add("hidden");
    }

    requestAnimationFrame(() => {
      KeyflowChart.render(el.wpmChart, el.chartTooltip, state.timeline);
    });
  }

  /* ---------------- Focus & Overlay ---------------- */

  function focusTypingInput() {
    if (state.status === "finished") return;
    if (
      !el.customModal.classList.contains("hidden") ||
      !el.historyModal.classList.contains("hidden")
    ) {
      return;
    }
    el.typingInput.focus({ preventScroll: true });
    el.blurOverlay.classList.add("hidden");
    el.typingBoxWrapper.classList.add("is-focused");
    markCaretActive();
  }

  /* ---------------- Modals & Stats ---------------- */

  function updateFooterPB() {
    const key = getModeKey();
    const pb = store.pbs[key];
    el.footerPb.textContent = pb
      ? `Best (${key}): ${pb.wpm} WPM · ${pb.acc}%`
      : `Best (${key}): —`;
  }

  function updateCustomWordCount() {
    const val = el.customTextarea.value.trim();
    const words = val ? val.split(/\s+/).length : 0;
    const chars = el.customTextarea.value.length;
    el.customWordCount.textContent = `${words} word${words === 1 ? "" : "s"} · ${chars} chars`;
  }

  function openCustomModal() {
    el.customTextarea.value = state.customText;
    updateCustomWordCount();
    el.customModal.classList.remove("hidden");
    el.customTextarea.focus();
  }

  function resetClearConfirmUI() {
    el.clearHistoryBtn.classList.remove("hidden");
    el.clearConfirmActions.classList.add("hidden");
  }

  function openHistoryModal() {
    resetClearConfirmUI();
    const runs = store.history;
    el.statTotalTests.textContent = String(runs.length);
    if (runs.length) {
      const avgWpm = Math.round(runs.reduce((s, r) => s + r.wpm, 0) / runs.length);
      const bestWpm = Math.max(...runs.map((r) => r.wpm));
      const avgAcc = Math.round(runs.reduce((s, r) => s + r.acc, 0) / runs.length);
      el.statAvgWpm.textContent = String(avgWpm);
      el.statBestWpm.textContent = String(bestWpm);
      el.statAvgAcc.textContent = `${avgAcc}%`;
    } else {
      el.statAvgWpm.textContent = "0";
      el.statBestWpm.textContent = "0";
      el.statAvgAcc.textContent = "0%";
    }

    // Recent WPM trend bar visualization (oldest -> newest across up to 14 runs)
    if (runs.length >= 2) {
      const recent = runs.slice(0, 14).reverse();
      const maxRun = Math.max(1, ...recent.map((r) => r.wpm));
      el.trendBars.innerHTML = "";
      recent.forEach((r) => {
        const bar = document.createElement("div");
        bar.className = "trend-bar";
        const pct = Math.max(18, Math.round((r.wpm / maxRun) * 100));
        bar.style.height = `${pct}%`;
        bar.title = `${r.wpm} WPM · ${r.acc}% (${r.mode})`;
        el.trendBars.appendChild(bar);
      });

      const latest = recent[recent.length - 1].wpm;
      const prevSlice = recent.slice(0, -1);
      const prevAvg = prevSlice.reduce((s, r) => s + r.wpm, 0) / prevSlice.length;
      const diff = Math.round(latest - prevAvg);
      const sign = diff > 0 ? "+" : "";
      el.trendDelta.textContent = `Latest ${latest} WPM (${sign}${diff} vs recent avg)`;
      el.trendCard.classList.remove("hidden");
    } else {
      el.trendCard.classList.add("hidden");
    }

    // Personal bests grid
    const standardModes = ["time 15", "time 30", "time 60", "words 10", "words 25", "words 50"];
    el.pbGrid.innerHTML = "";
    standardModes.forEach((mk) => {
      const pb = store.pbs[mk];
      const tile = document.createElement("div");
      tile.className = "pb-tile";
      tile.innerHTML = `
        <span class="pb-mode">${mk}</span>
        <span class="pb-score">${pb ? pb.wpm : "—"}</span>
        <span class="pb-acc">${pb ? `${pb.acc}% acc` : "no record"}</span>
      `;
      el.pbGrid.appendChild(tile);
    });

    // History table
    el.historyTbody.innerHTML = "";
    if (!runs.length) {
      el.historyTbody.innerHTML =
        '<tr><td colspan="6" class="empty-row">Complete a test to see your history.</td></tr>';
      el.clearHistoryBtn.classList.add("hidden");
    } else {
      runs.slice(0, 20).forEach((r) => {
        const tr = document.createElement("tr");
        const dt = new Date(r.date);
        const timeStr = dt.toLocaleDateString(undefined, { month: "short", day: "numeric" });
        tr.innerHTML = `
          <td class="history-wpm-cell">${r.wpm}</td>
          <td class="num-col">${r.raw}</td>
          <td class="num-col">${r.acc}%</td>
          <td class="num-col">${r.consistency}%</td>
          <td>${r.mode}</td>
          <td class="date-col history-date-cell">${timeStr}</td>
        `;
        el.historyTbody.appendChild(tr);
      });
    }

    el.historyModal.classList.remove("hidden");
  }

  function closeModal(id) {
    const modal = $(id);
    if (modal) modal.classList.add("hidden");
    resetClearConfirmUI();
    focusTypingInput();
  }

  function closeThemeMenu() {
    el.themeMenu.classList.add("hidden");
    el.themeTrigger.setAttribute("aria-expanded", "false");
  }

  /* ---------------- Event Wiring ---------------- */

  function bindEvents() {
    // Modifier toggles
    el.modifierGroup.querySelectorAll(".toggle-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.toggle;
        state[key] = !state[key];
        saveStore();
        renderConfigUI();
        startNewTest({ focus: true });
      });
    });

    // Mode buttons
    el.modeGroup.querySelectorAll(".cfg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextMode = btn.dataset.mode;
        state.mode = nextMode;
        saveStore();
        renderConfigUI();
        if (nextMode === "custom") {
          openCustomModal();
        } else {
          startNewTest({ focus: true });
        }
        updateFooterPB();
      });
    });

    // Wordlist buttons
    el.wordlistGroup.querySelectorAll("[data-wordlist]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.wordlist = btn.dataset.wordlist;
        saveStore();
        renderConfigUI();
        startNewTest({ focus: true });
      });
    });

    // Zen / Focus dimming toggle
    el.zenToggle.addEventListener("click", () => {
      state.zenMode = !state.zenMode;
      updateZenUI();
      saveStore();
      focusTypingInput();
    });

    // Caret style cycle
    el.caretToggle.addEventListener("click", () => {
      const idx = CARET_STYLES.findIndex((c) => c.id === state.caretStyle);
      const next = CARET_STYLES[(idx + 1) % CARET_STYLES.length];
      applyCaretStyle(next.id);
      saveStore();
      positionCaret();
      focusTypingInput();
    });

    // Theme picker popover
    el.themeTrigger.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = el.themeMenu.classList.contains("hidden");
      el.themeMenu.classList.toggle("hidden", !willOpen);
      el.themeTrigger.setAttribute("aria-expanded", String(willOpen));
    });

    el.themeMenu.querySelectorAll(".theme-option").forEach((opt) => {
      opt.addEventListener("click", () => {
        applyTheme(opt.dataset.themeValue, true);
        closeThemeMenu();
        focusTypingInput();
      });
    });

    document.addEventListener("click", (e) => {
      if (!el.themePicker.contains(e.target)) {
        closeThemeMenu();
      }
    });

    // Sound toggle
    el.soundToggle.addEventListener("click", () => {
      const next = !KeyflowAudio.isEnabled();
      KeyflowAudio.setEnabled(next);
      updateSoundUI(next);
      if (next) KeyflowAudio.playClick(false);
      saveStore();
      focusTypingInput();
    });

    // Restart / Repeat / Copy buttons
    el.brandReset.addEventListener("click", () => startNewTest({ focus: true }));
    el.restartBtn.addEventListener("click", () => startNewTest({ focus: true }));
    el.repeatBtn.addEventListener("click", () => startNewTest({ repeat: true, focus: true }));
    el.resNextBtn.addEventListener("click", () => startNewTest({ focus: true }));
    el.resRepeatBtn.addEventListener("click", () => startNewTest({ repeat: true, focus: true }));

    el.resCopyBtn.addEventListener("click", () => {
      if (!state.lastResultSummary) return;
      const onCopied = () => {
        el.resCopyBtn.classList.add("copied");
        el.resCopyLabel.textContent = "Copied!";
        clearTimeout(state.copyTimer);
        state.copyTimer = setTimeout(() => {
          el.resCopyBtn.classList.remove("copied");
          el.resCopyLabel.textContent = "Copy Result";
        }, 1800);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(state.lastResultSummary).then(onCopied).catch(() => {});
      }
    });

    // Focus handling
    el.typingBoxWrapper.addEventListener("click", focusTypingInput);
    el.blurOverlay.addEventListener("click", focusTypingInput);

    el.typingInput.addEventListener("blur", () => {
      el.typingBoxWrapper.classList.remove("is-focused");
      if (
        state.status !== "finished" &&
        el.customModal.classList.contains("hidden") &&
        el.historyModal.classList.contains("hidden") &&
        el.themeMenu.classList.contains("hidden")
      ) {
        el.blurOverlay.classList.remove("hidden");
      }
    });

    el.typingInput.addEventListener("focus", () => {
      el.blurOverlay.classList.add("hidden");
      el.typingBoxWrapper.classList.add("is-focused");
    });

    // Keydown on hidden input (navigation, backspace, shortcuts)
    el.typingInput.addEventListener("keydown", (e) => {
      if (typeof e.getModifierState === "function") {
        el.capslockBadge.classList.toggle("hidden", !e.getModifierState("CapsLock"));
      }

      if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace(e.ctrlKey || e.altKey || e.metaKey);
        return;
      }

      if (e.key === "Tab") {
        e.preventDefault();
        state.tabPressedAt = performance.now();
        return;
      }

      if (e.key === "Enter" && performance.now() - state.tabPressedAt < 900) {
        e.preventDefault();
        state.tabPressedAt = 0;
        startNewTest({ focus: true });
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        startNewTest({ focus: true });
        return;
      }
    });

    // Text input event (desktop + IME + mobile reliable)
    el.typingInput.addEventListener("input", () => {
      const val = el.typingInput.value;
      el.typingInput.value = "";
      if (!val) return;
      for (const ch of val) {
        if (ch === "\n" || ch === "\r") continue;
        handleCharacterInput(ch);
      }
    });

    // Global keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      if (typeof e.getModifierState === "function") {
        el.capslockBadge.classList.toggle("hidden", !e.getModifierState("CapsLock"));
      }

      const customOpen = !el.customModal.classList.contains("hidden");
      const historyOpen = !el.historyModal.classList.contains("hidden");
      const themeOpen = !el.themeMenu.classList.contains("hidden");

      if (e.key === "Escape") {
        if (themeOpen) {
          closeThemeMenu();
          focusTypingInput();
          return;
        }
        if (customOpen) {
          closeModal("custom-modal");
          return;
        }
        if (historyOpen) {
          closeModal("history-modal");
          return;
        }
      }

      if (customOpen || historyOpen) return;

      if (e.key === "Tab") {
        state.tabPressedAt = performance.now();
        return;
      }

      if (e.key === "Enter" && performance.now() - state.tabPressedAt < 900) {
        e.preventDefault();
        state.tabPressedAt = 0;
        startNewTest({ focus: true });
        return;
      }

      if (
        !el.typingView.classList.contains("hidden") &&
        document.activeElement !== el.typingInput &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.key.length === 1
      ) {
        closeThemeMenu();
        focusTypingInput();
      }
    });

    // Custom modal
    el.customTextarea.addEventListener("input", updateCustomWordCount);
    el.customPresets.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = CUSTOM_PRESETS[btn.dataset.preset];
        if (preset) {
          el.customTextarea.value = preset;
          updateCustomWordCount();
          el.customTextarea.focus();
        }
      });
    });

    el.customApplyBtn.addEventListener("click", () => {
      const txt = el.customTextarea.value.trim();
      if (txt) {
        state.customText = txt;
        saveStore();
      }
      closeModal("custom-modal");
      startNewTest({ focus: true });
    });

    // History modal & two-step clear confirmation
    el.historyBtn.addEventListener("click", openHistoryModal);

    el.clearHistoryBtn.addEventListener("click", () => {
      el.clearHistoryBtn.classList.add("hidden");
      el.clearConfirmActions.classList.remove("hidden");
    });

    el.clearConfirmNo.addEventListener("click", resetClearConfirmUI);

    el.clearConfirmYes.addEventListener("click", () => {
      store.history = [];
      store.pbs = {};
      saveStore();
      updateFooterPB();
      openHistoryModal();
    });

    // Modal close buttons & backdrop clicks
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });

    [el.customModal, el.historyModal].forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

    // Responsive caret & chart resize
    window.addEventListener("resize", () => {
      if (!el.typingView.classList.contains("hidden")) {
        positionCaret();
      }
      if (!el.resultsView.classList.contains("hidden")) {
        KeyflowChart.rerender(el.wpmChart, el.chartTooltip);
      }
    });
  }

  init();
})();
