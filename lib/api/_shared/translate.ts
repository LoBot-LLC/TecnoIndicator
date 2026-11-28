import { kiloRouter } from "./kiloRouter";
import { getCache, setCache } from "./cache";
import { LANGUAGE_NAMES, type ApiLanguage } from "./language";
import { safeParseJson } from "./validation";

export interface TranslateOptions {
  /** Abort the upstream call; defaults to a 30s timeout. */
  signal?: AbortSignal;
  timeoutMs?: number;
}

const TRANSLATE_CACHE_MS = 24 * 60 * 60 * 1000;
const MEMO_LIMIT = 500;
const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_ATTEMPTS = 3;
const memo = new Map<string, string[]>();

const SYSTEM_PROMPT = (lang: ApiLanguage) =>
  `You are a professional translator. Translate each string in the JSON array the user sends into ${LANGUAGE_NAMES[lang]}.\n\n` +
  "Rules:\n" +
  "- Return ONLY a JSON array of strings with exactly the same length and order as the input.\n" +
  "- Keep numbers, units, currency codes (USD, EUR, VND), percentages, dates, tickers, and symbols exactly as written.\n" +
  "- Keep URLs, email addresses, and proper nouns (organization names such as IEA, OPEC, EIA) unchanged.\n" +
  "- Do not add commentary, explanations, or markdown.\n" +
  "- If a string is already in the target language or is not translatable, return it unchanged.";

const RETRY_SYSTEM_PROMPT = (lang: ApiLanguage, count: number) =>
  `You are a professional translator. Translate each string in the JSON array the user sends into ${LANGUAGE_NAMES[lang]}.\n\n` +
  "Rules:\n" +
  "- Respond with ONLY a valid JSON array of strings, no markdown, no commentary, no wrapping object.\n" +
  `- The array must have exactly ${count} entries, in the same order as the input.\n` +
  "- Keep numbers, units, currency codes (USD, EUR, VND), percentages, dates, tickers, and symbols exactly as written.\n" +
  "- Keep URLs, email addresses, and proper nouns (organization names such as IEA, OPEC, EIA) unchanged.\n" +
  "- If a string is already in the target language or is not translatable, return it unchanged.";

/**
 * Third (final) attempt prompt: maximally explicit about returning ONLY a JSON
 * array of strings, with no markdown, no wrapping object, and no commentary.
 */
const FINAL_ATTEMPT_SYSTEM_PROMPT = (lang: ApiLanguage, count: number) =>
  `You are a JSON-only translation API. Your entire response must be a single valid JSON array of strings and nothing else.\n\n` +
  "Strict requirements:\n" +
  `- Output exactly one JSON array containing exactly ${count} string elements, in the same order as the input array.\n` +
  "- The response must start with '[' and end with ']'. No markdown code fences, no triple backticks, no 'json' language tag, no introduction, no conclusion, and no commentary of any kind.\n" +
  `- Each element must be a string. Translate each input string into ${LANGUAGE_NAMES[lang]}.\n` +
  "- Keep numbers, units, currency codes (USD, EUR, VND), percentages, dates, tickers, and symbols exactly as written.\n" +
  "- Keep URLs, email addresses, and proper nouns (e.g. IEA, OPEC, EIA) unchanged.\n" +
  "- If a string is already in the target language or is not translatable, return it unchanged.\n" +
  "- Do not wrap the array in an object, do not add keys, and do not add trailing text.";

function hashStrings(texts: string[]): string {
  const s = JSON.stringify(texts);
  let h1 = 5381;
  let h2 = 52711;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = ((h1 << 5) + h1 + c) >>> 0;
    h2 = (Math.imul(h2, 33) ^ c) >>> 0;
  }
  return `${h1.toString(36)}${h2.toString(36)}${s.length.toString(36)}`;
}

function numericTokens(text: string): string[] {
  return (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((t) => t.replace(/,/g, "."));
}

const SMALL_NUMBERS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
  "seventeen", "eighteen", "nineteen",
];
const TENS_NUMBERS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function intToWords(n: number): string {
  if (n < 0) return `minus ${intToWords(-n)}`;
  if (n < 20) return SMALL_NUMBERS[n];
  if (n < 100) {
    const rest = n % 10;
    return rest === 0
      ? TENS_NUMBERS[Math.floor(n / 10)]
      : `${TENS_NUMBERS[Math.floor(n / 10)]} ${SMALL_NUMBERS[rest]}`;
  }
  if (n < 1000) {
    const rest = n % 100;
    return rest === 0
      ? `${SMALL_NUMBERS[Math.floor(n / 100)]} hundred`
      : `${SMALL_NUMBERS[Math.floor(n / 100)]} hundred ${intToWords(rest)}`;
  }
  if (n < 1_000_000) {
    const rest = n % 1000;
    return rest === 0
      ? `${intToWords(Math.floor(n / 1000))} thousand`
      : `${intToWords(Math.floor(n / 1000))} thousand ${intToWords(rest)}`;
  }
  return String(n);
}

