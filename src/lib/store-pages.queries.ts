import { queryOptions } from '@tanstack/react-query';
import { notFound } from '@tanstack/react-router';
import { resolveStore, type StorePageSearch } from './store-pages';
import type { QueryClient } from '@tanstack/react-query';
import { pagedStoreCatalogQuery, storeCatalogMetadataQuery } from './store-catalog.queries';
import { storeBuyingGuidesQuery } from './store-buying-guides.functions';
import { storeTargets } from './blog-distribution';
import { showCategoryContent } from './category-content';
export { publicStorePagesQuery } from './public-stores.queries';
import { publicStorePagesQuery } from './public-stores.queries';
export const storePageQuery=(client:QueryClient,slug:string,search:StorePageSearch)=>queryOptions({
 queryKey:['store-page-paged-v2',slug,search],staleTime:300000,
 queryFn:async()=>{
  const identities=await client.ensureQueryData(publicStorePagesQuery());
  const store=resolveStore(identities,slug);if(!store)throw notFound();
  const metadata=await client.ensureQueryData(storeCatalogMetadataQuery(store.searchNames));
  const [result,guides]=await Promise.all([
   client.ensureQueryData(pagedStoreCatalogQuery(client,store.searchNames,search)),
   showCategoryContent(search.pagina)?client.ensureQueryData(storeBuyingGuidesQuery(storeTargets(metadata.facets?.['department_type']))):Promise.resolve([]),
  ]);
  return {store,result,guides,count:metadata.nbHits??0};
 }
});