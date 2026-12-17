import type { Metadata } from "next";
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

export const metadata: Metadata = {
  title: "TokenTrim — LLM Cost Optimizer by Meterline",
  description:
    "Calculate how much you can save on OpenAI, Anthropic, Google, Mistral, DeepSeek, and open-weight LLMs with deterministic model downgrade, prompt caching, batching, and routing math.",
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
