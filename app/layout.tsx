import type { Metadata } from "next";
import Script from "next/script";
import { JetBrains_Mono, Silkscreen } from "next/font/google";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { LanguageProvider } from "@/components/LanguageProvider";
import { SkipLink } from "@/components/SkipLink";
import { DotField } from "@/components/DotField";
import { PixelProvider } from "@/components/pixel/PixelProvider";
import { SecretsProvider } from "@/components/Secrets";
import { PROFILE } from "@/lib/content";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

// Fonte pixel única do site. O canvas dos agentes usa a mesma família para
// montar o texto a partir dos pixels reais dos glifos.
const silkscreen = Silkscreen({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-pixel",
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});

// Fonte de leitura: corpo de texto longo (casos, terminal, cards), em caixa normal.
const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-read",
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});

const title = `${PROFILE.name} · Engenharia de IA`;
const description =
  "Engenheiro de IA. Construo sistemas com LLMs e agentes sobre dados reais de negócio, em produção. Entre eles, um portal de BI com 17 painéis e um copiloto de IA sobre dados de CRM.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: title, template: "%s" },
  description,
  authors: [{ name: PROFILE.name, url: PROFILE.github }],
  alternates: { canonical: "/" },
  openGraph: {
    title,
    description,
    type: "website",
    locale: "pt_BR",
    alternateLocale: "en_US",
    url: SITE_URL,
    siteName: SITE_NAME,
  },
  twitter: { card: "summary_large_image", title, description },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="pt-BR"
      className={`${silkscreen.variable} ${jetbrains.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-bg font-pixel text-fg">
        <Script id="lang-init" strategy="beforeInteractive">
          {`(function(){document.documentElement.classList.add("js");try{var l=localStorage.getItem("lang");if(l==="en"||l==="pt"){document.documentElement.lang=l==="pt"?"pt-BR":"en";document.documentElement.dataset.lang=l}}catch(e){}})();`}
        </Script>
        <DotField />
        <LanguageProvider>
          <PixelProvider>
            <SecretsProvider>
              <SkipLink />
              <Nav />
              <main id="content">{children}</main>
              <Footer />
            </SecretsProvider>
          </PixelProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
