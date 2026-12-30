import { getAlgoliaIndexingConfig } from "./algolia-indexing.server";
import { countIdentifiers, type IdentifierCounts } from "./product-identifiers";
import {
  countSharedGtins,
  evaluatePartnerQualityRecords,
  type PartnerQualityRecord,
  type PartnerQualityResult,
} from "./partner-quality";

export type PartnerQualitySimulation = PartnerQualityResult & {
  identifierCounts: IdentifierCounts;
  allSourcesSharedGtins: number;
  allSourcesRecordsWithSharedGtin: number;
};

/** Lê o índice e as autorizações; não grava records, settings, jobs, cursores ou histórico. */
export async function evaluatePartnerQuality(awinAllowedMerchants: readonly string[]): Promise<PartnerQualitySimulation> {
  const { client, indexName } = getAlgoliaIndexingConfig();
  const all: PartnerQualityRecord[] = [];
  await client.browseObjects<PartnerQualityRecord>({
    indexName,
    browseParams: {
      hitsPerPage: 1000,
      attributesToRetrieve: [
        "objectID", "source", "title", "price", "affiliateUrl", "imageUrl", "store",
        "status", "inStock", "gtin", "brand", "model", "categoryName",
      ],
    },
    aggregator: (batch) => { all.push(...batch.hits); },
  });
  const partnerRecords = all.filter((record) => record.source === "awin");
  const result = evaluatePartnerQualityRecords(partnerRecords, { awinAllowedMerchants, lomadeeAuthorizedStores: [] });
  const shared = countSharedGtins(all);
  return {
    ...result,
    identifierCounts: countIdentifiers(all),
    allSourcesSharedGtins: shared.gtins,
    allSourcesRecordsWithSharedGtin: shared.records,
  };
}
