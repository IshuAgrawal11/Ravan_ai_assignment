import productsData from "../../data/products.json";
import type { Category, Product } from "@/types/product";

// Synchronous snapshot seeded from SQLite/products.json; hydrated from /api/products (SQLite) on mount.
let catalog: Product[] = productsData as Product[];

export interface SearchProductsParams {
  query?: string;
  category?: Category | "All";
  maxPriceAed?: number;
}

/**
 * Adapter layer for catalog & store operations.
 * Backed by SQLite via /api/products (data/ecity.db).
 */
export const storeAdapter = {
  setProducts(products: Product[]): void {
    if (Array.isArray(products) && products.length > 0) {
      catalog = products;
    }
  },

  async refreshFromDatabase(): Promise<Product[]> {
    try {
      const res = await fetch("/api/products", { cache: "no-store" });
      if (!res.ok) return catalog;
      const data = (await res.json()) as { products?: Product[] };
      if (Array.isArray(data.products) && data.products.length > 0) {
        catalog = data.products;
      }
    } catch {
      // Keep cached snapshot if offline
    }
    return catalog;
  },

  getAllProducts(): Product[] {
    return catalog;
  },

  getProductById(id: string): Product | undefined {
    return catalog.find((p) => p.id === id);
  },

  searchProducts({
    query,
    category,
    maxPriceAed,
  }: SearchProductsParams): Product[] {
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
