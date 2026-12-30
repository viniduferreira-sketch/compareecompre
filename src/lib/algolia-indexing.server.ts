import { algoliasearch } from "algoliasearch";
import { ALGOLIA_SERVER_TIMEOUTS, withAlgoliaConnectionRetry } from "./algolia-connection";
import { ATTRIBUTE_KEYS } from "./product-attributes";
import { algoliaEnabled } from "./search-provider";
import { postgresIndexClient } from "./catalog-index.server";

const ATTRIBUTE_FACETS = [...ATTRIBUTE_KEYS, "attr_present", "filterOnly(attributes_version)", "filterOnly(attr_group_pending)", "filterOnly(group_key)"];

export const CATALOG_FACETS = ["searchable(store)", "searchable(categoryName)", "searchable(brand)", "searchable(productType)", "searchable(audience)", "freeShipping", "filterOnly(status)", "filterOnly(quality_status)", "filterOnly(gtin)", "filterOnly(model)", "filterOnly(site_hidden)", "filterOnly(price_review_status)", "filterOnly(image_missing)", "department", "site_type", "department_type", "filterOnly(taxonomy_version)", "filterOnly(medicine)", ...ATTRIBUTE_FACETS];

/** Merge, never replace existing facet settings or recreate any index. */
export async function ensureIdentifierFacets() {
  // Facets are index settings: nothing to prepare while the search runs on PostgreSQL.
  if (!algoliaEnabled()) return;
  const { indexName } = getAlgoliaIndexingConfig();
  for (const name of [indexName, `${indexName}_price_asc`, `${indexName}_price_desc`]) {
    const settings = await withAlgoliaConnectionRetry(({ client }) => client.getSettings({ indexName: name }), getAlgoliaIndexingConfig);
    const facets = [...new Set([...(settings.attributesForFaceting ?? []), ...CATALOG_FACETS])];
    if (facets.length === settings.attributesForFaceting?.length) continue;
    const { taskID } = await withAlgoliaConnectionRetry(({ client }) => client.setSettings({ indexName: name, indexSettings: { attributesForFaceting: facets } }), getAlgoliaIndexingConfig);
    await withAlgoliaConnectionRetry(({ client }) => client.waitForTask({ indexName: name, taskID }), getAlgoliaIndexingConfig);
  }
}

type AlgoliaClient = ReturnType<typeof algoliasearch>;

/**
 * Catalogue client for importers and maintenance. With the default provider (SEARCH_PROVIDER=postgres) it is the
 * PostgreSQL adapter and no request reaches Algolia; the Algolia client below only exists when the flag asks for it.
 */
export function getAlgoliaIndexingConfig(): { indexName: string; client: AlgoliaClient } {
  if (!algoliaEnabled()) return { indexName: "produtos_mercado_livre", client: postgresIndexClient as unknown as AlgoliaClient };
  const connectionKey = process.env["ALGOLIA_API_KEY"];
  const lovableKey = process.env["LOVABLE_API_KEY"];
  if (!connectionKey || !lovableKey) throw new Error("As credenciais do Algolia não estão configuradas.");
  return {
    indexName: "produtos_mercado_livre",
    client: algoliasearch("gateway", connectionKey, {
      hosts: [{ url: "connector-gateway.lovable.dev/algolia", accept: "readWrite", protocol: "https" }],
      baseHeaders: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": connectionKey },
      timeouts: ALGOLIA_SERVER_TIMEOUTS,
    }),
  };
}