/** Renders a numeric token as words (e.g. "104.86" -> "one hundred four point eight six"). */
function numberToWords(numStr: string): string {
  const [intPart, decPart] = numStr.split(".");
  const words: string[] = [];
  const intNum = parseInt(intPart, 10);
  words.push(Number.isFinite(intNum) ? intToWords(intNum) : intPart);
  if (decPart !== undefined) {
    words.push("point");
    for (const digit of decPart) {
      const d = parseInt(digit, 10);
      words.push(Number.isFinite(d) ? SMALL_NUMBERS[d] : digit);
    }
  }
  return words.join(" ");
}

/** Rejects translations that dropped or altered any number from the source.
 *  If source has no numeric tokens, the check passes (tolerant to missing numbers).
 *  Tolerates decimal-separator differences ("," vs ".") and numbers spelled out as words. */
function preservesNumbers(source: string, translated: string): boolean {
  const sourceTokens = numericTokens(source);
  if (sourceTokens.length === 0) return true;
  const outTokens = numericTokens(translated);
  const normalizedTranslated = translated.toLowerCase().replace(/[.,;:!?()"\'`\[\]{}]/g, " ");
  return sourceTokens.every((t) => {
    if (outTokens.includes(t)) return true;
    const num = Number(t);
    if (!Number.isFinite(num)) return false;
    // Translator may have spelled the number out as words instead of digits.
    const words = numberToWords(t);
    const wordPattern = words.split(/\s+/).join("\\s+");
    return new RegExp(`\\b${wordPattern}\\b`, "i").test(normalizedTranslated);
  });
}

function needsTranslation(text: string): boolean {
  return /\p{L}/u.test(text);
}

/** Extracts the first JSON array of strings from raw model output.
 *  Handles raw arrays, markdown fenced blocks, and wrapping objects. */
function extractJsonArray(content: string): string[] | null {
  // 1. Try direct parse
  const direct = safeParseJson<unknown>(content);
  if (Array.isArray(direct) && direct.every((v) => typeof v === "string")) {
    return direct as string[];
  }

  // 2. Try to extract from markdown fenced code block (```json ... ``` or ``` ... ```)
  const fenceMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch) {
    const fenced = safeParseJson<unknown>(fenceMatch[1]);
    if (Array.isArray(fenced) && fenced.every((v) => typeof v === "string")) {
      return fenced as string[];
    }
  }

  // 3. Try to unwrap common object keys that contain the array
  if (direct && typeof direct === "object" && direct !== null) {
    const obj = direct as Record<string, unknown>;
    for (const key of ["translations", "result", "data", "items", "output"]) {
      const val = obj[key];
      if (Array.isArray(val) && val.every((v) => typeof v === "string")) {
        return val as string[];
      }
    }
  }

  // 4. Fallback: scan for the first [...] that looks like a string array
  //    (best-effort; safeParseJson will validate)
  const bracketMatch = content.match(/\[[\s\S]*\]/);
  if (bracketMatch) {
    const scanned = safeParseJson<unknown>(bracketMatch[0]);
    if (Array.isArray(scanned) && scanned.every((v) => typeof v === "string")) {
      return scanned as string[];
    }
  }

  return null;
}

interface AttemptResult {
  translated: string[] | null;
  reason: string | null;
}

async function runAttempt(
  lang: ApiLanguage,
  pending: string[],
  attempt: number,
  signal: AbortSignal,
): Promise<AttemptResult> {
  const systemPrompt =
    attempt === 1
      ? SYSTEM_PROMPT(lang)
      : attempt === 2
        ? RETRY_SYSTEM_PROMPT(lang, pending.length)
        : FINAL_ATTEMPT_SYSTEM_PROMPT(lang, pending.length);

  try {
    const response = await kiloRouter.kiloInfer(
      {
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: JSON.stringify(pending) },
        ],
        max_tokens: Math.min(4096, 512 + pending.join("").length * 2),
        temperature: 0,
      },
      signal,
    );
    const content = response.choices?.[0]?.message?.content ?? "";
    const translated = extractJsonArray(content);
    if (
      !Array.isArray(translated) ||
      translated.length !== pending.length ||
      !translated.every((v) => typeof v === "string")
    ) {
      return {
        translated: null,
        reason: `extracted array had ${translated === null ? "null" : translated.length} entries, expected ${pending.length}`,
      };
    }
    return { translated, reason: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { translated: null, reason: `kiloInfer threw: ${message}` };
  }
}

