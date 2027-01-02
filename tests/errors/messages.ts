import { cookies } from "next/headers";

type Catalog = Record<string, Record<string, string>>;
type MessageLoader = () => Promise<[{ default: Catalog }, { default: Catalog }]>;

// Only the disposable error build installs these loaders. Never edit cached JSON modules.
export function injectFailures(loaders: Record<string, MessageLoader>): void {
  for (const [locale, load] of Object.entries(loaders)) {
    loaders[locale] = async () => {
      const failure = (await cookies()).get("failure")?.value;
      if (failure === "layout") throw new Error("Synthetic failure");
      const [shared, pages] = await load();
      if (failure === "fallback" && locale === "he") {
        const labels = structuredClone(pages.default);
        delete labels.Language;
        delete labels.Accessibility?.skip;
        return [shared, { default: labels }];
      }
      if (failure !== "translation") return [shared, pages];

      const recovery = structuredClone(shared.default);
      const labels = structuredClone(pages.default);
      if (locale === "he") delete recovery.Errors?.failed;
      // Remove both translations so English cannot fill the missing UI labels.
      delete labels.Accessibility?.skip;
      delete labels.Accessibility?.textSize;

      return [{ default: recovery }, { default: labels }];
    };
  }
}
