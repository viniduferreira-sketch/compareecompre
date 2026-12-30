import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { readComparedOffers } from './product-comparison.server';
import { outboundPath, publicProductId } from './product-code';
import { publicLogoUrl } from './public-catalog';

export const getComparedOffers = createServerFn({ method: 'GET' })
  .inputValidator((data: unknown) => z.object({ key: z.string().min(1).max(2000).regex(/^(gtin:\d{14}|model:\[.*\])$/) }).parse(data))
  .handler(async ({ data }) => {
    const offers = await readComparedOffers(data.key);
    // The browser gets the site's own product codes and /ir/ links, never the partner network or its links.
    return offers.map(({ source: _source, ...offer }) => ({ ...offer, storeLogoUrl: publicLogoUrl(offer.storeLogoUrl ?? null), id: publicProductId(offer.id), affiliateUrl: offer.affiliateUrl ? outboundPath(offer.id) : '' }));
  });
