"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Banknote,
  Smartphone,
  Percent,
  ShieldCheck,
} from "lucide-react";
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
} from "@/types/product";
import { useStore } from "@/store/useStore";
import { submitOrderFromStore } from "@/lib/voiceTools";

const METHOD_ICONS: Record<PaymentMethod, typeof CreditCard> = {
  CARD: CreditCard,
  COD: Banknote,
  APPLE_PAY: Smartphone,
  TABBY: Percent,
};

const METHOD_DESC: Record<PaymentMethod, string> = {
  CARD: "Visa, Mastercard, or Amex (kept in browser memory only).",
  COD: "Pay in cash or card when delivered to your doorstep.",
  APPLE_PAY: "Fast express payment on Apple devices.",
  TABBY: "Split into 4 interest-free payments.",
};

export default function PaymentPage() {
  const {
    cart,
    deliveryInfo,
    paymentMethod,
    cardDraft,
    lastOrderId,
    setPaymentMethod,
    updateCardDraft,
    setLastOrderId,
  } = useStore();

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const subtotal = cart.reduce(
    (sum, item) => sum + item.product.priceAed * item.quantity,
    0
  );

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);
    try {
      const result = await submitOrderFromStore();
      if (!result.ok) {
        setSubmitError(result.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (lastOrderId && cart.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
        <h1 className="mt-4 text-2xl font-bold text-[#121212]">
          Order Confirmed!
        </h1>
        <p className="mt-2 inline-block rounded bg-[#224099]/10 px-3 py-1 text-sm font-bold text-[#224099]">
          Order ID: {lastOrderId}
        </p>
        <p className="mt-3 text-sm text-slate-600">
          Thank you for shopping with Ecity,{" "}
          <span className="font-semibold">
            {deliveryInfo.fullName || "valued shopper"}
          </span>
          . Your order will be delivered to {deliveryInfo.emirate}.
        </p>
        <Link
          href="/"
          onClick={() => setLastOrderId(null)}
          className="mt-6 inline-block rounded-md bg-[#224099] px-6 py-3 text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1a2f6e]"
        >
          Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link
        href="/checkout"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Delivery Details
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-slate-900">Payment</h1>
        <span className="rounded-full bg-[#224099]/10 px-3 py-1 text-xs font-semibold text-[#224099]">
          Step 2 of 2 · Payment Method
        </span>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-3">
        <form
          onSubmit={handleConfirm}
          noValidate
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2"
        >
          <h2 className="text-lg font-semibold text-slate-900">
            Choose Payment Method
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            {PAYMENT_METHODS.map((method) => {
              const Icon = METHOD_ICONS[method];
              const selected = paymentMethod === method;
              return (
                <label
                  key={method}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                    selected
                      ? "border-[#224099] bg-blue-50/70 ring-1 ring-[#224099]"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value={method}
                    checked={selected}
                    onChange={() => setPaymentMethod(method)}
                    className="mt-1 accent-[#224099]"
                  />
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      <Icon className="h-4 w-4 text-[#224099]" />
                      <span>{PAYMENT_METHOD_LABELS[method]}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {METHOD_DESC[method]}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>

          {paymentMethod === "CARD" && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Card details stay strictly in memory and are never logged or stored.
              </p>
              <div>
                <label
                  htmlFor="nameOnCard"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Name on Card *
                </label>
                <input
                  id="nameOnCard"
                  type="text"
                  autoComplete="off"
                  value={cardDraft.nameOnCard}
                  onChange={(e) => updateCardDraft({ nameOnCard: e.target.value })}
                  placeholder="Enter name on card"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="cardNumber"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Card Number *
                </label>
                <input
                  id="cardNumber"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  value={cardDraft.cardNumber}
                  onChange={(e) => updateCardDraft({ cardNumber: e.target.value })}
                  placeholder="•••• •••• •••• ••••"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="expiry"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Expiry (MM/YY) *
                  </label>
                  <input
                    id="expiry"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={5}
                    value={cardDraft.expiry}
                    onChange={(e) => updateCardDraft({ expiry: e.target.value })}
                    placeholder="MM/YY"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cvv"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    CVV *
                  </label>
                  <input
                    id="cvv"
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={4}
                    value={cardDraft.cvv}
                    onChange={(e) => updateCardDraft({ cvv: e.target.value })}
                    placeholder="•••"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {submitError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {submitError}
            </p>
          )}

          <button
            type="submit"
            disabled={cart.length === 0 || submitting || !paymentMethod}
            className="w-full rounded-md bg-[#224099] py-3 text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1a2f6e] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {submitting
              ? "Placing Order..."
              : `Confirm & Place Order (AED ${subtotal.toLocaleString()})`}
          </button>
        </form>

        <aside className="h-fit space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#121212]">Delivery To</h2>
              <Link
                href="/checkout"
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Edit
              </Link>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              {deliveryInfo.fullName || "—"}
              <br />
              {deliveryInfo.mobile || "—"}
              <br />
              {deliveryInfo.building ? `${deliveryInfo.building}, ` : ""}
              {deliveryInfo.streetAddress || "—"}
              <br />
              {deliveryInfo.emirate}
            </p>
          </div>
          <div className="border-t border-slate-200 pt-4">
            <h2 className="text-lg font-bold text-[#121212]">Order Summary</h2>
            {cart.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">Your cart is empty.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {cart.map(({ product, quantity }) => (
                  <li
                    key={product.id}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <span className="truncate text-slate-700">
                      {product.name} × {quantity}
                    </span>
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
          </div>
        </aside>
      </div>
    </div>
  );
}
