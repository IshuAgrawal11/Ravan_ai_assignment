"use client";

import Link from "next/link";
import { ArrowLeft, Minus, Plus, Trash2, Truck, ShoppingBag } from "lucide-react";
import { useStore } from "@/store/useStore";

export default function CartPage() {
  const { cart, updateQuantity, removeFromCart } = useStore();
  const subtotal = cart.reduce(
    (sum, item) => sum + item.product.priceAed * item.quantity,
    0
  );
  const qualifiesFreeDelivery = subtotal >= 200;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Continue Shopping
      </Link>

      <h1 className="mt-4 text-2xl font-bold text-slate-900">Your Cart</h1>

      {cart.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
          <ShoppingBag className="mx-auto h-12 w-12 text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Your shopping cart is currently empty.
          </p>
          <Link
            href="/"
            className="mt-5 inline-block rounded-md bg-[#224099] px-6 py-3 text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1a2f6e]"
          >
            Browse Electronics
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-8 lg:grid-cols-3">
          <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
            {cart.map(({ product, quantity }) => (
              <li
                key={product.id}
                className="flex flex-wrap items-center justify-between gap-4 p-5"
              >
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="h-20 w-20 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-1"
                  />
                  <div className="min-w-0">
                    <Link
                      href={`/products/${product.id}`}
                      className="text-sm font-bold text-slate-900 hover:text-[#224099] hover:underline"
                    >
                      {product.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {product.brand} • {product.category}
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-[#e01b22]">
                      AED {product.priceAed.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center rounded-md border border-slate-300">
                    <button
                      type="button"
                      onClick={() => updateQuantity(product.id, quantity - 1)}
                      className="p-2 text-slate-600 hover:bg-slate-100"
                      aria-label={`Decrease quantity of ${product.name}`}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[2rem] text-center text-sm font-bold">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateQuantity(product.id, Math.min(20, quantity + 1))
                      }
                      className="p-2 text-slate-600 hover:bg-slate-100"
                      aria-label={`Increase quantity of ${product.name}`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFromCart(product.id)}
                    className="rounded-md p-2 text-rose-600 hover:bg-rose-50"
                    aria-label={`Remove ${product.name}`}
                    title="Remove"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-[#121212]">Order Summary</h2>
            <div className="mt-4 flex justify-between text-sm text-slate-600">
              <span>Subtotal</span>
              <span className="font-bold text-slate-900">
                AED {subtotal.toLocaleString()}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
              <Truck className="h-4 w-4 shrink-0" />
              <span>
                {qualifiesFreeDelivery
                  ? "Your order qualifies for FREE UAE delivery!"
                  : `Add AED ${(200 - subtotal).toLocaleString()} more for free delivery.`}
              </span>
            </div>
            <div className="mt-4 flex justify-between border-t border-slate-200 pt-4 text-base font-extrabold text-slate-900">
              <span>Total</span>
              <span>AED {subtotal.toLocaleString()}</span>
            </div>
            <Link
              href="/checkout"
              className="mt-5 block w-full rounded-md bg-[#224099] py-3 text-center text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1a2f6e]"
            >
              Proceed to Checkout
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
