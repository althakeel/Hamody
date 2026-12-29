"use client";

import { Camera, Search } from "lucide-react";
import { useId, useMemo } from "react";

const TICKER_ITEM_HEIGHT = 22;
const TICKER_STEP_MS = 2500;

const quoteTerm = (term, language) => {
  const value = String(term || "").trim();
  if (!value) return "";
  return language === "ar" ? `«${value}»` : `“${value}”`;
};

const buildTickerKeyframes = (count, height) => {
  if (count < 1) return "";
  const rules = [];
  for (let index = 0; index < count; index += 1) {
    const start = ((index / count) * 100).toFixed(4);
    const hold = (((index + 0.5) / count) * 100).toFixed(4);
    const offset = index * height;
    rules.push(`${start}%{transform:translateY(-${offset}px);}`);
    rules.push(`${hold}%{transform:translateY(-${offset}px);}`);
  }
  rules.push(`100%{transform:translateY(-${count * height}px);}`);
  return rules.join("");
};

export default function NavbarSearchField({
  inputRef,
  value,
  onChange,
  onPaste,
  onFocus,
  onBlur,
  onClear,
  onSubmit,
  onImageSearch,
  placeholderTerms = [],
  staticPlaceholder = "",
  searchForLabel = "Search for",
  lookingForLabel = "What are you looking for?",
  clearLabel = "Clear search",
  imageSearchLabel = "Search by image",
  language = "en",
  compact = false,
  showCamera = false,
  dropdownOpen = false,
  children,
}) {
  const reactId = useId().replace(/:/g, "");
  const animationName = `hmSearchPlaceholder-${reactId}`;
  const terms = useMemo(
    () => placeholderTerms.map((term) => String(term || "").trim()).filter(Boolean),
    [placeholderTerms],
  );
  const loopedTerms = terms.length ? [...terms, terms[0]] : [];
  const showTicker = !String(value || "").trim();
  const durationMs = Math.max(terms.length, 1) * TICKER_STEP_MS;

  return (
    <form onSubmit={onSubmit} className="relative w-full">
      {terms.length > 1 ? (
        <style>{`@keyframes ${animationName}{${buildTickerKeyframes(terms.length, TICKER_ITEM_HEIGHT)}}`}</style>
      ) : null}
      <div className={`hm-navbar-search${dropdownOpen ? " hm-navbar-search--open" : ""}${compact ? " hm-navbar-search--compact" : ""}`}>
        <Search size={compact ? 18 : 20} strokeWidth={1.8} className="hm-navbar-search__icon" aria-hidden="true" />
        <div className="hm-navbar-search__field">
          {showTicker ? (
            <div className="hm-navbar-search__placeholder" aria-hidden="true">
              {staticPlaceholder ? (
                <span className="hm-navbar-search__static">{staticPlaceholder}</span>
              ) : (
                <>
                  <span className="hm-navbar-search__label">{searchForLabel}</span>
                  <span className="hm-navbar-search__scroller">
                    <span
                      className="hm-navbar-search__scroller-inner"
                      style={
                        terms.length > 1
                          ? {
                              animationName,
                              animationDuration: `${durationMs}ms`,
                            }
                          : undefined
                      }
                    >
                      {(loopedTerms.length ? loopedTerms : [""]).map((term, index) => (
                        <span key={`${term}-${index}`} className="hm-navbar-search__option">
                          {term ? quoteTerm(term, language) : ""}
                        </span>
                      ))}
                    </span>
                  </span>
                </>
              )}
            </div>
          ) : null}
          <input
            ref={inputRef}
            type="text"
            enterKeyHint="search"
            autoComplete="off"
            aria-label={lookingForLabel}
            placeholder={showTicker ? "" : lookingForLabel}
            value={value}
            onChange={onChange}
            onPaste={onPaste}
            onFocus={onFocus}
            onBlur={onBlur}
            className="hm-navbar-search__input"
            style={{ colorScheme: "light", WebkitAppearance: "none" }}
          />
        </div>
        {String(value || "").trim() ? (
          <button
            type="button"
            className="hm-navbar-search__clear"
            aria-label={clearLabel}
            onMouseDown={(event) => event.preventDefault()}
            onClick={onClear}
          >
            <span aria-hidden="true">×</span>
          </button>
        ) : null}
        {showCamera && !String(value || "").trim() ? (
          <button
            type="button"
            onClick={onImageSearch}
            className="hm-navbar-search__camera"
            aria-label={imageSearchLabel}
          >
            <Camera size={16} />
          </button>
        ) : null}
      </div>
      {children}
    </form>
  );
}
