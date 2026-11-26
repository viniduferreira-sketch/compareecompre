import { isSharedGroup, pickCanonicalId, type CanonicalMember } from "./product-canonical";

/** Returns the canonical product id for a variant page; the page's own id when it is not in a shared group or on read errors. */
export async function readCanonicalProductId(productId: string): Promise<string> {
  try {
    const { getAlgoliaIndexingConfig } = await import("./algolia-indexing.server");
    const { client, indexName } = getAlgoliaIndexingConfig();
    const own = await client.getObject<{ group_key?: unknown }>({ indexName, objectID: productId, attributesToRetrieve: ["group_key"] });
    if (!isSharedGroup(own.group_key)) return productId;
    const result = await client.searchSingleIndex<CanonicalMember>({ indexName, searchParams: {
      query: "", filters: `group_key:${JSON.stringify(own.group_key)}`, distinct: false, hitsPerPage: 200,
      attributesToRetrieve: ["objectID", "price", "status", "site_hidden", "quality_status", "price_review_status"],
      attributesToHighlight: [], attributesToSnippet: [],
    } });
    return pickCanonicalId(result.hits, productId);
  } catch (error) {
    console.warn("Canonical group read failed", productId, error);
    return productId;
  }
}
