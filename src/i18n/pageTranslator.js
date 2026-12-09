/**
 * FarmLink page translator.
 *
 * The Google Translate gadget translated the page in place and kept old
 * translated nodes, so one page could show two languages at once (Kannada with
 * some Hindi words left over). This module translates every text node itself:
 *
 *  - each node keeps its English source text, so a language switch is exact;
 *  - new nodes from React renders are translated by a MutationObserver;
 *  - answers are cached per language in localStorage.
 */
const CACHE_PREFIX = "farmlink_tr_v1_";
const SKIP_SELECTOR =
  '[translate="no"], .notranslate, .fl-translate, script, style, noscript, textarea, input, code, pre';

let currentLanguage = "en";
let cache = {};
let observer = null;
let timer = null;
let queue = Promise.resolve();

const sources = new WeakMap();
const applied = new WeakMap();

function loadCache(language) {
  try {
    return JSON.parse(localStorage.getItem(CACHE_PREFIX + language) || "{}");
  } catch {
    return {};
  }
}

function saveCache(language) {
  try {
    localStorage.setItem(CACHE_PREFIX + language, JSON.stringify(cache));
  } catch {
    // Storage full or blocked: the live page is already translated.
  }
}

function isSkipped(node) {
  const element = node.parentElement;
  if (!element) return true;
  return Boolean(element.closest(SKIP_SELECTOR));
}

function hasEnglish(text) {
  return /[A-Za-z]/.test(text);
}

function walkTextNodes(root, visit) {
  if (!root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    visit(node);
    node = walker.nextNode();
  }
}

function withWhitespace(source, translated) {
  const lead = source.match(/^\s*/)?.[0] || "";
  const trail = source.match(/\s*$/)?.[0] || "";
  return `${lead}${translated.trim()}${trail}`;
}

function collectMissing(root) {
  const missing = new Set();

  walkTextNodes(root, (node) => {
    if (isSkipped(node)) return;
    const value = node.nodeValue;
    if (!value) return;

    const shown = applied.get(node);
    if (!shown || shown.value !== value) {
      sources.set(node, value);
      applied.delete(node);
    }

    const source = sources.get(node);
    if (!source || !hasEnglish(source)) return;
    if (!(source in cache)) missing.add(source);
  });

  return [...missing];
}

function applyTranslations(root) {
  walkTextNodes(root, (node) => {
    if (isSkipped(node)) return;
    const source = sources.get(node);
    if (!source) return;

    const translated = currentLanguage === "en" ? source : cache[source];
    if (!translated) return;

    const value = withWhitespace(source, translated);
    if (node.nodeValue !== value) {
      node.nodeValue = value;
    }
    applied.set(node, { language: currentLanguage, value });
  });
}

async function fetchTranslations(list, language) {
  const size = 60;

  for (let index = 0; index < list.length; index += size) {
    const chunk = list.slice(index, index + size);
    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: language, texts: chunk }),
      });
      if (!response.ok) return;
      const data = await response.json();
      const translations = data?.translations || [];
      translations.forEach((text, position) => {
        if (text) cache[chunk[position]] = text;
      });
    } catch {
      return;
    }
  }
}

function startObserver() {
  if (observer || typeof MutationObserver === "undefined") return;

  observer = new MutationObserver(() => {
    if (currentLanguage === "en") return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      translatePage(currentLanguage);
    }, 250);
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
}

export function translatePage(language) {
  queue = queue.then(async () => {
    currentLanguage = language;
    startObserver();

    if (language === "en") {
      applyTranslations(document.body);
      return;
    }

    cache = loadCache(language);

    for (let round = 0; round < 4; round += 1) {
      const missing = collectMissing(document.body);
      if (!missing.length) break;
      await fetchTranslations(missing, language);
      applyTranslations(document.body);
    }

    applyTranslations(document.body);
    saveCache(language);
  });

  return queue;
}

export function currentLanguageCode() {
  return currentLanguage;
}
