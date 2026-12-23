import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbSearchProducts } from "@/lib/db";
import { isRateLimited } from "@/lib/voiceSecurity";
import { CATEGORIES, type Category } from "@/types/product";

const searchQuerySchema = z.object({
  query: z.string().trim().max(100).optional(),
  category: z.enum(["All", ...CATEGORIES]).default("All"),
  maxPriceAed: z.coerce.number().positive().max(100_000).optional(),
});

export async function GET(request: NextRequest) {
  try {
    if (isRateLimited(request, "products", 60)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const sp = request.nextUrl.searchParams;
    const rawMax = sp.get("maxPriceAed");
    const parsed = searchQuerySchema.safeParse({
      query: sp.get("query") || undefined,
      category: sp.get("category") || "All",
      maxPriceAed: rawMax && rawMax.trim() !== "" ? rawMax : undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid product search parameters." },
        { status: 400 }
      );
    }

    const products = dbSearchProducts({
      query: parsed.data.query,
      category: parsed.data.category as Category | "All",
      maxPriceAed: parsed.data.maxPriceAed,
    });

    return NextResponse.json({ products, source: "sqlite" });
  } catch {
    return NextResponse.json(
      { error: "Unable to load products." },
      { status: 500 }
    );
  }
}
