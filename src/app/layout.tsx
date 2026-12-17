import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jetbrains-mono",
});

function resolveMetadataBase(): URL {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  try {
    return new URL(raw && raw.length > 0 ? raw : "http://localhost:3000");
  } catch {
    return new URL("http://localhost:3000");
  }
}

export const viewport: Viewport = {
  themeColor: "#09090B",
};

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: "TokenTrim — LLM Cost Optimizer by Meterline",
  description:
    "Calculate how much you can save on OpenAI, Anthropic, Google, Mistral, DeepSeek, and open-weight LLMs with deterministic model downgrade, prompt caching, batching, and routing math.",
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
  openGraph: {
    title: "TokenTrim — LLM Cost Optimizer by Meterline",
    description:
      "Cut your LLM bill without cutting quality. Free deterministic cost optimizer across 6 providers and 19 models.",
    type: "website",
    siteName: "TokenTrim by Meterline",
  },
  twitter: {
    card: "summary_large_image",
    title: "TokenTrim — LLM Cost Optimizer by Meterline",
    description:
      "Cut your LLM bill without cutting quality. Free deterministic cost optimizer across 6 providers and 19 models.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#09090B] font-sans text-slate-50 antialiased">
        {children}
      </body>
    </html>
  );
}
