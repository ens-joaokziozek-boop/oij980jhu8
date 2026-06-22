import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "@fontsource/jetbrains-mono/700.css";
import "./globals.css";
import { ThemeEffect } from "@/components/layout/ThemeEffect";

export const metadata: Metadata = {
  title: "Comanda — Cardápio digital",
  description: "Cardápio digital para restaurantes, otimizado para tablets de mesa.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="font-body antialiased">
        <ThemeEffect />
        {children}
      </body>
    </html>
  );
}
