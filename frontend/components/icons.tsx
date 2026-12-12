import React from "react";

type P = { className?: string };
const base = (p: P) => ({ className: p.className, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, viewBox: "0 0 24 24" });

export const Logo = ({ className }: P) => (
  <svg viewBox="0 0 40 40" className={className}>
    <defs>
      <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#0d9488" />
        <stop offset="1" stopColor="#f59e0b" />
      </linearGradient>
    </defs>
    <rect width="40" height="40" rx="11" fill="url(#lg)" />
    <path d="M12 13h16M12 19h16M12 25h9" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="28" cy="26" r="3.2" fill="#fff" />
  </svg>
);
export const ShieldIcon = (p: P) => (<svg {...base(p)}><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" /><path d="M9 12l2 2 4-4" /></svg>);
export const QuoteIcon = (p: P) => (<svg {...base(p)}><path d="M7 7h4v5H7zM14 7h4v5h-4z" /><path d="M9 12c0 3-1 4-3 5M16 12c0 3-1 4-3 5" /></svg>);
export const TrashIcon = (p: P) => (<svg {...base(p)}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>);
export const UploadIcon = (p: P) => (<svg {...base(p)}><path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4" /></svg>);
export const FileIcon = (p: P) => (<svg {...base(p)}><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5z" /><path d="M14 3v5h5" /></svg>);
export const SendIcon = (p: P) => (<svg {...base(p)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
export const WarnIcon = (p: P) => (<svg {...base(p)}><path d="M12 4l9 16H3L12 4z" /><path d="M12 10v4M12 17h.01" /></svg>);
export const LogoutIcon = (p: P) => (<svg {...base(p)}><path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9" /></svg>);
export const SparkIcon = (p: P) => (<svg {...base(p)}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18" /></svg>);
