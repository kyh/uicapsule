export interface Offering {
  features: { label: string; motif: string }[];
  id: string;
  summary: string;
  title: string;
}

export interface HelixCopy {
  address: string;
  cta: string;
  enter: { eyebrow: string; label: string };
  established: string;
  labTitle: string[];
  mission: string;
  offeringsLabel: string[];
  offerings: Offering[];
  place: string;
  practice: string[];
  protocol: string;
  question: string[];
  status: string;
}

export const defaultCopy: HelixCopy = {
  address:
    "Syntactic Genome Lab, Sector 7, Bio-District. Licensed by the International Genome Board. All modifications subject to ethics review.",
  cta: "Inquire now",
  enter: { eyebrow: "Access terminal", label: "Enter lab —" },
  established: "Est. 2024",
  labTitle: ["Syn", "tactic", "geno", "me", "lab —"],
  mission:
    "We operate at the intersection of computational biology and human design, engineering the future of the somatic form.",
  offerings: [
    {
      features: [
        { label: "Ocular pigment adjustment", motif: "GATTACAGATTACA" },
        { label: "Height projection modeling", motif: "TTTTAAAACCCCGGGG" },
        { label: "Metabolic efficiency tuning", motif: "CAGCAGCAGCAGCAG" },
      ],
      id: "01:00",
      summary: "Base pair editing for aesthetic & functional optimization.",
      title: "CRISPR sequencing",
    },
    {
      features: [
        { label: "Off-site cold storage", motif: "AAAAAAAAAAAA" },
        { label: "Secure genetic estate planning", motif: "GCGCGCGCGCGCGC" },
      ],
      id: "02:45",
      summary: "Long-term bio-archiving in zero-degradation environments.",
      title: "Chromosomal storage",
    },
  ],
  offeringsLabel: ["Offerings", "V. 2.0"],
  place: "San Francisco",
  practice: ["Human architecture", "& design bureau"],
  protocol: "SGL // Protocol 0.1",
  question: ["Ready", "to", "evolve?"],
  status: "Status: archiving...",
};
