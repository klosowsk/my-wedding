import Anthropic from "@anthropic-ai/sdk";

/**
 * Auto-translation of admin-authored page content (Markdown) from the
 * Portuguese source into English / Spanish, via the Claude API.
 *
 * Source of truth is always the PT field; EN/ES are generated from it unless a
 * human has edited them (tracked by the *_manual flags on the pages table).
 */

export type TargetLocale = "en" | "es";

const LOCALE_NAMES: Record<TargetLocale, string> = {
  en: "English",
  es: "Spanish (Latin American)",
};

// Default to the most capable model; override with TRANSLATION_MODEL
// (e.g. "claude-sonnet-5" to cut cost) without touching code.
const MODEL = process.env.TRANSLATION_MODEL || "claude-opus-4-8";

let client: Anthropic | null = null;

function getClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  if (!client) {
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return client;
}

function systemPrompt(target: TargetLocale, isTitle: boolean): string {
  return [
    `You are a professional translator for a wedding website.`,
    `Translate the given Portuguese text into ${LOCALE_NAMES[target]}.`,
    isTitle
      ? `The text is a short page title.`
      : `The text is Markdown content. Preserve ALL Markdown formatting exactly: headings (#), lists, links, bold/italic, tables, line breaks, and emojis.`,
    `Do not translate URLs, email addresses, code, or placeholder tokens.`,
    `Keep a warm, elegant tone appropriate for a wedding.`,
    `Output ONLY the translated text — no preamble, no explanations, no code fences, no quotes around the result.`,
  ].join(" ");
}

/**
 * Translate a single Portuguese string into the target locale.
 * Returns null (never throws) if translation is unavailable or fails, so callers
 * can fall back to the PT source at render time.
 */
export async function translateText(
  source: string,
  target: TargetLocale,
  opts: { isTitle?: boolean } = {}
): Promise<string | null> {
  const text = source?.trim();
  if (!text) return null;

  const anthropic = getClient();
  if (!anthropic) {
    console.warn(
      "[translation] ANTHROPIC_API_KEY not set — skipping auto-translation"
    );
    return null;
  }

  try {
    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: opts.isTitle ? 1024 : 16000,
      system: systemPrompt(target, !!opts.isTitle),
      messages: [{ role: "user", content: text }],
    });

    const out = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("")
      .trim();

    return out || null;
  } catch (error) {
    console.error(
      `[translation] failed to translate to ${target}:`,
      error instanceof Error ? error.message : error
    );
    return null;
  }
}
