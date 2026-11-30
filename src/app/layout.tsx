import type { Metadata, Viewport } from "next";
import { Inter, Inter_Tight, JetBrains_Mono } from "next/font/google";
import Script from "next/script";
import { KeepCurrent } from "@/components/keep-current";
import { Pwa } from "@/components/pwa";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap", weight: ["400", "500"] });
const interTight = Inter_Tight({ subsets: ["latin"], variable: "--font-inter-tight", display: "swap", weight: ["600", "700"] });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap", weight: ["500"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.BETTER_AUTH_URL || "http://localhost:3000"),
  title: { default: "FameX", template: "%s | FameX" },
  description: "Order followers, likes, and views. You see the charge before you pay.",
  applicationName: "FameX",
  appleWebApp: { capable: true, title: "FameX", statusBarStyle: "black-translucent" },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "FameX",
    description: "Order followers, likes, and views. You see the charge before you pay.",
    siteName: "FameX",
    type: "website",
    images: [{ url: "/icon-512.png", width: 512, height: 512, alt: "FameX" }],
  },
  twitter: {
    card: "summary",
    title: "FameX",
    description: "Order followers, likes, and views. You see the charge before you pay.",
    images: ["/icon-512.png"],
  },
  robots: { index: true, follow: true },
};

const themeScript = `try{var stored=localStorage.getItem("theme");var media=matchMedia("(prefers-color-scheme: light)");function system(){return media.matches?"light":"dark"}function paint(value){document.documentElement.setAttribute("data-theme",value);document.documentElement.style.colorScheme=value;var color=value==="light"?"#ffffff":"#0a0a0a";var nodes=document.querySelectorAll('meta[name="theme-color"]');if(!nodes.length){var meta=document.createElement("meta");meta.name="theme-color";meta.content=color;document.head.appendChild(meta)}else{nodes.forEach(function(node){node.removeAttribute("media");node.setAttribute("content",color)})}}function apply(){var choice=localStorage.getItem("theme");paint(choice==="light"||choice==="dark"?choice:system())}apply();if(stored!=="light"&&stored!=="dark"){media.addEventListener("change",apply)}}catch(e){}`;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" data-theme="dark" className={`${inter.variable} ${interTight.variable} ${mono.variable} h-full`} suppressHydrationWarning>
      <body>
        <Script id="theme" strategy="beforeInteractive">
          {themeScript}
        </Script>
        <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-ink">
          Skip to content
        </a>
        {children}
        <KeepCurrent />
        <Pwa />
      </body>
    </html>
  );
}
