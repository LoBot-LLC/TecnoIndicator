import { getCache, setCache } from "./cache";
import { SEARCH_CACHE_MS } from "./http";

export interface KeylessSearchResult {
  position: number;
  site_name: string;
  title: string;
  snippet: string;
  url: string;
  publishedAt?: string;
}

export interface GdeltSearchOptions {
  region?: string;
  limit?: number;
  recencyMinutes?: number;
}

export interface GoogleNewsRssSearchOptions {
  region?: string;
  limit?: number;
}

interface KeylessSearchResponse {
  results: KeylessSearchResult[];
  total: number;
  keyIndex: number;
}

const GDELT_BASE_URL = "https://api.gdeltproject.org/api/v2/doc/doc";
const GOOGLE_NEWS_BASE_URL = "https://news.google.com/rss/search";

/** GDELT allows at most 1 request per 5 seconds per IP; this is enforced here. */
const GDELT_MIN_INTERVAL_MS = 5_000;

const DEFAULT_LIMIT = 10;
const GDELT_MAX_RECORDS = 250;
const FETCH_TIMEOUT_MS = 15_000;
const CACHE_TTL_MS = SEARCH_CACHE_MS;
const KEY_INDEX_NONE = -1;

const GDELT_SOURCE_COUNTRY_BY_REGION: Record<string, string> = {
  asia: "sourcecountry:CN OR sourcecountry:IN OR sourcecountry:JP",
  europe: "sourcecountry:GB OR sourcecountry:DE OR sourcecountry:FR",
  africa: "sourcecountry:NG OR sourcecountry:EG OR sourcecountry:ZA",
  americas: "sourcecountry:US OR sourcecountry:BR OR sourcecountry:MX",
  oceania: "sourcecountry:AU OR sourcecountry:NZ",
};

const GOOGLE_NEWS_PARAMS_BY_REGION: Record<string, { hl: string; gl: string; ceid: string }> = {
  asia: { hl: "en-SG", gl: "SG", ceid: "SG:en" },
  europe: { hl: "en-GB", gl: "GB", ceid: "GB:en" },
  africa: { hl: "en-NG", gl: "NG", ceid: "NG:en" },
  americas: { hl: "en-US", gl: "US", ceid: "US:en" },
  oceania: { hl: "en-AU", gl: "AU", ceid: "AU:en" },
};

const DEFAULT_GOOGLE_NEWS_PARAMS = { hl: "en-US", gl: "US", ceid: "US:en" };

function normalizeRegion(region?: string): string {
  return (region ?? "global").toLowerCase();
}

function gdeltTimespan(recencyMinutes?: number): string {
  const minutes = recencyMinutes ?? 7 * 24 * 60; // Default: last 7 days
  if (minutes < 60) return "1h";
  if (minutes < 24 * 60) return `${Math.max(1, Math.round(minutes / 60))}h`;
  return `${Math.max(1, Math.round(minutes / (24 * 60)))}d`;
}

function gdeltCountryClause(region: string): string {
  const clause = GDELT_SOURCE_COUNTRY_BY_REGION[region];
  return clause ? ` AND (${clause})` : "";
}

function parseGdeltSeendate(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const match = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(value.trim());
  if (!match) return undefined;
  const iso = `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}Z`;
  return Number.isNaN(Date.parse(iso)) ? undefined : iso;
}

function parseRssDate(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const timestamp = Date.parse(value.trim());
  return Number.isNaN(timestamp) ? undefined : new Date(timestamp).toISOString();
}

const XML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function unescapeXml(text: string): string {
  let result = text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  return result.replace(/&(#\d+|#x[0-9a-fA-F]+|[a-zA-Z]+);/g, (_match, token) => {
    if (token.startsWith("#x")) return String.fromCodePoint(Number.parseInt(token.slice(2), 16));
    if (token.startsWith("#")) return String.fromCodePoint(Number.parseInt(token.slice(1), 10));
    return XML_ENTITIES[token] ?? `&${token};`;
  });
}

function stripHtmlTags(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function domainFromUrl(value?: string): string {
  if (!value) return "";
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

interface RssItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
  description: string;
}

function parseRssItems(xml: string): RssItem[] {
  const items: RssItem[] = [];
  const blocks = xml.split(/<item\b[^>]*>/i);
  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i];
    const endIndex = block.indexOf("</item>");
    const content = endIndex >= 0 ? block.slice(0, endIndex) : block;
    items.push({
      title: extractXmlElement(content, "title") ?? "",
      link: extractXmlElement(content, "link") ?? "",
      pubDate: extractXmlElement(content, "pubDate") ?? "",
      source: extractXmlElement(content, "source") ?? "",
      description: extractXmlElement(content, "description") ?? "",
    });
  }
  return items;
}

function extractXmlElement(xml: string, tag: string): string | null {
  const safeTag = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = xml.match(new RegExp(`<${safeTag}\\b[^>]*>([\\s\\S]*?)</${safeTag}>`, "i"));
  if (!match) return null;
  const text = unescapeXml(match[1]).trim();
  return text.length > 0 ? text : null;
}

export class KeylessRouter {
  private lastGdeltRequestAt = 0;

  private async waitForGdeltRateLimit(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastGdeltRequestAt;
    if (elapsed < GDELT_MIN_INTERVAL_MS) {
      await new Promise((resolve) => setTimeout(resolve, GDELT_MIN_INTERVAL_MS - elapsed));
    }
    this.lastGdeltRequestAt = Date.now();
  }

