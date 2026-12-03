"use client";

import { Receipt } from "../receipt.tsx";
import { receiptArtVariants } from "../receipt-art.tsx";

export const ReceiptPreview = ({ art }: { art?: string }) => (
  <Receipt
    filed={{
      art: receiptArtVariants.find((variant) => variant === art) ?? "fan",
      attachments: 1,
      filedAt: "Sep 19, 2026",
      id: "c4f19a2e",
      links: 2,
      name: "Shutter button",
      saved: { issueUrl: "", to: "github" },
    }}
  />
);
