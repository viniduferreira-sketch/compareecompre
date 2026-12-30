import { publicSearchClient, publicSearchKeys } from './algolia-public';
import { algoliaEnabled } from './search-provider';
import { z } from "zod";
import { HOME_FRESHNESS_DAYS, selectVisibleOffers } from "./offer-freshness";

const HOME_FRESH = { requireVerifiedWithinDays: HOME_FRESHNESS_DAYS };
import { interleaveByStore } from "./storefront-mix";
import { storefrontIdentity, type StorefrontRecord } from "./storefront-record";
import { getPublicStores } from "./partner-stores.functions";
import { validProductImage } from './rail-products';
import type { Offer, OfferFilter, OfferSort, SearchOffersResult, CategoryCover } from "./search-offers.functions";
export type { Offer, OfferFilter, OfferSort } from "./search-offers.functions";

type AlgoliaOffer = StorefrontRecord & {
  objectID: string;
  title: string;
  grouped_title?: string | null;
  imageUrl: string | null;
  store: string;
  price: number;
  originalPrice: number | null;
  discountPercent: number | null;
  freeShipping: boolean;
  affiliateUrl: string;
  category: string | null;
  categoryName: string | null;
  brand: string | null;
  sellerCount: number;
  source?: string;
  status?: string | undefined;
  last_synced_at?: string | undefined;
};

const INDEX_NAME = "produtos_mercado_livre";
const RESULTS_PER_PAGE = 40;
const PUBLIC_OFFER_FILTER = 'price > 0 AND NOT status:"unavailable" AND NOT quality_status:"rejected" AND NOT site_hidden:true AND NOT price_review_status:"pending"';

function getAlgoliaConfig() {
  const { app, key } = publicSearchKeys();
  const client = publicSearchClient(app, key);
  return {
    indexName: INDEX_NAME,
    client: {
      async searchSingleIndex<T>({ indexName, searchParams }: { indexName: string; searchParams: Record<string, unknown> }) {
        let results;
        try {
          ({ results } = await client.searchForHits<T>({ requests: [{ indexName, ...searchParams }] }));
        } catch (error) {
          const e = error as { status?: number; message?: string };
          console.error("[Algolia debug] erro", { indexName, searchParams, status: e.status, message: e.message });
          throw error;
        }
        const response = results[0];
        if (!response) throw new Error("O Algolia não retornou resultados.");
        return response;
      },
      /** Many searches in a few HTTP calls (50 per call) instead of one request per search. */
      async searchMany<T>(requests: Array<{ indexName: string; searchParams: Record<string, unknown> }>) {
        const out: Array<{ hits: T[] }> = [];
        for (let i = 0; i < requests.length; i += 50) {
          const chunk = requests.slice(i, i + 50);
          try {
            const { results } = await client.searchForHits<T>({ requests: chunk.map(r => ({ indexName: r.indexName, ...r.searchParams })) });
            out.push(...chunk.map((_, j) => results[j] ?? { hits: [] as T[] }));
          } catch (error) {
            console.error("Algolia multi-search failed", error);
            out.push(...chunk.map(() => ({ hits: [] as T[] })));
          }
        }
        return out;
      }
    }
  };
}

function emptyResult(offset: number, limit = RESULTS_PER_PAGE): SearchOffersResult {
  return { offers: [], availableFilters: [], paging: { total: 0, offset, limit } };
}

function facetsToFilters(facets?: Record<string, Record<string, number>>): OfferFilter[] {
  const labels: Record<string, string> = {
    store: "Loja",
    categoryName: "Categoria",
    brand: "Marca",
    freeShipping: "Frete grátis",
  };
  return Object.entries(facets ?? {}).flatMap(([id, values]) => {
    const mappedValues = Object.entries(values)
      .filter(([name]) => name && name !== "null")
      .sort(([, left], [, right]) => right - left)
      .map(([name, results]) => ({ id: name, name: name === "true" ? "Sim" : name === "false" ? "Não" : name, results }));
    return mappedValues.length > 0
      ? [{ id, name: labels[id] ?? id, values: mappedValues }]
      : [];
  });
}

