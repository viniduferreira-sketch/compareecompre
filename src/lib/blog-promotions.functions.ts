import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";

export const getHomeBlogPromotions = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  try {
    const { listHomeBlogPromotions } = await import("./blog-promotions.server");
    return await listHomeBlogPromotions();
  } catch (error) {
    console.error("Homepage blog promotions unavailable", error);
    return [];
  }
});

export const getProductBlogPromotions = createServerFn({ method: "GET" })
  .inputValidator((data: { department: string | null; type: string | null }) =>
    z.object({ department: z.string().trim().max(100).nullable(), type: z.string().trim().max(100).nullable() }).parse(data),
  )
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    try {
      const { listProductBlogPromotions } = await import("./blog-promotions.server");
      return await listProductBlogPromotions(data.department, data.type);
    } catch (error) {
      console.error("Product blog promotions unavailable", error);
      return [];
    }
  });

export const getListingGuides = createServerFn({ method: "GET" })
  .inputValidator((data: { department: string; type: string | null }) =>
    z.object({ department: z.string().trim().min(1).max(100), type: z.string().trim().max(100).nullable() }).parse(data),
  )
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    try {
      const { listListingGuides } = await import("./blog-promotions.server");
      return await listListingGuides(data.department, data.type);
    } catch (error) {
      // Guides are an extra: the product list still opens without them.
      console.error("Listing guides unavailable", error);
      return [];
    }
  });
