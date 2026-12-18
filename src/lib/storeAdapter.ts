import productsData from "../../data/products.json";
import type { Category, Product } from "@/types/product";

const catalog: Product[] = productsData as Product[];

export interface SearchProductsParams {
  query?: string;
  category?: Category | "All";
  maxPriceAed?: number;
}

/**
 * Adapter layer for catalog & store operations.
 * Swap these implementations with live Ecity UAE API calls in production.
 */
export const storeAdapter = {
  getAllProducts(): Product[] {
    return catalog;
  },

  getProductById(id: string): Product | undefined {
    return catalog.find((p) => p.id === id);
  },

  searchProducts({ query, category, maxPriceAed }: SearchProductsParams): Product[] {
    const normalizedQuery = query?.trim().toLowerCase() ?? "";

    return catalog.filter((product) => {
      if (category && category !== "All" && product.category !== category) {
        return false;
      }
      if (typeof maxPriceAed === "number" && product.priceAed > maxPriceAed) {
        return false;
      }
      if (normalizedQuery) {
        const haystack =
          `${product.name} ${product.brand} ${product.category} ${product.specs.display}`.toLowerCase();
        return haystack.includes(normalizedQuery);
      }
      return true;
    });
  },
};
