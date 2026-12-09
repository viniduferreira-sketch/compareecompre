import { queryOptions } from "@tanstack/react-query";
import { getHomeBlogPromotions, getProductBlogPromotions } from "./blog-promotions.functions";

export const homeBlogPromotionsQuery = () => queryOptions({
  queryKey: ["blog-promotions", "home-v3"],
  queryFn: () => getHomeBlogPromotions(),
  staleTime: 5 * 60 * 1000,
});

export const productBlogPromotionsQuery = (department: string | null, type: string | null) => queryOptions({
  queryKey: ["blog-promotions", "product", department, type],
  queryFn: () => getProductBlogPromotions({ data: { department, type } }),
  staleTime: 5 * 60 * 1000,
});
