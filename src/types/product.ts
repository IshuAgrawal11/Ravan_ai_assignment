import { z } from "zod";

export const CATEGORIES = [
  "Smartphones",
  "Laptops",
  "Smart TVs",
  "Audio",
  "Smartwatches",
  "Tablets",
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface ProductSpecs {
  ram: string;
  storage: string;
  display: string;
  battery: string;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: Category;
  priceAed: number;
  rating: number;
  inStock: boolean;
  specs: ProductSpecs;
  image: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export const UAE_EMIRATES = [
  "Dubai",
  "Abu Dhabi",
  "Sharjah",
  "Ajman",
  "Umm Al Quwain",
  "Ras Al Khaimah",
  "Fujairah",
] as const;

export const PAYMENT_METHODS = ["COD", "CARD", "APPLE_PAY", "TABBY"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  COD: "Cash on Delivery",
  CARD: "Credit / Debit Card",
  APPLE_PAY: "Apple Pay",
  TABBY: "Tabby / Tamara (0% Installments)",
};

export interface CardDraft {
  nameOnCard: string;
  cardNumber: string;
  expiry: string;
  cvv: string;
}

export const deliveryInfoSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name is too long"),
  mobile: z
    .string()
    .trim()
    .regex(
      /^\+971\s?5[024568]\s?\d{3}\s?\d{4}$/,
      "Enter a valid UAE mobile number (e.g. +971 50 123 4567)"
    ),
  emirate: z.enum(UAE_EMIRATES, {
    message: "Please select a valid UAE Emirate",
  }),
  streetAddress: z
    .string()
    .trim()
    .min(5, "Street address must be at least 5 characters")
    .max(200, "Street address is too long"),
  building: z
    .string()
    .trim()
    .min(1, "Building / apartment is required")
    .max(100, "Building / apartment is too long"),
  paymentMethod: z.enum(PAYMENT_METHODS).default("COD"),
});

export type DeliveryInfo = z.infer<typeof deliveryInfoSchema>;
