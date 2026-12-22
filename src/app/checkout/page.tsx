"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import {
  UAE_EMIRATES,
  deliveryInfoSchema,
  type DeliveryInfo,
} from "@/types/product";
import { useStore } from "@/store/useStore";

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, deliveryInfo, setDeliveryInfo } = useStore();
  const [errors, setErrors] = useState<
    Partial<Record<keyof DeliveryInfo, string>>
  >({});

  const subtotal = cart.reduce(
    (sum, item) => sum + item.product.priceAed * item.quantity,
    0
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = deliveryInfoSchema.safeParse(deliveryInfo);
    if (!parsed.success) {
      const fieldErrors: Partial<Record<keyof DeliveryInfo, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof DeliveryInfo | undefined;
        if (field && !fieldErrors[field]) {
          fieldErrors[field] = issue.message;
        }
      }
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setDeliveryInfo(parsed.data);
    router.push("/payment");
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Storefront
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-slate-900">Checkout</h1>
        <span className="rounded-full bg-[#224099]/10 px-3 py-1 text-xs font-semibold text-[#224099]">
          Step 1 of 2 · Delivery Details
        </span>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-3">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2"
        >
          <h2 className="text-lg font-semibold text-slate-900">
            UAE Delivery Details
          </h2>
          <p className="text-xs text-slate-500">
            All 5 fields are mandatory so our courier can reach you across the UAE.
          </p>

          <div>
            <label
              htmlFor="fullName"
              className="block text-xs font-semibold text-slate-700"
            >
              Full Name *
            </label>
            <input
              id="fullName"
              type="text"
              value={deliveryInfo.fullName}
              onChange={(e) => setDeliveryInfo({ fullName: e.target.value })}
              placeholder="e.g. Omar Al Mansoori"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
            />
            {errors.fullName && (
              <p className="mt-1 text-xs text-rose-600">{errors.fullName}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="mobile"
                className="block text-xs font-semibold text-slate-700"
              >
                UAE Mobile Number (+971) *
              </label>
              <input
                id="mobile"
                type="tel"
                value={deliveryInfo.mobile}
                onChange={(e) => setDeliveryInfo({ mobile: e.target.value })}
                placeholder="+971 50 123 4567"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
              />
              {errors.mobile && (
                <p className="mt-1 text-xs text-rose-600">{errors.mobile}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="emirate"
                className="block text-xs font-semibold text-slate-700"
              >
                Emirate *
              </label>
              <select
                id="emirate"
                value={deliveryInfo.emirate}
                onChange={(e) =>
                  setDeliveryInfo({
                    emirate: e.target.value as DeliveryInfo["emirate"],
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
              >
                {UAE_EMIRATES.map((em) => (
                  <option key={em} value={em}>
                    {em}
                  </option>
                ))}
              </select>
              {errors.emirate && (
                <p className="mt-1 text-xs text-rose-600">{errors.emirate}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="streetAddress"
              className="block text-xs font-semibold text-slate-700"
            >
              Street Address / Area *
            </label>
            <input
              id="streetAddress"
              type="text"
              value={deliveryInfo.streetAddress}
              onChange={(e) =>
                setDeliveryInfo({ streetAddress: e.target.value })
              }
              placeholder="e.g. Sheikh Zayed Road, Al Wasl"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
            />
            {errors.streetAddress && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.streetAddress}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="building"
              className="block text-xs font-semibold text-slate-700"
            >
              Building / Villa / Apartment *
            </label>
            <input
              id="building"
              type="text"
              value={deliveryInfo.building}
              onChange={(e) => setDeliveryInfo({ building: e.target.value })}
              placeholder="e.g. Marina Gate 1, Apt 1402"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
            />
            {errors.building && (
              <p className="mt-1 text-xs text-rose-600">{errors.building}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={cart.length === 0}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#224099] py-3 text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1a2f6e] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Continue to Payment
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <aside className="h-fit rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-[#121212]">Order Summary</h2>
          {cart.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">Your cart is empty.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 text-sm">
              {cart.map(({ product, quantity }) => (
                <li
                  key={product.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-11 w-11 shrink-0 rounded border border-slate-200 bg-white object-contain p-0.5"
                    />
                    <span className="truncate text-slate-700">
                      {product.name} × {quantity}
                    </span>
                  </div>
                  <span className="shrink-0 font-bold text-[#e01b22]">
                    AED {(product.priceAed * quantity).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4 font-bold text-slate-900">
            <span>Total</span>
            <span>AED {subtotal.toLocaleString()}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
