import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { cookies, headers } from "next/headers";
import { AppProvider } from "@/components/AppProvider";
import { Shell } from "@/components/Shell";
import { getDataset } from "@/lib/data";
import { TIME_ZONES } from "@/lib/football";
import "./globals.css";

export const dynamic = "force-dynamic";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font" });

const description = "Follow live scores, scorers, lineups, pre-match forecasts, team form and results across five European leagues.";

export const metadata: Metadata = {
  title: "FormXI · Live scores & football forecasts",
  description,
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: "FormXI · Live scores & football forecasts",
    siteName: "FormXI",
    description: "Follow live matches and compare team form and predictions across five European football leagues.",
    type: "website",
  },
};
export const viewport: Viewport = { themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0c1322" },
  ] };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await headers(); // per-request rendering, so Next can apply the CSP nonce
  const dataset = await getDataset();
  const stored = (await cookies()).get("theme")?.value;
  const theme = stored === "light" || stored === "dark" ? stored : undefined; // unset follows the system
  return (
    <html lang="en" className={archivo.variable} data-theme={theme} suppressHydrationWarning>
      <body>
        <AppProvider dataset={dataset} renderedAt={Date.now()} zones={TIME_ZONES.map(([id]) => id)}>
          <Shell>{children}</Shell>
        </AppProvider>
      </body>
    </html>
  );
}
