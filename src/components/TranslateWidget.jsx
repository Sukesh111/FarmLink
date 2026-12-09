import React, { useEffect, useRef, useState } from "react";
import { translatePage } from "../i18n/pageTranslator";
import "./TranslateWidget.css";

/**
 * Site language picker. Kannada comes first.
 *
 * The page is translated by src/i18n/pageTranslator.js, so a language change
 * never mixes two languages on one page. The choice is saved and applied
 * again on the next visit.
 *
 * Small button by default, so it does not cover page text. The list opens
 * above the button.
 */
const STORAGE_KEY = "farmlink_site_language";

const LANGUAGES = [
  { code: "kn", label: "ಕನ್ನಡ" },
  { code: "hi", label: "हिन्दी" },
  { code: "ta", label: "தமிழ்" },
  { code: "te", label: "తెలుగు" },
  { code: "ml", label: "മലയാളം" },
  { code: "bn", label: "বাংলা" },
  { code: "mr", label: "मराठी" },
  { code: "gu", label: "ગુજરાતી" },
  { code: "en", label: "English" },
];

function savedLanguage() {
  try {
    return localStorage.getItem(STORAGE_KEY) || "en";
  } catch {
    return "en";
  }
}

function TranslateWidget() {
  const [language, setLanguage] = useState(savedLanguage);
  const [open, setOpen] = useState(false);
  const widget = useRef(null);

  useEffect(() => {
    const start = savedLanguage();
    if (start !== "en") translatePage(start);
  }, []);

  // Close the list on a click outside or the Escape key.
  useEffect(() => {
    if (!open) return undefined;

    const onClick = (event) => {
      if (widget.current && !widget.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const chooseLanguage = (code) => {
    setLanguage(code);
    setOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // The choice still applies to this page.
    }
    translatePage(code);
  };

  const current = LANGUAGES.find((item) => item.code === language) || LANGUAGES[8];

  return (
    <div
      ref={widget}
      className="fl-translate notranslate"
      translate="no"
    >
      {open && (
        <div className="fl-translate-menu" role="listbox" aria-label="Select language">
          {LANGUAGES.map((item) => (
            <button
              key={item.code}
              type="button"
              role="option"
              aria-selected={item.code === language}
              className={`fl-translate-option ${item.code === language ? "active" : ""}`}
              onClick={() => chooseLanguage(item.code)}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        className={`fl-translate-button ${open ? "open" : ""}`}
        onClick={() => setOpen(!open)}
        aria-label={`Language: ${current.label}. Change language`}
        aria-expanded={open}
        title="Translate this website"
      >
        <span className="fl-translate-icon" aria-hidden="true">🌐</span>
        <span className="fl-translate-current">{current.label}</span>
        <span className="fl-translate-caret" aria-hidden="true">{open ? "▾" : "▴"}</span>
      </button>
    </div>
  );
}

export default TranslateWidget;
