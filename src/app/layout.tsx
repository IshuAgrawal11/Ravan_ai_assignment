import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/Header";
import { CartDrawer } from "@/components/CartDrawer";
import { CompareDrawer } from "@/components/CompareDrawer";
import { ProductDetailModal } from "@/components/ProductDetailModal";
import { VoiceAgentWidget } from "@/components/VoiceAgentWidget";

export const metadata: Metadata = {
  title: "Ecity UAE — Electronics Storefront Demo",
  description:
    "Shop smartphones, laptops, smart TVs, audio, smartwatches, and tablets in AED across the UAE.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <Header />
        <main>{children}</main>
        <CartDrawer />
        <CompareDrawer />
        <ProductDetailModal />
        <VoiceAgentWidget />
      </body>
    </html>
  );
}
