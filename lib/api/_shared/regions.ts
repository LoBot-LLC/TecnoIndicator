export const REGIONS = ["asia", "europe", "africa", "americas", "oceania"] as const;
export type Region = typeof REGIONS[number];

export const REGION_LABELS: Record<Region, string> = {
  asia: "Asia",
  europe: "Europe",
  africa: "Africa",
  americas: "the Americas",
  oceania: "Oceania",
};

export const REGION_NAMES: Record<Region, string> = {
  asia: "Asia",
  europe: "Europe",
  africa: "Africa",
  americas: "Americas",
  oceania: "Oceania",
};

export interface RegionSearchMeta {
  /** ISO 3166-1 alpha-2 country code used as the TinyFish search `location` geo-bias. */
  location: string;
  /** Case-insensitive, non-alphanumeric-bounded phrases marking content relevance. */
  relevanceKeywords: string[];
  /** Reputable region-relevant hostnames merged into TinyFish `include_domains`. */
  domains: string[];
}

export const REGION_SEARCH_META: Record<Region, RegionSearchMeta> = {
  asia: {
    location: "SG",
    relevanceKeywords: [
      "asia", "asian", "china", "chinese", "india", "indian", "japan",
      "japanese", "korea", "south korea", "asean", "indonesia", "vietnam",
      "thailand", "malaysia", "singapore", "pakistan", "bangladesh",
      "saudi arabia", "saudi", "uae", "emirates", "gulf", "middle east",
      "opec", "iran", "iraq", "qatar", "kuwait", "oman",
    ],
    domains: [
      "scmp.com", "channelnewsasia.com", "straitstimes.com", "nikkei.com",
      "thehindu.com", "business-standard.com",
    ],
  },
  europe: {
    location: "GB",
    relevanceKeywords: [
      "europe", "european", "eu", "united kingdom", "britain", "british",
      "uk", "germany", "german", "france", "french", "russia", "russian",
      "norway", "netherlands", "dutch", "italy", "spain", "poland", "nordic",
      "baltic", "benelux", "brussels",
    ],
    domains: ["ft.com", "theguardian.com", "dw.com", "euractiv.com", "politico.eu"],
  },
  africa: {
    location: "NG",
    relevanceKeywords: [
      "africa", "african", "nigeria", "nigerian", "angola", "angolan",
      "egypt", "egyptian", "kenya", "south africa", "ghana", "sahel",
      "ethiopia", "morocco", "algeria", "tanzania", "sub-saharan", "libya",
      "gabon", "congo", "ivory coast", "zambia", "zimbabwe",
    ],
    domains: [
      "allafrica.com", "premiumtimesng.com", "businessday.ng",
      "african.business", "engineeringnews.co.za",
    ],
  },
  americas: {
    location: "US",
    relevanceKeywords: [
      "america", "american", "united states", "u.s.", "usa", "canada",
      "canadian", "mexico", "mexican", "brazil", "brazilian", "latin america",
      "latino", "colombia", "chile", "peru", "argentina", "venezuela",
      "ecuador", "wti", "permian", "henry hub", "texas", "california",
    ],
    domains: ["wsj.com", "mercopress.com", "bnamericas.com"],
  },
  oceania: {
    location: "AU",
    relevanceKeywords: [
      "oceania", "australia", "australian", "new zealand", "queensland",
      "nsw", "victoria", "sydney", "melbourne", "brisbane", "perth", "aemo",
      "tasmania", "new south wales", "pacific", "fiji", "papua new guinea",
    ],
    domains: [
      "abc.net.au", "afr.com", "nzherald.co.nz", "reneweconomy.com.au",
      "interest.co.nz",
    ],
  },
};

/**
 * Whether `text` contains content relevant to `region`.
 *
 * A keyword matches when it appears in the lowercased haystack with
 * non-alphanumeric boundaries on both sides (the character immediately before
 * and after the occurrence, if any, must not be `[a-z0-9]`). This is what
 * makes "eu" match "EU ETS" but not "eucalyptus". Returns true on the first
 * matching keyword.
 */
export function isContinentRelevant(text: string, region: Region): boolean {
  if (text.trim().length === 0) return false;
  const haystack = text.toLowerCase();
  const meta = REGION_SEARCH_META[region];
  if (!meta) return false;

  for (const keyword of meta.relevanceKeywords) {
    const needle = keyword.toLowerCase();
    const index = haystack.indexOf(needle);
    if (index < 0) continue;
    const before = index > 0 ? haystack[index - 1] : "";
    const after = index + needle.length < haystack.length
      ? haystack[index + needle.length]
      : "";
    const beforeOk = before === "" || !/[a-z0-9]/.test(before);
    const afterOk = after === "" || !/[a-z0-9]/.test(after);
    if (beforeOk && afterOk) return true;
  }
  return false;
}

export function isRegion(value: string | null | undefined): value is Region {
  return (REGIONS as readonly string[]).includes(value ?? "");
}

export function isCommodity(value: unknown): value is "oil" | "electricity" | "water" {
  return value === "oil" || value === "electricity" || value === "water";
}