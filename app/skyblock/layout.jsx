import "./skyblock.css";

// Geldt voor /skyblock: net als de andere zijprojecten alleen via de link, niet in zoekmachines
// (noindex hier en een X-Robots-Tag-header in next.config.js), en niet in de sitemap.
export const metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false },
  },
  alternates: { canonical: null },
};

export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f4" },
    { media: "(prefers-color-scheme: dark)", color: "#1b1a1e" },
  ],
  colorScheme: "light dark",
};

export default function SkyblockLayout({ children }) {
  return <div className="sb">{children}</div>;
}
