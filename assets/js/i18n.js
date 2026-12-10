/* Client-side language support for Big Tech, Big Beast. */
(() => {
  "use strict";

  const SUPPORTED = ["en-US", "pt-BR"];
  const STORAGE_KEY = "btbb-language";
  const DEFAULT_LANGUAGE = "en-US";
  const basePath = location.pathname.includes("/dossiers/") ? "../" : "./";
  const originalText = new WeakMap();
  const originalAttributes = new Map();
  const originalTitle = document.title;
  const descriptionElement = document.querySelector('meta[name="description"]');
  const originalDescription = descriptionElement?.content || "";
  let catalog = {};
  let activeLanguage = DEFAULT_LANGUAGE;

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
    for (const preference of (navigator.languages || [navigator.language])) {
      const detected = normalizeLanguage(preference);
      if (detected) return detected;
    }
    return DEFAULT_LANGUAGE;
  };

  const translateKey = key => {
    const slug = location.pathname.split("/").pop().replace(/\\.html$/i, "");
    const exact = catalog.dossierText?.[key] || catalog.text?.[key];
    if (exact) return exact;
    const prefixes = [
      ["POWER INDEX /", "ÍNDICE DO PODER /"],
      ["COUNTERFORCE /", "CONTRAFORÇA /"],
      ["NEUTRALFORCE /", "FORÇA NEUTRA /"],
      ["PERSONAL DOSSIER /", "DOSSIÊ PESSOAL /"],
      ["DOSSIER /", "DOSSIÊ /"],
      ["Photo:", "Foto:"],
      ["Photograph:", "Fotografia:"],
      ["Photograph source:", "Fonte da fotografia:"],
      ["Photo source:", "Fonte da fotografia:"],
      ["Source and license", "Fonte e licença"],
      ["Source and file record", "Fonte e registro do arquivo"],
      ["Public profile avatar:", "Avatar de perfil público:"],
      ["Public GitHub avatar", "Avatar público do GitHub"],
      ["Public GitHub profile avatar.", "Avatar público do perfil no GitHub."],
      ["Photo source and CC BY 2.0 license", "Fonte da fotografia e licença CC BY 2.0"],
      ["Campaign coverage and image", "Reportagem sobre a campanha e imagem"]
    ];
    for (const [source, translated] of prefixes) {
      if (key.startsWith(source)) return translated + key.slice(source.length);
    }
    return key;
  };

  // Translate complete text nodes without destroying surrounding markup.
  const translateTextNodes = root => {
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
      if (!originalText.has(node)) originalText.set(node, node.nodeValue);
      const source = originalText.get(node);
      const key = source.trim();
      const translated = translateKey(key);
      const leading = source.match(/^\s*/)?.[0] || "";
      const trailing = source.match(/\s*$/)?.[0] || "";
      node.nodeValue = leading + translated + trailing;
    }
  };

  const translateAttributes = () => {
    // Restore original attributes first, so switching back to English is complete.
    for (const [element, saved] of originalAttributes.entries()) {
      for (const [attribute, value] of Object.entries(saved)) {
        if (value === null) element.removeAttribute(attribute);
        else element.setAttribute(attribute, value);
      }
    }
    for (const [selector, attributes] of Object.entries(catalog.attributes || {})) {
      document.querySelectorAll(selector).forEach(element => {
        let saved = originalAttributes.get(element);
        if (!saved) {
          saved = {};
          originalAttributes.set(element, saved);
        }
        for (const [attribute, value] of Object.entries(attributes)) {
          if (!(attribute in saved)) saved[attribute] = element.getAttribute(attribute);
          element.setAttribute(attribute, value);
        }
      });
    }
    const slug = location.pathname.split("/").pop().replace(/\\.html$/i, "");
    document.title = catalog.documentTitleBySlug?.[slug] || catalog.documentTitles?.[originalTitle] || originalTitle;
    const description = document.querySelector('meta[name="description"]');
    if (description) description.content = catalog.descriptionBySlug?.[slug] || catalog.descriptions?.[originalDescription] || originalDescription;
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
        if (!response.ok) throw new Error("Shared catalog HTTP " + response.status);
        catalog = await response.json();

        // Each dossier has a focused catalog, keeping long editorial translations modular.
        const dossierMatch = location.pathname.match(/\/dossiers\/([^/]+)\.html$/);
        if (dossierMatch) {
          const dossierResponse = await fetch(basePath + "assets/i18n/dossiers/" + dossierMatch[1] + ".json", { cache: "no-cache" });
          if (!dossierResponse.ok) throw new Error("Dossier catalog HTTP " + dossierResponse.status);
          const dossierCatalog = await dossierResponse.json();
          catalog.dossierText = { ...(dossierCatalog.text || {}) };
          catalog.attributes = { ...(catalog.attributes || {}), ...(dossierCatalog.attributes || {}) };
          catalog.documentTitles = { ...(catalog.documentTitles || {}), ...(dossierCatalog.documentTitles || {}) };
          catalog.descriptions = { ...(catalog.descriptions || {}), ...(dossierCatalog.descriptions || {}) };

          // Merge shared and per-dossier editorial translation batches.
          const batchPaths = [
            "pt-BR-dossiers.json",
            "pt-BR-dossiers-2.json",
            "pt-BR-dossiers-3.json",
            "pt-BR-dossiers-4.json",
            "pt-BR-dossiers-5.json",
            "pt-BR-dossiers-6.json"
          ];
          for (const batchPath of batchPaths) {
            const batchResponse = await fetch(basePath + "assets/i18n/" + batchPath, { cache: "no-cache" });
            if (!batchResponse.ok) throw new Error("Translation batch HTTP " + batchResponse.status + ": " + batchPath);
            const batch = await batchResponse.json();
            catalog.text = { ...(catalog.text || {}), ...(batch.text || {}) };
            catalog.dossierText = { ...(catalog.dossierText || {}), ...(batch.dossiers?.[dossierMatch[1]] || {}) };
            if (batch.documentTitleBySlug?.[dossierMatch[1]]) catalog.pageTitle = batch.documentTitleBySlug[dossierMatch[1]];
            if (batch.descriptionBySlug?.[dossierMatch[1]]) catalog.pageDescription = batch.descriptionBySlug[dossierMatch[1]];
          }
        }
      } catch (error) {
        console.error("[i18n] Could not load Portuguese catalog; keeping English.", error);
        catalog = {};
        activeLanguage = DEFAULT_LANGUAGE;
        document.documentElement.lang = DEFAULT_LANGUAGE;
        document.documentElement.dataset.language = DEFAULT_LANGUAGE;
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