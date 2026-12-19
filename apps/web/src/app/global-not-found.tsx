import type { Viewport } from "next";

import { NotFoundMessage } from "#/components/not-found-message.tsx";
import { PageDraw } from "#/components/page-draw/page-draw.tsx";
import { ThemeProvider } from "#/components/theme-provider.tsx";

import "./styles/globals.css";

export const viewport: Viewport = { interactiveWidget: "resizes-content" };

const GlobalNotFound = () => (
  <html lang="en" suppressHydrationWarning>
    <body className="bg-background text-foreground font-sans antialiased">
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <PageDraw>
          <NotFoundMessage />
        </PageDraw>
      </ThemeProvider>
    </body>
  </html>
);

export default GlobalNotFound;
