import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CreateMyResume",
  description: "Tailor an uploaded CV to a target job vacancy and export a PDF."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
