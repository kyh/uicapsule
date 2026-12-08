"use client";

import { useEffect } from "react";

import "./styles/globals.css";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  retry: () => void;
}

const GlobalError = ({ error, retry }: GlobalErrorProps) => {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="bg-background text-foreground font-sans antialiased">
        <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-8 text-center">
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold">Something went wrong</h1>
            <p className="text-muted-foreground">The application failed to load.</p>
          </div>
          <button
            type="button"
            onClick={retry}
            className="inline-flex h-9 items-center rounded-full bg-primary text-primary-foreground hover:bg-primary/80 px-4 text-sm font-medium transition-colors"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
};

export default GlobalError;
