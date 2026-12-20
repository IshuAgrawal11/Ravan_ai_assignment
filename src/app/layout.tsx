import type { Metadata } from "next";
import { Assistant, Montserrat } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CartDrawer } from "@/components/CartDrawer";
import { CompareDrawer } from "@/components/CompareDrawer";
import { ProductDetailModal } from "@/components/ProductDetailModal";
import { VoiceAgentWidget } from "@/components/VoiceAgentWidget";

const assistant = Assistant({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-assistant",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-montserrat",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Ecity Electronics #1 Electronics Destination in UAE",
  description:
    "Shop smartphones, laptops, smart TVs, audio, smartwatches, and tablets in AED across the UAE with Free Shipping over AED 200.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${assistant.variable} ${montserrat.variable}`}>
      <body className="flex min-h-screen flex-col bg-[#f3f3f3] text-[#121212] antialiased">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
        <CartDrawer />
        <CompareDrawer />
        <ProductDetailModal />
        <VoiceAgentWidget />
      </body>
    </html>
  );
}
