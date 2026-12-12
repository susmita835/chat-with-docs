import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "DocChat – ask your documents, with receipts",
  description: "Private, cited answers from your own documents.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">{children}</body>
    </html>
  );
}
