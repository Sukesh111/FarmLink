import React, { useEffect, useRef, useState } from "react";
import "./ChatWidget.css";
import { api } from "../api/client";

const SESSION_KEY = "farmlink_chat_session";
const LANG_KEY = "farmlink_chat_language";

const GREETINGS = {
  kn: "ನಮಸ್ಕಾರ! 🙏 ನಾನು FarmLink ಬೆಲೆ ಸಹಾಯಕ. ಈರುಳ್ಳಿ, ಟೊಮೇಟೊ, ಅಕ್ಕಿ ಮುಂತಾದ 19 ಸರಕುಗಳ ಬೆಲೆ ಬಗ್ಗೆ ಕೇಳಿ.",
  en: "Hello! 🙏 I am the FarmLink price assistant. Ask me about prices for onion, tomato, rice and the other 17 items.",
};

const SUGGESTIONS = {
  kn: [
    "ಈಗ ಈರುಳ್ಳಿ ಬೆಲೆ ಎಷ್ಟು?",
    "ಅಗ್ಗದ ಅಂಗಡಿ ಯಾವುದು?",
    "ಟೊಮೇಟೊ 25 ದಿನಗಳ ಬೆಲೆ ಹೇಳಿ",
  ],
  en: [
    "What is the onion price now?",
    "Which source is cheapest?",
    "Show the 25-day tomato trend",
  ],
};

function readSession() {
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id =
      (window.crypto && window.crypto.randomUUID && window.crypto.randomUUID()) ||
      `s-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState(
    () => localStorage.getItem(LANG_KEY) || "kn"
  );
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bodyRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [open]);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const changeLanguage = (next) => {
    setLanguage(next);
    localStorage.setItem(LANG_KEY, next);
  };

  const send = async (text) => {
    const message = (text ?? input).trim();
    if (!message || sending) return;

    setError("");
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: message }]);
    setSending(true);

    try {
      const data = await api.chat({
        message,
        sessionId: readSession(),
        language,
      });
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.reply },
      ]);
    } catch (err) {
      setError(
        err.message ||
          (language === "kn"
            ? "ಸಂಪರ್ಕ ದೋಷ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."
            : "Connection problem. Please try again.")
      );
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    send();
  };

  return (
    // notranslate: the chat already speaks Kannada, so Google Translate must
    // not rewrite its labels and messages into another language.
    <div
      className={`fl-chat notranslate ${open ? "is-open" : ""}`}
      translate="no"
    >
      {open && (
        <section className="fl-chat-panel" aria-label="FarmLink price assistant">
          <header className="fl-chat-header">
            <div className="fl-chat-identity">
              <span className="fl-chat-avatar">🌾</span>
              <div>
                <strong>FarmLink Price Assistant</strong>
                <small>
                  {language === "kn"
                    ? "ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿ • ಕೃಷಿ ಬೆಲೆ ಸಹಾಯ"
                    : "Ask in English • grocery price help"}
                </small>
              </div>
            </div>

            <div className="fl-chat-header-actions">
              <div className="fl-chat-lang">
                <button
                  type="button"
                  className={language === "kn" ? "active" : ""}
                  onClick={() => changeLanguage("kn")}
                >
                  ಕನ್ನಡ
                </button>
                <button
                  type="button"
                  className={language === "en" ? "active" : ""}
                  onClick={() => changeLanguage("en")}
                >
                  EN
                </button>
              </div>
              <button
                type="button"
                className="fl-chat-close"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
              >
                ×
              </button>
            </div>
          </header>

          <div className="fl-chat-body" ref={bodyRef}>
            <div className="fl-chat-bubble assistant">
              {GREETINGS[language]}
            </div>

            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`fl-chat-bubble ${message.role}`}
              >
                {message.content}
              </div>
            ))}

            {sending && (
              <div className="fl-chat-bubble assistant fl-chat-typing">
                <span />
                <span />
                <span />
              </div>
            )}

            {error && <div className="fl-chat-error">{error}</div>}

            {messages.length === 0 && !sending && (
              <div className="fl-chat-suggestions">
                {SUGGESTIONS[language].map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => send(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form className="fl-chat-input" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={
                language === "kn" ? "ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಬರೆಯಿರಿ..." : "Type your question..."
              }
              maxLength={1000}
            />
            <button type="submit" disabled={sending || !input.trim()}>
              ➤
            </button>
          </form>

          <p className="fl-chat-note">
            {language === "kn"
              ? "ಮಾಹಿತಿ: ಆ್ಯಪ್ ಮತ್ತು ಸ್ಥಳೀಯ ಅಂಗಡಿ ಬೆಲೆಗಳು ಅಂದಾಜು ಮಾತ್ರ."
              : "Note: app and local-store prices are modelled estimates."}
          </p>
        </section>
      )}

      <button
        type="button"
        className="fl-chat-toggle"
        onClick={() => setOpen((value) => !value)}
        aria-label="Open price assistant"
      >
        {open ? "×" : "💬"}
        {!open && <span>ಬೆಲೆ ಸಹಾಯ</span>}
      </button>
    </div>
  );
}

export default ChatWidget;
