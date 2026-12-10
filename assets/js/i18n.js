/* Client-side language support for Big Tech, Big Beast. */
(() => {
  "use strict";

  const SUPPORTED = ["en-US", "pt-BR"];
  const STORAGE_KEY = "btbb-language";
  const DEFAULT_LANGUAGE = "en-US";
  const basePath = location.pathname.includes("/dossiers/") ? "../" : "./";
  const dossierSlug = location.pathname.match(/\/dossiers\/([^/]+)\.html$/)?.[1] || null;
  const originalText = new WeakMap();
  const originalAttributes = new Map();
  const originalTitle = document.title;
  const descriptionElement = document.querySelector('meta[name="description"]');
  const originalDescription = descriptionElement?.content || "";
  let catalog = {};
  let activeLanguage = DEFAULT_LANGUAGE;
  let languageRequestId = 0;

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

  // Resolve page-specific text first, then shared labels and safe prefix translations.
  const translateKey = key => {
    const dossierText = dossierSlug ? catalog.dossiers?.[dossierSlug]?.[key] : null;
    const exact = dossierText || catalog.text?.[key];
    if (exact) return exact;

    const prefixes = [
      ["POWER INDEX /", "ÍNDICE DO PODER /"],
      ["COUNTERFORCE /", "CONTRAFORÇA /"],
      ["NEUTRALFORCE /", "FORÇA NEUTRA /"],
      ["PERSONAL DOSSIER /", "DOSSIÊ PESSOAL /"],
      ["DOSSIER /", "DOSSIÊ /"],
      ["Photo:", "Foto:"],
      ["Photograph:", "Fotografia:"],
      ["Photograph of ", "Fotografia de "],
      ["Image of ", "Imagem de "],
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

    // Translate accessible labels and image descriptions when a matching entry exists.
    const translatableAttributes = ["aria-label", "alt", "title", "placeholder"];
    document.querySelectorAll(translatableAttributes.map(attribute => "[" + attribute + "]").join(",")).forEach(element => {
      for (const attribute of translatableAttributes) {
        const value = element.getAttribute(attribute);
        if (!value) continue;
        const translated = translateKey(value.trim());
        if (translated !== value.trim()) {
          let saved = originalAttributes.get(element);
          if (!saved) {
            saved = {};
            originalAttributes.set(element, saved);
          }
          if (!(attribute in saved)) saved[attribute] = value;
          element.setAttribute(attribute, translated);
        }
      }
    });

    document.title = (dossierSlug && catalog.documentTitleBySlug?.[dossierSlug])
      || catalog.documentTitles?.[originalTitle]
      || originalTitle;
    const description = document.querySelector('meta[name="description"]');
    if (description) {
      description.content = (dossierSlug && catalog.descriptionBySlug?.[dossierSlug])
        || catalog.descriptions?.[originalDescription]
        || originalDescription;
    }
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
    const switcher = document.querySelector(".language-switch");
    if (switcher) switcher.setAttribute("aria-label", activeLanguage === "pt-BR" ? "Idioma" : "Language");
    document.querySelectorAll(".language-switch button").forEach(button => {
      const selected = button.dataset.language === activeLanguage;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
  };

  const setLanguage = async language => {
    const normalized = normalizeLanguage(language);
    if (!normalized || !SUPPORTED.includes(normalized)) return;
    const requestId = ++languageRequestId;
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
        const sharedResponse = await fetch(basePath + "assets/i18n/pt-BR.json", { cache: "no-cache" });
        if (!sharedResponse.ok) throw new Error("Shared catalog HTTP " + sharedResponse.status);
        catalog = await sharedResponse.json();

        const editorialResponse = await fetch(basePath + "assets/i18n/pt-BR-editorial.json", { cache: "no-cache" });
        if (!editorialResponse.ok) throw new Error("Editorial catalog HTTP " + editorialResponse.status);
        const editorialCatalog = await editorialResponse.json();

        catalog.text = { ...(catalog.text || {}), ...(editorialCatalog.text || {}) };
        catalog.dossiers = editorialCatalog.dossiers || {};
        catalog.documentTitleBySlug = editorialCatalog.documentTitleBySlug || {};
        catalog.descriptionBySlug = editorialCatalog.descriptionBySlug || {};

        // Merge the dedicated dossier catalog last so later refinements win.
        if (dossierSlug) {
          const dossierResponse = await fetch(basePath + "assets/i18n/dossiers/" + dossierSlug + ".json", { cache: "no-cache" });
          if (!dossierResponse.ok) throw new Error("Dossier catalog HTTP " + dossierResponse.status);
          const dossierCatalog = await dossierResponse.json();
          catalog.dossiers[dossierSlug] = {
            ...(catalog.dossiers[dossierSlug] || {}),
            ...(dossierCatalog.text || {})
          };
          catalog.attributes = { ...(catalog.attributes || {}), ...(dossierCatalog.attributes || {}) };
        }
      } catch (error) {
        if (requestId !== languageRequestId) return;
        console.error("[i18n] Could not load Portuguese catalog; keeping English.", error);
        catalog = {};
        activeLanguage = DEFAULT_LANGUAGE;
        document.documentElement.lang = DEFAULT_LANGUAGE;
        document.documentElement.dataset.language = DEFAULT_LANGUAGE;
      }
    }

    if (requestId !== languageRequestId) return;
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