/**
 * Translates a batch of strings in one Kilo Gateway call (with up to two
 * retries, three attempts total). Returns the input unchanged for `en`, for
 * empty input, or if all attempts fail to produce a valid string array of
 * matching length. Logs a warning with the specific failure reason before
 * falling back. Never throws.
 */
export async function translateTexts(
  texts: string[],
  lang: ApiLanguage,
  opts: TranslateOptions = {},
): Promise<string[]> {
  if (lang === "en" || texts.length === 0) return texts;

  const indexes = texts.flatMap((t, i) => (needsTranslation(t) ? [i] : []));
  if (indexes.length === 0) return texts;
  const pending = indexes.map((i) => texts[i]);

  const key = `translate:${lang}:${hashStrings(pending)}`;
  try {
    const memoized = memo.get(key) ?? (await getCache<string[]>(key, TRANSLATE_CACHE_MS));
    if (Array.isArray(memoized) && memoized.length === pending.length) {
      return applyTranslations(texts, indexes, memoized);
    }
  } catch {
    // Cache is optional.
  }

  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const userSignal = opts.signal;
  const failures: string[] = [];

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // A user-supplied signal is shared across attempts; otherwise each attempt
    // gets its own fresh timeout so one timed-out attempt does not abort the rest.
    const signal = userSignal ?? AbortSignal.timeout(timeoutMs);
    const result = await runAttempt(lang, pending, attempt, signal);
    if (result.translated) {
      const mapped = result.translated.map((out, i) =>
        out.trim() && preservesNumbers(pending[i], out) ? out : pending[i],
      );

      memo.set(key, mapped);
      if (memo.size > MEMO_LIMIT) memo.delete(memo.keys().next().value as string);
      try {
        await setCache(key, mapped, TRANSLATE_CACHE_MS);
      } catch {
        // Cache is optional.
      }
      return applyTranslations(texts, indexes, mapped);
    }
    if (result.reason) {
      failures.push(`attempt ${attempt}: ${result.reason}`);
      console.warn(`translateTexts attempt ${attempt} failed for lang="${lang}": ${result.reason}`);
    }
  }

  console.warn(
    `translateTexts: all ${MAX_ATTEMPTS} attempts failed for lang="${lang}"; returning original text. Reasons: ${failures.join("; ")}`,
  );
  return texts;
}

function applyTranslations(texts: string[], indexes: number[], translated: string[]): string[] {
  const out = [...texts];
  indexes.forEach((idx, j) => {
    out[idx] = translated[j];
  });
  return out;
}

/**
 * Translates the string leaves of a structured payload whose property name is
 * listed in `keys`, in one batched call. Everything else (numbers, ids, keys,
 * URLs, non-listed fields) is returned as-is. Never throws.
 */
export async function translateStructured<T>(
  value: T,
  lang: ApiLanguage,
  keys: readonly string[],
  opts: TranslateOptions = {},
): Promise<T> {
  if (lang === "en" || value === null || value === undefined) return value;
  const keySet = new Set(keys);
  const collected: string[] = [];

  const collect = (node: unknown, key: string | null): void => {
    if (typeof node === "string") {
      if (key !== null && keySet.has(key) && node.length > 0) collected.push(node);
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) collect(item, key);
      return;
    }
    if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) collect(v, k);
    }
  };
  collect(value, null);
  if (collected.length === 0) return value;

  const translated = await translateTexts(collected, lang, opts);
  let cursor = 0;
  const rebuild = (node: unknown, key: string | null): unknown => {
    if (typeof node === "string") {
      if (key !== null && keySet.has(key) && node.length > 0) return translated[cursor++];
      return node;
    }
    if (Array.isArray(node)) return node.map((item) => rebuild(item, key));
    if (node && typeof node === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node)) out[k] = rebuild(v, k);
      return out;
    }
    return node;
  };
  return rebuild(value, null) as T;
}