export async function searchOffers({ data: input }: { data: { query: string; limit?: number; offset?: number; sort?: OfferSort; filters?: Array<{ id: string; value: string }> } }): Promise<SearchOffersResult> {
    const data = z.object({ query: z.string().max(120), offset: z.number().int().min(0).max(10000).optional(), sort: z.enum(["relevance", "price_asc", "price_desc"]).optional(), filters: z.array(z.object({ id: z.enum(["store", "categoryName", "brand", "freeShipping"]), value: z.string().min(1).max(200) })).max(20).optional() }).parse(input);
    const byFacet = new Map<string, string[]>();
    for (const filter of data.filters ?? []) byFacet.set(filter.id, [...(byFacet.get(filter.id) ?? []), `${filter.id}:${filter.value}`]);
    const facetFilters = [...byFacet.values()];
    const limit = RESULTS_PER_PAGE;
    const offset = data.offset ?? 0;
    const page = Math.floor(offset / limit);
    try {
      const { client, indexName } = getAlgoliaConfig();
      const searchIndex = data.sort === "price_asc"
        ? `${indexName}_price_asc`
        : data.sort === "price_desc"
          ? `${indexName}_price_desc`
          : indexName;
      const response = await client.searchSingleIndex<AlgoliaOffer>({
        indexName: searchIndex,
        searchParams: {
          query: data.query,
          page,
          hitsPerPage: limit,
          distinct: 1,
          facets: ["store", "categoryName", "brand", "freeShipping"],
          maxValuesPerFacet: 1000,
          filters: PUBLIC_OFFER_FILTER,
          ...(facetFilters.length > 0 ? { facetFilters } : {}),
          typoTolerance: true,
          attributesToRetrieve: [
            "objectID", "title", "grouped_title", "imageUrl", "store", "price", "originalPrice",
            "discountPercent", "freeShipping", "affiliateUrl", "category", "sellerCount", "source", "status", "last_synced_at",
            "merchant_name", "loja", "storeLogoUrl", "merchant_logo", "store_logo", "aw_deep_link",
          ],
        }
      });
      const validOffers = response.hits.flatMap((hit) => {
        if (!Number.isFinite(hit.price) || hit.price <= 0) return [];
        return [{
          id: hit.objectID,
          title: hit.grouped_title || hit.title,
          imageUrl: hit.imageUrl,
          ...storefrontIdentity(hit),
          price: hit.price,
          originalPrice: hit.originalPrice,
          discountPercent: hit.discountPercent,
          freeShipping: Boolean(hit.freeShipping),
          category: hit.category,
          sellerCount: hit.sellerCount,
          source: hit.source,
           status: hit.status,
           last_synced_at: hit.last_synced_at,
        }];
      });
      return {
        offers: selectVisibleOffers(validOffers),
        availableFilters: facetsToFilters(response.facets),
        paging: { total: response.nbHits ?? validOffers.length, offset: page * limit, limit },
      };
    } catch (error) {
      console.error("Algolia search failed", error);
      return emptyResult(offset, limit);
    }
  }

