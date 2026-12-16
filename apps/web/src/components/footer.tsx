import type { ReactNode } from "react";
import Link from "next/link";
import { Button } from "@repo/ui/components/button";

import { FooterLink } from "#/components/footer-link.tsx";
import { FooterMark } from "#/components/footer-mark.tsx";
import { RequestFooterLink } from "#/components/request-footer-link.tsx";

const FooterIcon = ({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: ReactNode;
}) => (
  <Button
    variant="ghost"
    size="icon"
    className="h-16 w-full rounded-none border-l lg:w-16"
    render={<Link href={href} target="_blank" />}
    nativeButton={false}
    aria-label={label}
  >
    {children}
  </Button>
);

export const Footer = ({ className }: { className?: string }) => (
  <footer className={className}>
    <div className="text-muted-foreground flex flex-col items-center justify-center rule-t rule-b gap-5 pt-5 lg:h-16 lg:flex-row lg:pt-0">
      <p className="text-sm whitespace-nowrap lg:px-6">©2026 Kaiyu Hsu</p>
      <div className="flex flex-wrap justify-center px-6 lg:w-full">
        <FooterLink href="/about">About</FooterLink>
        <FooterLink href="/install">Install</FooterLink>
        <RequestFooterLink />
      </div>
      <div className="grid w-full grid-cols-2 border-t lg:flex lg:w-auto lg:border-t-0">
        <FooterIcon href="https://github.com/kyh/uicapsule" label="GitHub">
          <svg width="20" height="20" viewBox="0 0 32 32">
            <path
              className="fill-current"
              d="M16.003,0C7.17,0,0.008,7.162,0.008,15.997  c0,7.067,4.582,13.063,10.94,15.179c0.8,0.146,1.052-0.328,1.052-0.752c0-0.38,0.008-1.442,0-2.777  c-4.449,0.967-5.371-2.107-5.371-2.107c-0.727-1.848-1.775-2.34-1.775-2.34c-1.452-0.992,0.109-0.973,0.109-0.973  c1.605,0.113,2.451,1.649,2.451,1.649c1.427,2.443,3.743,1.737,4.654,1.329c0.146-1.034,0.56-1.739,1.017-2.139  c-3.552-0.404-7.286-1.776-7.286-7.906c0-1.747,0.623-3.174,1.646-4.292C7.28,10.464,6.73,8.837,7.602,6.634  c0,0,1.343-0.43,4.398,1.641c1.276-0.355,2.645-0.532,4.005-0.538c1.359,0.006,2.727,0.183,4.005,0.538  c3.055-2.07,4.396-1.641,4.396-1.641c0.872,2.203,0.323,3.83,0.159,4.234c1.023,1.118,1.644,2.545,1.644,4.292  c0,6.146-3.74,7.498-7.304,7.893C19.479,23.548,20,24.508,20,26c0,2,0,3.902,0,4.428c0,0.428,0.258,0.901,1.07,0.746  C27.422,29.055,32,23.062,32,15.997C32,7.162,24.838,0,16.003,0z"
            />
          </svg>
        </FooterIcon>
        <FooterIcon href="https://x.com/kaiyuhsu" label="X">
          <svg width="16" height="16" viewBox="0 0 24 24">
            <path
              className="fill-current"
              d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
            />
          </svg>
        </FooterIcon>
      </div>
    </div>
    <FooterMark />
  </footer>
);
