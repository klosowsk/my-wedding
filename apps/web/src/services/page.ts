import { pageRepository } from "../repositories/page";
import { getLocalizedField } from "./gift";
import { translateText, type TargetLocale } from "./translation";
import type { pages } from "@marriage/db";

type PageRow = typeof pages.$inferSelect;
type PageInsert = typeof pages.$inferInsert;

const isEmpty = (v: unknown): boolean => v == null || v === "";

/** ("title" | "content") × ("En" | "Es") → the four localized field pairs. */
const FIELD_SPECS = [
  { field: "title", locale: "en", suffix: "En", isTitle: true },
  { field: "content", locale: "en", suffix: "En", isTitle: false },
  { field: "title", locale: "es", suffix: "Es", isTitle: true },
  { field: "content", locale: "es", suffix: "Es", isTitle: false },
] as const;

/**
 * Given the effective PT source and the incoming/stored state of one localized
 * field, decide its final value and whether it counts as a manual override.
 *
 * Rules:
 *  - Admin typed a non-empty value that differs from what's stored → manual, keep it.
 *  - Admin cleared a previously-filled field → re-auto-translate from PT.
 *  - Field was previously manual and untouched → keep it (never clobber).
 *  - Otherwise (auto or empty) → regenerate from PT when the PT source changed
 *    or the field is still empty; else keep the stored auto value.
 */
async function resolveLocalizedField(args: {
  source: string; // effective PT value (title or content)
  sourceChanged: boolean;
  incoming: string | null | undefined; // value in this request payload
  fieldPresent: boolean; // was the key present in the payload at all
  storedValue: string | null | undefined;
  storedManual: boolean;
  locale: TargetLocale;
  isTitle: boolean;
}): Promise<{ value: string | null; manual: boolean }> {
  const {
    source,
    sourceChanged,
    incoming,
    fieldPresent,
    storedValue,
    storedManual,
    locale,
    isTitle,
  } = args;

  const manuallyEdited =
    fieldPresent && !isEmpty(incoming) && incoming !== storedValue;
  if (manuallyEdited) {
    return { value: incoming as string, manual: true };
  }

  const clearedByAdmin =
    fieldPresent && isEmpty(incoming) && !isEmpty(storedValue);

  // Keep an existing manual translation unless the admin explicitly cleared it.
  if (storedManual && !clearedByAdmin) {
    return { value: (storedValue ?? null) as string | null, manual: true };
  }

  const needsAuto = clearedByAdmin || sourceChanged || isEmpty(storedValue);
  if (!needsAuto) {
    return { value: (storedValue ?? null) as string | null, manual: false };
  }

  if (isEmpty(source)) {
    // Nothing to translate from (e.g. empty PT content).
    return { value: null, manual: false };
  }

  const translated = await translateText(source, locale, { isTitle });
  // No translation (no API key, an error): what was there stays, unless the admin cleared it.
  const kept = clearedByAdmin ? null : storedValue;
  return { value: translated ?? kept ?? null, manual: false };
}

/** Build the auto-translation columns for a create/update given effective PT + prior state. */
async function buildTranslationFields(input: {
  titlePt: string;
  contentPt: string | null;
  data: Record<string, unknown>;
  existing: PageRow | null;
}): Promise<Partial<PageInsert>> {
  const { titlePt, contentPt, data, existing } = input;

  const ptTitleChanged = !existing || titlePt !== existing.titlePt;
  const ptContentChanged =
    !existing || (contentPt ?? "") !== (existing.contentPt ?? "");

  const results = await Promise.all(
    FIELD_SPECS.map(async (spec) => {
      const source = spec.field === "title" ? titlePt : contentPt ?? "";
      const sourceChanged =
        spec.field === "title" ? ptTitleChanged : ptContentChanged;
      const valueKey = `${spec.field}${spec.suffix}`; // e.g. "titleEn"
      const manualKey = `${valueKey}Manual`; // e.g. "titleEnManual"

      const resolved = await resolveLocalizedField({
        source,
        sourceChanged,
        incoming: data[valueKey] as string | null | undefined,
        fieldPresent: valueKey in data,
        storedValue: existing
          ? (existing[valueKey as keyof PageRow] as string | null)
          : null,
        storedManual: existing
          ? (existing[manualKey as keyof PageRow] as boolean)
          : false,
        locale: spec.locale,
        isTitle: spec.isTitle,
      });

      return { valueKey, manualKey, ...resolved };
    })
  );

  const fields: Partial<PageInsert> = {};
  for (const r of results) {
    (fields as Record<string, unknown>)[r.valueKey] = r.value;
    (fields as Record<string, unknown>)[r.manualKey] = r.manual;
  }
  return fields;
}

export const pageService = {
  async getBySlug(slug: string, locale: string) {
    const page = await pageRepository.findBySlug(slug);
    if (!page) return null;

    return {
      id: page.id,
      slug: page.slug,
      title: getLocalizedField(page as unknown as Record<string, unknown>, "title", locale),
      content: getLocalizedField(page as unknown as Record<string, unknown>, "content", locale),
      icon: page.icon,
      published: page.published,
      sortOrder: page.sortOrder,
    };
  },

  async listPublished(locale: string) {
    const pages = await pageRepository.findPublished();

    return pages.map((page) => ({
      id: page.id,
      slug: page.slug,
      title: getLocalizedField(page as unknown as Record<string, unknown>, "title", locale),
      content: getLocalizedField(page as unknown as Record<string, unknown>, "content", locale),
      icon: page.icon,
      published: page.published,
      sortOrder: page.sortOrder,
    }));
  },

  /** Admin create: persist PT as-is and auto-translate missing EN/ES from it. */
  async create(data: PageInsert) {
    const translations = await buildTranslationFields({
      titlePt: data.titlePt,
      contentPt: data.contentPt ?? null,
      data: data as Record<string, unknown>,
      existing: null,
    });

    return pageRepository.create({ ...data, ...translations });
  },

  /** Admin update: re-translate auto EN/ES when the PT source changes; keep manual edits. */
  async update(id: string, data: Partial<PageInsert>, existing: PageRow) {
    const titlePt = data.titlePt ?? existing.titlePt;
    const contentPt =
      "contentPt" in data ? data.contentPt ?? null : existing.contentPt;

    const translations = await buildTranslationFields({
      titlePt,
      contentPt: contentPt ?? null,
      data: data as Record<string, unknown>,
      existing,
    });

    return pageRepository.update(id, { ...data, ...translations });
  },
};
