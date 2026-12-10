/* Client-side language support for Big Tech, Big Beast. */
(() => {
  "use strict";

  const SUPPORTED = ["en-US", "pt-BR"];
  const STORAGE_KEY = "btbb-language";
  const DEFAULT_LANGUAGE = "en-US";
  const currentPath = location.pathname;
  const basePath = currentPath.includes("/dossiers/") ? "../" : "./";

  const normalizeLanguage = value => {
    if (!value) return null;
    const normalized = String(value).toLowerCase();
    if (normalized === "pt" || normalized.startsWith("pt-br")) return "pt-BR";
    if (normalized === "en" || normalized.startsWith("en-")) return "en-US";
    return null;
  };

  const detectLanguage = () => {
    try {
      const saved = normalizeLanguage(localStorage.getItem(STORAGE_KEY));
      if (saved) return saved;
    } catch (error) {
      console.warn("[i18n] localStorage unavailable; using browser preference.", error);
    }
    const preferences = navigator.languages || [navigator.language];
    for (const preference of preferences) {
      const detected = normalizeLanguage(preference);
      if (detected) return detected;
    }
    return DEFAULT_LANGUAGE;
  };

  let catalog = {};
  let activeLanguage = DEFAULT_LANGUAGE;

  // Replace only complete text nodes, preserving markup and links around them.
  const translateTextNodes = root => {
    if (!catalog || !Object.keys(catalog).length) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || parent.closest("script, style, noscript, code, pre, textarea, input, select")) {
          return NodeFilter.FILTER_REJECT;
        }
        return node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const original = node.nodeValue.trim();
      const translated = catalog.text?.[original];
      if (translated) {
        const leading = node.nodeValue.match(/^\s*/)?.[0] || "";
        const trailing = node.nodeValue.match(/\s*$/)?.[0] || "";
        node.nodeValue = leading + translated + trailing;
      }
    }
  };

  const translateAttributes = () => {
    const attributeMap = catalog.attributes || {};
    for (const [selector, attributes] of Object.entries(attributeMap)) {
      document.querySelectorAll(selector).forEach(element => {
        for (const [attribute, value] of Object.entries(attributes)) {
          element.setAttribute(attribute, value);
        }
      });
    }
    if (catalog.documentTitle) document.title = catalog.documentTitle;
    const description = document.querySelector('meta[name="description"]');
    if (description && catalog.description) description.content = catalog.description;
  };

  const addLanguageControl = () => {
    if (document.querySelector(".language-switch")) return;
    const host = document.querySelector(".masthead-side") || document.querySelector(".masthead");
    if (!host) return;
    const control = document.createElement("div");
    control.className = "language-switch";
    control.setAttribute("aria-label", "Language");
    control.innerHTML = '<button type="button" data-language="en-US" aria-label="English">EN</button><span aria-hidden="true">/</span><button type="button" data-language="pt-BR" aria-label="Português do Brasil">PT-BR</button>';
    control.addEventListener("click", event => {
      const button = event.target.closest("button[data-language]");
      if (button) setLanguage(button.dataset.language);
    });
    host.append(control);
  };

  const updateLanguageControl = () => {
    document.querySelectorAll(".language-switch button").forEach(button => {
      const selected = button.dataset.language === activeLanguage;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
  };

  const setLanguage = async language => {
    const normalized = normalizeLanguage(language);
    if (!normalized || !SUPPORTED.includes(normalized)) return;
    activeLanguage = normalized;
    document.documentElement.lang = normalized;
    document.documentElement.dataset.language = normalized;
    try {
      localStorage.setItem(STORAGE_KEY, normalized);
    } catch (error) {
      console.warn("[i18n] Could not persist language preference.", error);
    }

    catalog = {};
    if (normalized !== DEFAULT_LANGUAGE) {
      try {
        const response = await fetch(basePath + "assets/i18n/pt-BR.json", { cache: "no-cache" });
        if (!response.ok) throw new Error("HTTP " + response.status);
        catalog = await response.json();
      } catch (error) {
        console.error("[i18n] Could not load Portuguese catalog; keeping English.", error);
        activeLanguage = DEFAULT_LANGUAGE;
        document.documentElement.lang = DEFAULT_LANGUAGE;
      }
    }
    translateTextNodes(document.body);
    translateAttributes();
    updateLanguageControl();
    document.dispatchEvent(new CustomEvent("languagechange", { detail: { language: activeLanguage } }));
  };

  const init = () => {
    addLanguageControl();
    setLanguage(detectLanguage());
  };

  window.BTBBI18n = Object.freeze({
    setLanguage,
    getLanguage: () => activeLanguage,
    supportedLanguages: SUPPORTED
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();