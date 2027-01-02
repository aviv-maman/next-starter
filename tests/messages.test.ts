import { deepStrictEqual, equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { createTranslator } from "next-intl";
import en from "../messages/en.json" with { type: "json" };
import enShared from "../messages/en-shared.json" with { type: "json" };
import he from "../messages/he.json" with { type: "json" };
import heShared from "../messages/he-shared.json" with { type: "json" };
import { getIntlErrorHandlers } from "../src/i18n/error-handling.ts";
import { getErrorMessages } from "../src/i18n/error-messages.ts";
import type { Locale } from "../src/i18n/locales.ts";

function validateMessage(locale: Locale, key: string, message: string): void {
  const t = createTranslator({
    locale,
    messages: { message },
    onError(error) {
      throw error;
    },
  });
  const tags: string[] = [];
  const rendered = t.markup("message", {
    code: (text) => {
      tags.push("code");
      return text;
    },
  });
  ok(rendered.trim(), key);
  deepStrictEqual(tags, key === "Home.description" ? ["code", "code"] : [], key);
}

type Catalog = Record<string, Record<string, string>>;

function validateCatalog(english: Catalog, hebrew: Catalog): void {
  deepStrictEqual(Object.keys(hebrew).sort(), Object.keys(english).sort());
  for (const [namespace, original] of Object.entries(english)) {
    const translated = hebrew[namespace];
    ok(translated);
    deepStrictEqual(Object.keys(translated).sort(), Object.keys(original).sort(), namespace);
    for (const [key, message] of Object.entries(original)) {
      validateMessage("en", `${namespace}.${key}`, message);
      validateMessage("he", `${namespace}.${key}`, translated[key] ?? "");
    }
  }
}

test("raw catalogs have matching keys and format all required values and tags", () => {
  validateCatalog(en, he);
  validateCatalog(enShared, heShared);
  for (const [pages, shared] of [
    [en, enShared],
    [he, heShared],
  ] as const) {
    for (const namespace of Object.keys(shared)) ok(!Object.hasOwn(pages, namespace), namespace);
    for (const label of Object.values(shared.Errors)) {
      ok(label.trim() && !/[{}<>]/u.test(label), "Recovery labels must be nonblank plain text");
    }
  }
});

test("recovery labels fall back independently when the shared catalog is damaged", () => {
  deepStrictEqual(getErrorMessages({}), enShared.Errors);
  deepStrictEqual(getErrorMessages({ Errors: { failed: 42, retry: false } }), enShared.Errors);
  deepStrictEqual(
    getErrorMessages({ Errors: { failed: "   ", retry: "{name}" } }),
    enShared.Errors,
  );
  deepStrictEqual(getErrorMessages({ Errors: { retry: heShared.Errors.retry } }), {
    failed: enShared.Errors.failed,
    retry: heShared.Errors.retry,
  });
});

test("translation failures show localized feedback and log only the locale and code", (t) => {
  const warnings = t.mock.method(console, "warn", () => {});
  const errors = t.mock.method(console, "error", () => {});
  const messages: Record<string, string> = { broken: "Private text {name} {missing}" };
  const translate = createTranslator({
    locale: "he",
    messages,
    ...getIntlErrorHandlers("he", heShared.Errors.failed),
  });

  equal(translate("unknown"), heShared.Errors.failed);
  equal(translate("broken", { name: "Sensitive value" }), heShared.Errors.failed);
  deepStrictEqual(
    warnings.mock.calls.map((call) => call.arguments),
    [["[next-intl] he MISSING_MESSAGE"]],
  );
  deepStrictEqual(
    errors.mock.calls.map((call) => call.arguments),
    [["[next-intl] he FORMATTING_ERROR"]],
  );
});
