/* Wordlists, quotes, and text generators for Keyflow */

window.KeyflowData = (() => {
  const COMMON_WORDS = [
    "the", "be", "of", "and", "a", "to", "in", "he", "have", "it",
    "that", "for", "they", "with", "as", "not", "on", "she", "at", "by",
    "this", "we", "you", "do", "but", "from", "or", "which", "one", "would",
    "all", "will", "there", "say", "who", "make", "when", "can", "more", "if",
    "no", "man", "out", "other", "so", "what", "time", "up", "go", "about",
    "than", "into", "could", "state", "only", "new", "year", "some", "take", "come",
    "these", "know", "see", "use", "get", "like", "then", "first", "any", "work",
    "now", "may", "such", "give", "over", "think", "most", "even", "find", "day",
    "also", "after", "way", "many", "must", "look", "before", "great", "back", "through",
    "long", "where", "much", "should", "well", "people", "down", "own", "just", "because",
    "good", "each", "those", "feel", "seem", "how", "high", "too", "place", "little",
    "world", "very", "still", "nation", "hand", "old", "life", "tell", "write", "become",
    "here", "show", "house", "both", "between", "need", "mean", "call", "develop", "under",
    "last", "right", "move", "thing", "general", "school", "never", "same", "another", "begin",
    "while", "number", "part", "turn", "real", "leave", "might", "want", "point", "form",
    "off", "child", "few", "small", "since", "against", "ask", "late", "home", "interest",
    "large", "person", "end", "open", "public", "follow", "during", "present", "without", "again",
    "hold", "govern", "around", "possible", "head", "consider", "word", "program", "problem", "however",
    "lead", "system", "set", "order", "eye", "plan", "run", "keep", "face", "fact",
    "group", "play", "stand", "increase", "early", "course", "change", "help", "line", "city"
  ];

  const EXTENDED_WORDS = [
    ...COMMON_WORDS,
    "account", "achieve", "across", "action", "active", "actual", "adapt", "address", "adjust", "advance",
    "advice", "affect", "afford", "agency", "ahead", "allow", "almost", "alone", "already", "always",
    "amount", "analyze", "ancient", "angle", "animal", "answer", "appear", "apply", "approach", "archive",
    "argue", "arrange", "arrive", "article", "artist", "aspect", "assign", "assume", "attach", "attempt",
    "attend", "author", "autumn", "avoid", "award", "aware", "balance", "barrier", "basic", "battery",
    "beyond", "binary", "border", "bottle", "bottom", "branch", "breath", "bridge", "bright", "broken",
    "browser", "budget", "buffer", "build", "button", "camera", "cancel", "canvas", "capable", "carbon",
    "career", "careful", "carpet", "carry", "center", "century", "certain", "chance", "channel", "chapter",
    "charge", "choice", "circle", "circuit", "classic", "clean", "clear", "client", "climate", "clock",
    "closer", "cloud", "coffee", "collect", "column", "combine", "comfort", "command", "comment", "commit",
    "common", "compare", "compile", "complex", "concept", "concern", "confirm", "connect", "console", "contain",
    "content", "context", "control", "convert", "corner", "correct", "create", "credit", "crisis", "crystal",
    "culture", "current", "custom", "cycle", "damage", "danger", "debate", "decade", "decide", "declare",
    "default", "defend", "define", "degree", "deliver", "demand", "depend", "deploy", "derive", "design",
    "detail", "detect", "device", "digital", "direct", "discuss", "display", "distance", "divide", "domain",
    "double", "draft", "dragon", "drawer", "dream", "driver", "dynamic", "editor", "effect", "effort",
    "either", "element", "emerge", "emotion", "enable", "encode", "energy", "engine", "enough", "ensure",
    "entire", "entity", "equal", "escape", "estate", "evening", "event", "exact", "examine", "example",
    "exceed", "except", "exchange", "expand", "expect", "expert", "explain", "explore", "export", "express",
    "extend", "fabric", "factor", "failure", "famous", "feature", "figure", "filter", "finger", "finish",
    "flight", "flower", "fluent", "focus", "folder", "forest", "forget", "formal", "format", "forward",
    "frame", "friend", "future", "galaxy", "garden", "gather", "gentle", "global", "golden", "govern",
    "guitar", "habit", "handle", "happen", "harbor", "harvest", "health", "height", "hidden", "history",
    "horizon", "impact", "import", "improve", "include", "income", "index", "inform", "input", "inside",
    "install", "instant", "intent", "invest", "island", "journal", "journey", "justice", "kernel", "keyboard",
    "kitchen", "launch", "layer", "leader", "legacy", "legend", "length", "lesson", "letter", "library",
    "listen", "little", "locate", "logic", "machine", "manage", "manner", "manual", "margin", "market",
    "master", "matrix", "matter", "measure", "medium", "member", "memory", "mental", "mentor", "method",
    "metric", "middle", "minute", "mirror", "mobile", "modern", "module", "moment", "monitor", "motion",
    "mountain", "museum", "mutual", "narrow", "native", "nature", "nearby", "network", "neural", "neutral",
    "normal", "notice", "notion", "object", "obtain", "obvious", "office", "offset", "online", "option",
    "orange", "origin", "output", "oxygen", "package", "packet", "palace", "panel", "parent", "partner",
    "pattern", "pause", "pencil", "people", "perfect", "perform", "period", "permit", "phrase", "planet",
    "player", "pocket", "poetry", "polish", "portal", "portion", "powder", "practice", "prefer", "prepare",
    "pretty", "prevent", "primary", "printer", "privacy", "process", "produce", "product", "profile", "project",
    "promise", "promote", "protect", "provide", "purpose", "puzzle", "python", "quality", "quarter", "quiet",
    "random", "rating", "reader", "reason", "recent", "record", "reduce", "reflect", "reform", "region",
    "relate", "release", "remain", "remark", "remote", "remove", "render", "repair", "repeat", "replace",
    "report", "request", "require", "rescue", "research", "resolve", "respond", "restore", "result", "retail",
    "retain", "return", "reveal", "review", "reward", "rhythm", "ribbon", "rocket", "routine", "runner",
    "safety", "sample", "saving", "scheme", "screen", "script", "search", "season", "second", "secret",
    "section", "secure", "select", "senior", "sensor", "series", "server", "session", "settle", "shadow",
    "shared", "shield", "signal", "silent", "silver", "simple", "single", "sketch", "smooth", "socket",
    "source", "speech", "sphere", "spirit", "spread", "spring", "square", "stable", "status", "steady",
    "stream", "street", "stress", "strict", "string", "strong", "studio", "submit", "subtle", "sudden",
    "summer", "supply", "support", "surface", "switch", "symbol", "syntax", "system", "tablet", "tackle",
    "talent", "target", "temple", "tensor", "theory", "thread", "thrive", "ticket", "timber", "toggle",
    "toward", "travel", "treaty", "tunnel", "unique", "update", "upload", "useful", "valley", "value",
    "vector", "velvet", "verify", "version", "vessel", "victor", "virtual", "vision", "visual", "volume",
    "wander", "wealth", "weapon", "weather", "window", "winner", "winter", "wisdom", "wonder", "worker",
    "writer", "yellow", "zenith"
  ];

  const CODE_WORDS = [
    "const", "let", "function", "return", "async", "await", "import", "export", "default", "class",
    "extends", "super", "constructor", "interface", "type", "enum", "struct", "impl", "match", "switch",
    "case", "break", "continue", "while", "forEach", "map", "filter", "reduce", "Promise", "resolve",
    "reject", "try", "catch", "finally", "throw", "new", "this", "null", "undefined", "true", "false",
    "typeof", "instanceof", "=>", "===", "!==", "&&", "||", "??", "?.", "++", "--", "+=", "-=",
    "arr.length", "obj.keys()", "JSON.parse", "Math.max", "console.log", "fetch(url)", "res.json()",
    "setTimeout", "requestAnimationFrame", "localStorage", "document.querySelector", "addEventListener",
    "module.exports", "process.env", "Array.from", "Object.assign", "String.trim()", "Number.isNaN",
    "<div>", "</div>", "<span>", "useState", "useEffect", "useMemo", "props", "children", "key={id}",
    "git", "commit", "branch", "rebase", "merge", "stash", "docker", "build", "deploy", "schema",
    "index", "query", "SELECT", "WHERE", "JOIN", "GROUP", "ORDER", "LIMIT", "INSERT", "UPDATE",
    "DELETE", "status", "header", "payload", "token", "cache", "mutex", "thread", "socket", "stream",
    "buffer", "binary", "hex", "utf8", "regex", "parse", "compile", "bundle", "minify", "lint",
    "test", "assert", "expect", "mock", "stub", "benchmark", "profile", "latency", "throughput"
  ];

  const QUOTES = [
    {
      text: "Simplicity is prerequisite for reliability. Programmers waste enormous amounts of time thinking about, or worrying about, the speed of noncritical parts of their programs.",
      author: "Edsger W. Dijkstra",
      length: "medium"
    },
    {
      text: "Programs must be written for people to read, and only incidentally for machines to execute.",
      author: "Harold Abelson",
      length: "short"
    },
    {
      text: "First, solve the problem. Then, write the code.",
      author: "John Johnson",
      length: "short"
    },
    {
      text: "Any fool can write code that a computer can understand. Good programmers write code that humans can understand.",
      author: "Martin Fowler",
      length: "medium"
    },
    {
      text: "Perfection is achieved, not when there is nothing more to add, but when there is nothing left to take away.",
      author: "Antoine de Saint-Exupery",
      length: "medium"
    },
    {
      text: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.",
      author: "Will Durant",
      length: "short"
    },
    {
      text: "The best way to predict the future is to invent it. You cannot wait for inspiration; you have to go after it with a clear mind and steady hands.",
      author: "Alan Kay",
      length: "medium"
    },
    {
      text: "Clean code always looks like it was written by someone who cares. There is nothing obvious that you can do to make it better.",
      author: "Robert C. Martin",
      length: "medium"
    },
    {
      text: "It is not the critic who counts; not the man who points out how the strong man stumbles, or where the doer of deeds could have done them better. The credit belongs to the man who is actually in the arena.",
      author: "Theodore Roosevelt",
      length: "long"
    },
    {
      text: "In the middle of difficulty lies opportunity. Learn from yesterday, live for today, hope for tomorrow. The important thing is not to stop questioning.",
      author: "Albert Einstein",
      length: "medium"
    },
    {
      text: "Typing smoothly is less about forcing raw speed and more about building quiet rhythm. Accuracy creates velocity naturally when your hands stay relaxed and your eyes read one word ahead.",
      author: "Keyflow Studio",
      length: "long"
    },
    {
      text: "Make it work, make it right, make it fast.",
      author: "Kent Beck",
      length: "short"
    }
  ];

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function applyModifiers(words, { punctuation, numbers }) {
    if (!punctuation && !numbers) return words;

    const result = [];
    let capitalizeNext = punctuation;

    for (let i = 0; i < words.length; i++) {
      let w = words[i];

      if (numbers && Math.random() < 0.12) {
        const num = String(Math.floor(Math.random() * 999) + 1);
        result.push(num);
        capitalizeNext = false;
        continue;
      }

      if (punctuation) {
        if (capitalizeNext) {
          w = w.charAt(0).toUpperCase() + w.slice(1);
          capitalizeNext = false;
        }

        const roll = Math.random();
        if (roll < 0.14) {
          w += ",";
        } else if (roll < 0.23) {
          w += pickRandom([".", ".", ".", "!", "?"]);
          capitalizeNext = true;
        } else if (roll < 0.26) {
          w += ";";
        } else if (roll < 0.29 && w.length > 3) {
          w = `"${w}"`;
        }
      }

      result.push(w);
    }

    if (punctuation && result.length > 0 && !/[.!?"]$/.test(result[result.length - 1])) {
      result[result.length - 1] += ".";
    }

    return result;
  }

  function generateWords(count, { wordlist = "common", punctuation = false, numbers = false } = {}) {
    const pool =
      wordlist === "extended"
        ? EXTENDED_WORDS
        : wordlist === "code"
        ? CODE_WORDS
        : COMMON_WORDS;

    const words = [];
    let prev = "";
    for (let i = 0; i < count; i++) {
      let next = pickRandom(pool);
      if (next === prev) next = pickRandom(pool);
      prev = next;
      words.push(next);
    }

    return wordlist === "code"
      ? words
      : applyModifiers(words, { punctuation, numbers });
  }

  function getQuote(lengthFilter = "all") {
    const filtered =
      lengthFilter === "all"
        ? QUOTES
        : QUOTES.filter((q) => q.length === lengthFilter);
    const pool = filtered.length ? filtered : QUOTES;
    const chosen = pickRandom(pool);
    return {
      words: chosen.text.trim().split(/\s+/),
      author: chosen.author
    };
  }

  return {
    generateWords,
    getQuote
  };
})();
