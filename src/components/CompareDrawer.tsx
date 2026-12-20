"use client";

import { X, Trash2 } from "lucide-react";
import { storeAdapter } from "@/lib/storeAdapter";
import { useStore } from "@/store/useStore";
import type { Product } from "@/types/product";

export function CompareDrawer() {
  const {
    comparisonIds,
    isCompareOpen,
    setCompareOpen,
    toggleCompare,
    clearComparison,
  } = useStore();

  if (!isCompareOpen) return null;

  const products = comparisonIds
    .map((id) => storeAdapter.getProductById(id))
    .filter((p): p is Product => Boolean(p));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Product comparison"
    >
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Compare Products ({products.length}/3)
            </h2>
            <p className="text-xs text-slate-500">
              Side-by-side specification comparison
            </p>
          </div>
          <div className="flex items-center gap-2">
            {products.length > 0 && (
              <button
                type="button"
                onClick={clearComparison}
                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                Clear All
              </button>
            )}
            <button
              type="button"
              onClick={() => setCompareOpen(false)}
              className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close comparison drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6">
          {products.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center text-center text-slate-500">
              <p className="text-sm font-medium">
                No products selected for comparison.
              </p>
              <p className="mt-1 text-xs">
                Click the compare icon on up to 3 products to compare specs.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="py-3 pr-4 text-xs font-semibold uppercase text-slate-500">
                      Feature
                    </th>
                    {products.map((p) => (
                      <th key={p.id} className="min-w-[160px] py-3 px-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <img
                              src={p.image}
                              alt={p.name}
                              className="mb-2 h-16 w-16 rounded-md border border-slate-200 bg-white object-contain p-1"
                            />
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#224099]">
                              {p.brand}
                            </span>
                            <p className="font-bold text-[#121212]">{p.name}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleCompare(p.id)}
                            className="text-slate-400 hover:text-rose-600"
                            aria-label={`Remove ${p.name} from comparison`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-500">
                      Price
                    </td>
                    {products.map((p) => (
                      <td key={p.id} className="py-3 px-3 font-bold text-slate-900">
                        AED {p.priceAed.toLocaleString()}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-500">
                      Rating
                    </td>
                    {products.map((p) => (
                      <td key={p.id} className="py-3 px-3">
                        {p.rating.toFixed(1)} / 5.0
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-500">RAM</td>
                    {products.map((p) => (
                      <td key={p.id} className="py-3 px-3">
                        {p.specs.ram}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-500">
                      Storage
                    </td>
                    {products.map((p) => (
                      <td key={p.id} className="py-3 px-3">
                        {p.specs.storage}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-500">
                      Display
                    </td>
                    {products.map((p) => (
                      <td key={p.id} className="py-3 px-3">
                        {p.specs.display}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-slate-500">
                      Battery
                    </td>
                    {products.map((p) => (
                      <td key={p.id} className="py-3 px-3">
                        {p.specs.battery}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