export async function getHomeOffers(): Promise<{
    urgent: Offer[];
    priceDrops: Offer[];
    popular: Offer[];
    categoryCovers: Record<string, CategoryCover>;
    stores: Array<{ name: string; count: number; logoUrl?: string | null; searchName?: string; description?: string; registered?: boolean }>;
    debugError?: string;
  }> {
    try {
      const { client, indexName } = getAlgoliaConfig();
      const categoryCoversConfig = [
        { name: "Eletrônicos", query: "" },
        { name: "Moda", query: "camiseta" },
        { name: "Casa", query: "" },
        { name: "Celulares", query: "" },
        { name: "Games", query: "" },
        { name: "Beleza", query: "" },
        { name: "Esportes", query: "" },
      ];
      const ATTRS = ["objectID", "title", "grouped_title", "imageUrl", "store", "price", "originalPrice", "discountPercent", "freeShipping", "affiliateUrl", "category", "sellerCount", "source", "status", "last_synced_at", "merchant_name", "loja", "storeLogoUrl", "merchant_logo", "store_logo", "aw_deep_link"];
      const activeFilter = PUBLIC_OFFER_FILTER;
      const publicStores = await getPublicStores();
      const storesResponse = await client.searchSingleIndex<AlgoliaOffer>({
        indexName,
        searchParams: { query: "", hitsPerPage: 0, distinct: 1, facetingAfterDistinct: true, facets: ["store"], maxValuesPerFacet: 1000, filters: activeFilter },
      });
      const storeNames = Object.keys(storesResponse?.facets?.["store"] ?? {}).filter((name) => name && name !== "null");
      const storeGroups = storeNames.length > 0 ? storeNames.map((name) => [[`store:${name}`]]) : [[]];
      // Each rail asks every active store separately, then interleaves, so one big catalog never fills a rail alone.
      const perStore = async (index: string, params: Record<string, unknown>): Promise<Array<{ hits: AlgoliaOffer[] }>> => {
        if (algoliaEnabled()) return perStoreRequests(index, params);
        // The database returns the best products of every store in one reading.
        const all = await client.searchSingleIndex<AlgoliaOffer>({ indexName: index, searchParams: { query: "", hitsPerPage: 800, perStore: 10, distinct: 1, attributesToRetrieve: ATTRS, ...params } });
        return storeNames.length ? storeNames.map((name) => ({ hits: all.hits.filter((hit) => hit.store === name) })) : [{ hits: all.hits }];
      };
      const perStoreRequests = (index: string, params: Record<string, unknown>) => client.searchMany<AlgoliaOffer>(storeGroups.map((facetFilters) => ({
          indexName: index,
          searchParams: { query: "", hitsPerPage: 42, distinct: 1, attributesToRetrieve: ATTRS, ...params, ...(facetFilters.length ? { facetFilters } : {}) },
        })));
      const [urgentResponses, priceDropsResponses, popularResponses, categoryResponses] = await Promise.all([
        perStore(indexName, { filters: `${activeFilter} AND discountPercent >= 10` }),
        perStore(`${indexName}_price_asc`, { filters: activeFilter }),
        perStore(indexName, { filters: `${activeFilter} AND price >= 50` }),
        Promise.all(categoryCoversConfig.map(({ name, query }) =>
          client.searchSingleIndex<AlgoliaOffer>({
            indexName,
            searchParams: {
              query,
              distinct: 1,
              hitsPerPage: name === "Moda" ? 20 : 1,
              filters: `${PUBLIC_OFFER_FILTER} AND categoryName:"${name}"`,
              attributesToRetrieve: ["title", "imageUrl"],
            }
          }),
        )),
      ]);
      const seed = Math.floor(Date.now() / 3600000);
      const mapHits = (hits: AlgoliaOffer[]) => hits.flatMap((hit) => {
        if (!Number.isFinite(hit.price) || hit.price <= 0 || !validProductImage(hit.imageUrl)) return [];
        return [{
          id: hit.objectID,
          title: hit.grouped_title || hit.title,
          imageUrl: hit.imageUrl,
          ...storefrontIdentity(hit),
          price: hit.price,
          originalPrice: hit.originalPrice,
          discountPercent: hit.discountPercent,
          freeShipping: Boolean(hit.freeShipping),
          category: hit.category,
          sellerCount: hit.sellerCount,
          source: hit.source,
           status: hit.status,
           last_synced_at: hit.last_synced_at,
        }];
      });

      const categoryCovers = Object.fromEntries(categoryResponses.flatMap((response, index) => {
        const categoryName = categoryCoversConfig[index]?.name;
        const hit = response.hits.find((item) => {
          if (typeof item.imageUrl !== "string" || item.imageUrl.length === 0) return false;
          if (categoryName !== "Moda") return true;

          const title = item.title.toLocaleLowerCase("pt-BR");
          const isApparelOrFootwear = /\b(camiseta|camisa|blusa|vestido|calça|shorts|bermuda|jaqueta|tênis|sapato|sandália|bota)\b/.test(title);
          const isAccessory = /\b(chaveiro|pingente|colar|pulseira|brinco|miniatura)\b/.test(title);
          return isApparelOrFootwear && !isAccessory;
        });
        return hit && categoryName && hit.imageUrl
          ? [[categoryName, { imageUrl: hit.imageUrl, title: hit.title }]]
          : [];
      }));

      // Same logo source the product cards use: the partner-provided logo on each store's own records.
      const storeLogos = new Map<string, string>();
      for (const response of [...popularResponses, ...priceDropsResponses, ...urgentResponses]) {
        for (const hit of response.hits) {
          const identity = storefrontIdentity(hit);
          if (identity.storeLogoUrl && !storeLogos.has(identity.store)) storeLogos.set(identity.store, identity.storeLogoUrl);
        }
      }

      return {
        urgent: interleaveByStore(urgentResponses.map((r) => selectVisibleOffers(mapHits(r.hits), HOME_FRESH)), 14, seed),
        priceDrops: interleaveByStore(priceDropsResponses.map((r) => selectVisibleOffers(mapHits(r.hits), HOME_FRESH)), 14, seed + 1),
        popular: interleaveByStore(popularResponses.map((r) => selectVisibleOffers(mapHits(r.hits), HOME_FRESH)), 24, seed + 2),
        categoryCovers,
        stores: Object.entries(storesResponse?.facets?.["store"] ?? {})
          .filter(([name]) => name && name !== "null")
          .sort(([, a], [, b]) => b - a)
          .flatMap(([name, count]) => {
            const match = publicStores[name];
            if (!match) return name === "Mercado Livre" ? [{ name, count, logoUrl: storeLogos.get(name) ?? null }] : [];
            return [{ name: match.name, searchName: name, count, logoUrl: match.logo_url, description: match.description, registered: true }];
          }),
      };
    } catch (error) {
      console.error("Homepage offers failed", error);
      const e = error as { status?: number; message?: string };
      const debugError = `Erro da Algolia${e.status ? ` (status ${e.status})` : ""}: ${e.message ?? String(error)}`;
      return { urgent: [], priceDrops: [], popular: [], categoryCovers: {}, stores: [], debugError };
    }
  }

// Compatibility exports use exact structured identifiers, never title tokens.
export { isSameProduct, groupComparedOffers, type ComparedOffer } from './product-comparison';
