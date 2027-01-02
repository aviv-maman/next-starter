"use client";
import type { FC } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { useAccessibility } from "./accessibility-context";
import { A11Y_OPTIONS, A11Y_TEXT_SIZES } from "./preferences";

export const AccessibilityMenu: FC = () => {
  const t = useTranslations("Accessibility");
  const format = useFormatter();
  const { preferences, setTextSize, setOption, reset, isDefault, isReady } = useAccessibility();

  return (
    <details
      onKeyDown={(event) => {
        const menu = event.currentTarget;
        if (event.key !== "Escape" || event.defaultPrevented || !menu.open) return;
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }}
    >
      <summary>{t("title")}</summary>
      <noscript>{t("javascript")}</noscript>
      <label>
        {t("textSize")}{" "}
        <select
          autoComplete="off"
          disabled={!isReady}
          name="textSize"
          onChange={(event) => {
            const size = A11Y_TEXT_SIZES[event.currentTarget.selectedIndex];
            if (size) setTextSize(size);
          }}
          value={preferences.size}
        >
          {A11Y_TEXT_SIZES.map((size) => (
            <option key={size} value={size}>
              {format.number(Number(size) / 100, "percentage")}
            </option>
          ))}
        </select>
      </label>
      {A11Y_OPTIONS.map((option) => (
        <label key={option}>
          <input
            autoComplete="off"
            checked={preferences.options.includes(option)}
            disabled={!isReady}
            name={option}
            onChange={(event) => setOption(option, event.currentTarget.checked)}
            type="checkbox"
          />{" "}
          {t(option)}
        </label>
      ))}
      <button disabled={!isReady} onClick={reset} type="button">
        {t("reset")}
      </button>
      <p role="status">{isDefault ? t("defaults") : ""}</p>
    </details>
  );
};
