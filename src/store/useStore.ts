"use client";

import { create } from "zustand";
import type {
  CardDraft,
  CartItem,
  Category,
  DeliveryInfo,
  PaymentMethod,
  Product,
} from "@/types/product";

const EMPTY_CARD_DRAFT: CardDraft = {
  nameOnCard: "",
  cardNumber: "",
  expiry: "",
  cvv: "",
};

interface StoreState {
  cart: CartItem[];
  comparisonIds: string[];
  deliveryInfo: DeliveryInfo;
  paymentMethod: PaymentMethod;
  paymentMethodSelected: boolean;
  cardDraft: CardDraft;
  lastOrderId: string | null;
  lastOrderTotalAed: number | null;
  selectedCategory: Category | "All";
  searchQuery: string;
  isCartOpen: boolean;
  isCompareOpen: boolean;
  selectedProductId: string | null;

  setSelectedCategory: (category: Category | "All") => void;
  setSearchQuery: (query: string) => void;
  setCartOpen: (open: boolean) => void;
  setCompareOpen: (open: boolean) => void;
  setSelectedProductId: (id: string | null) => void;

  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;

  toggleCompare: (productId: string) => void;
  setComparisonIds: (ids: string[]) => void;
  clearComparison: () => void;

  setDeliveryInfo: (info: Partial<DeliveryInfo>) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  setCardDraft: (draft: Partial<CardDraft>) => void;
  resetCardDraft: () => void;
  setLastOrder: (orderId: string | null, totalAed: number | null) => void;
}

export const useStore = create<StoreState>((set) => ({
  cart: [],
  comparisonIds: [],
  deliveryInfo: {
    fullName: "",
    mobile: "+971 ",
    emirate: "Dubai",
    streetAddress: "",
    building: "",
    paymentMethod: "COD",
  },
  paymentMethod: "COD",
  paymentMethodSelected: false,
  cardDraft: { ...EMPTY_CARD_DRAFT },
  lastOrderId: null,
  lastOrderTotalAed: null,
  selectedCategory: "All",
  searchQuery: "",
  isCartOpen: false,
  isCompareOpen: false,
  selectedProductId: null,

  setSelectedCategory: (selectedCategory) => set({ selectedCategory }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setCartOpen: (isCartOpen) => set({ isCartOpen }),
  setCompareOpen: (isCompareOpen) => set({ isCompareOpen }),
  setSelectedProductId: (selectedProductId) => set({ selectedProductId }),

  addToCart: (product, quantity = 1) =>
    set((state) => {
      if (quantity <= 0) return state;
      const existing = state.cart.find((item) => item.product.id === product.id);
      if (existing) {
        return {
          cart: state.cart.map((item) =>
            item.product.id === product.id
              ? { ...item, quantity: item.quantity + quantity }
              : item
          ),
        };
      }
      return { cart: [...state.cart, { product, quantity }] };
    }),

  removeFromCart: (productId) =>
    set((state) => ({
      cart: state.cart.filter((item) => item.product.id !== productId),
    })),

  updateQuantity: (productId, quantity) =>
    set((state) => {
      if (quantity <= 0) {
        return {
          cart: state.cart.filter((item) => item.product.id !== productId),
        };
      }
      return {
        cart: state.cart.map((item) =>
          item.product.id === productId ? { ...item, quantity } : item
        ),
      };
    }),

  clearCart: () => set({ cart: [] }),

  toggleCompare: (productId) =>
    set((state) => {
      const exists = state.comparisonIds.includes(productId);
      if (exists) {
        return {
          comparisonIds: state.comparisonIds.filter((id) => id !== productId),
        };
      }
      if (state.comparisonIds.length >= 3) {
        return state;
      }
      return { comparisonIds: [...state.comparisonIds, productId] };
    }),

  setComparisonIds: (ids) => set({ comparisonIds: ids.slice(0, 3) }),
  clearComparison: () => set({ comparisonIds: [] }),

  setDeliveryInfo: (info) =>
    set((state) => ({
      deliveryInfo: { ...state.deliveryInfo, ...info },
    })),

  setPaymentMethod: (paymentMethod) =>
    set((state) => ({
      paymentMethod,
      paymentMethodSelected: true,
      deliveryInfo: { ...state.deliveryInfo, paymentMethod },
    })),

  setCardDraft: (draft) =>
    set((state) => ({
      cardDraft: { ...state.cardDraft, ...draft },
    })),

  resetCardDraft: () =>
    set({
      cardDraft: { ...EMPTY_CARD_DRAFT },
      paymentMethodSelected: false,
    }),

  setLastOrder: (lastOrderId, lastOrderTotalAed) =>
    set({ lastOrderId, lastOrderTotalAed }),
}));
