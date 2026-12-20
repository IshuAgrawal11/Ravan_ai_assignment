"use client";

import Link from "next/link";
import { X, Plus, Minus, Trash2, ShoppingBag } from "lucide-react";
import { useStore } from "@/store/useStore";

export function CartDrawer() {
  const {
    cart,
    isCartOpen,
    setCartOpen,
    updateQuantity,
    removeFromCart,
  } = useStore();

  if (!isCartOpen) return null;

  const subtotal = cart.reduce(
    (sum, item) => sum + item.product.priceAed * item.quantity,
    0
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-blue-700" />
            <h2 className="text-lg font-bold text-slate-900">Your Cart</h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close cart"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {cart.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center text-center text-slate-500">
              <p className="text-sm font-medium">Your cart is empty.</p>
              <p className="mt-1 text-xs">
                Add electronics from the catalog to get started.
              </p>
            </div>
          ) : (
            <ul className="space-y-4">
              {cart.map(({ product, quantity }) => (
                <li
                  key={product.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3.5"
                >
                  <img
                    src={product.image}
                    alt={product.name}
                    className="h-14 w-14 shrink-0 rounded-md border border-slate-200 bg-white object-contain p-1"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#224099]">
                      {product.brand}
                    </p>
                    <h3 className="truncate text-sm font-semibold text-[#121212]">
                      {product.name}
                    </h3>
                    <p className="mt-1 text-sm font-bold text-[#e01b22]">
                      AED {(product.priceAed * quantity).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateQuantity(product.id, quantity - 1)}
                      className="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                      aria-label={`Decrease quantity of ${product.name}`}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(product.id, quantity + 1)}
                      className="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                      aria-label={`Increase quantity of ${product.name}`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromCart(product.id)}
                      className="ml-1 rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Remove ${product.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 p-6">
            <div className="flex items-center justify-between text-base font-bold text-slate-900">
              <span>Subtotal</span>
              <span>AED {subtotal.toLocaleString()}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Free UAE delivery on orders above AED 500
            </p>
            <Link
              href="/checkout"
              onClick={() => setCartOpen(false)}
              className="mt-4 block w-full rounded-md bg-[#224099] py-3 text-center text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1a2f6e]"
            >
              Proceed to Checkout
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
