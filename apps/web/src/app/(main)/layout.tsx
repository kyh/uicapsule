import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { GlobalAlertDialog } from "@repo/ui/components/alert-dialog";
import { Toaster } from "@repo/ui/components/toast";
import { TooltipProvider } from "@repo/ui/components/tooltip";

import { MotionProvider } from "#/components/motion-provider.tsx";
import { PageDraw } from "#/components/page-draw/page-draw.tsx";
import { ThemeProvider } from "#/components/theme-provider.tsx";
import { ogImage } from "#/lib/references/social-video.ts";
import { siteConfig } from "#/lib/site-config.ts";
import { ORPCReactProvider } from "#/orpc/react.tsx";

import "../styles/globals.css";

const monoFont = localFont({
  src: "../styles/mono.woff2",
  variable: "--font-mono",
});

export const metadata: Metadata = {
  appleWebApp: { capable: true, title: siteConfig.shortName },
  applicationName: siteConfig.name,
  authors: [{ name: siteConfig.author.name, url: siteConfig.author.url }],
  category: "technology",
  creator: siteConfig.author.name,
  description: siteConfig.description,
  icons: [
    {
      rel: "icon",
      sizes: "96x96",
      type: "image/png",
      url: `${siteConfig.url}/favicon/favicon-96x96.png`,
    },
    {
      rel: "icon",
      type: "image/svg+xml",
      url: `${siteConfig.url}/favicon/favicon.svg`,
    },
    {
      rel: "shortcut icon",
      url: `${siteConfig.url}/favicon/favicon.ico`,
    },
    {
      rel: "apple-touch-icon",
      sizes: "180x180",
      url: `${siteConfig.url}/favicon/apple-touch-icon.png`,
    },
  ],
  keywords: [
    "AI agents",
    "design skills",
    "MCP server",
    "React components",
    "UI components",
    "shadcn registry",
    "Tailwind CSS",
    "interaction design",
    "motion design",
    "open source",
  ],
  metadataBase: new URL(siteConfig.url),
  openGraph: {
    description: siteConfig.description,
    images: [ogImage],
    locale: "en-US",
    siteName: siteConfig.name,
    title: siteConfig.name,
    type: "website",
  },
  publisher: siteConfig.name,
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  twitter: {
    card: "summary_large_image",
    creator: siteConfig.twitter,
    description: siteConfig.description,
    images: [ogImage],
    title: siteConfig.name,
  },
};

export const viewport: Viewport = {
  interactiveWidget: "resizes-content",
  themeColor: [
    { color: "#fafafa", media: "(prefers-color-scheme: light)" },
    { color: "#191919", media: "(prefers-color-scheme: dark)" },
  ],
};

const RootLayout = (props: LayoutProps<"/">) => (
  <html lang="en" className={monoFont.variable} suppressHydrationWarning>
    <body className="bg-background text-foreground relative font-sans antialiased select-none">
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <MotionProvider>
          <TooltipProvider>
            <ORPCReactProvider>
              <PageDraw>{props.children}</PageDraw>
            </ORPCReactProvider>
            <Toaster />
            <GlobalAlertDialog />
          </TooltipProvider>
        </MotionProvider>
      </ThemeProvider>
      <Analytics />
    </body>
  </html>
);

export default RootLayout;