  private async fetchGdeltJson(url: string): Promise<any> {
    await this.waitForGdeltRateLimit();
    const response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; KeylessRouter/1.0)" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`GDELT request failed with status ${response.status}`);
    }
    return response.json();
  }

  private async fetchRssText(url: string): Promise<string> {
    const response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; KeylessRouter/1.0)" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`Google News RSS request failed with status ${response.status}`);
    }
    return response.text();
  }

  async gdeltSearch(
    query: string,
    options: GdeltSearchOptions = {}
  ): Promise<KeylessSearchResponse> {
    const region = normalizeRegion(options.region);
    const limit = Math.max(1, Math.min(options.limit ?? DEFAULT_LIMIT, GDELT_MAX_RECORDS));
    const timespan = gdeltTimespan(options.recencyMinutes);
    const countryClause = gdeltCountryClause(region);
    const fullQuery = countryClause ? `${query} ${countryClause}` : query;

    const cacheKey = `keyless:gdelt:${encodeURIComponent(fullQuery)}:${region}:${limit}:${timespan}`;
    const cached = await getCache<KeylessSearchResponse>(cacheKey, CACHE_TTL_MS);
    if (cached) return cached;

    const params = new URLSearchParams();
    params.set("query", fullQuery);
    params.set("mode", "artlist");
    params.set("format", "json");
    params.set("maxrecords", String(limit));
    params.set("timespan", timespan);
    params.set("sort", "datedesc");
    const url = `${GDELT_BASE_URL}?${params.toString()}`;

    let data: any;
    try {
      data = await this.fetchGdeltJson(url);
    } catch (error) {
      console.error("GDELT search failed:", error instanceof Error ? error.message : String(error));
      return { results: [], total: 0, keyIndex: KEY_INDEX_NONE };
    }

    const articles = Array.isArray(data?.articles) ? data.articles : [];
    const results: KeylessSearchResult[] = articles.slice(0, limit).map(
      (article: any, index: number) => ({
        position: index + 1,
        site_name: typeof article.domain === "string" ? article.domain : "",
        title: typeof article.title === "string" ? article.title : "",
        snippet: typeof article.title === "string" ? article.title : "",
        url: typeof article.url === "string" ? article.url : "",
        publishedAt: parseGdeltSeendate(article.seendate),
      })
    );

    const response: KeylessSearchResponse = {
      results,
      total: articles.length,
      keyIndex: KEY_INDEX_NONE,
    };
    await setCache(cacheKey, response, CACHE_TTL_MS);
    return response;
  }

  async googleNewsRssSearch(
    query: string,
    options: GoogleNewsRssSearchOptions = {}
  ): Promise<KeylessSearchResponse> {
    const region = normalizeRegion(options.region);
    const limit = Math.max(1, Math.min(options.limit ?? DEFAULT_LIMIT, 100));
    const paramsMap = GOOGLE_NEWS_PARAMS_BY_REGION[region] ?? DEFAULT_GOOGLE_NEWS_PARAMS;

    const params = new URLSearchParams({
      q: query,
      hl: paramsMap.hl,
      gl: paramsMap.gl,
      ceid: paramsMap.ceid,
    });
    const url = `${GOOGLE_NEWS_BASE_URL}?${params.toString()}`;

    const cacheKey = `keyless:google-news:${encodeURIComponent(query)}:${region}:${limit}`;
    const cached = await getCache<KeylessSearchResponse>(cacheKey, CACHE_TTL_MS);
    if (cached) return cached;

    let xml: string;
    try {
      xml = await this.fetchRssText(url);
    } catch (error) {
      console.error(
        "Google News RSS search failed:",
        error instanceof Error ? error.message : String(error)
      );
      return { results: [], total: 0, keyIndex: KEY_INDEX_NONE };
    }

    const items = parseRssItems(xml);
    const results: KeylessSearchResult[] = items.slice(0, limit).map(
      (item: RssItem, index: number) => ({
        position: index + 1,
        site_name: item.source || domainFromUrl(item.link) || "",
        title: item.title,
        snippet: stripHtmlTags(item.description),
        url: item.link,
        publishedAt: parseRssDate(item.pubDate),
      })
    );

    const response: KeylessSearchResponse = {
      results,
      total: items.length,
      keyIndex: KEY_INDEX_NONE,
    };
    await setCache(cacheKey, response, CACHE_TTL_MS);
    return response;
  }

  async getKeylessStatus(): Promise<{
    available: boolean;
    configuredKeys: number;
    usableKeys: number;
  }> {
    return { available: true, configuredKeys: 0, usableKeys: 0 };
  }
}

export const keylessRouter = new KeylessRouter();

export async function gdeltSearch(
  query: string,
  options?: GdeltSearchOptions
): Promise<KeylessSearchResponse> {
  return keylessRouter.gdeltSearch(query, options);
}

export async function googleNewsRssSearch(
  query: string,
  options?: GoogleNewsRssSearchOptions
): Promise<KeylessSearchResponse> {
  return keylessRouter.googleNewsRssSearch(query, options);
}

export async function getKeylessStatus(): Promise<{
  available: boolean;
  configuredKeys: number;
  usableKeys: number;
}> {
  return keylessRouter.getKeylessStatus();
}
