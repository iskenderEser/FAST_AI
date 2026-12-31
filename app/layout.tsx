import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#08214d",
};

export const metadata: Metadata = {
  title: "FAST-AI",
  description: "Tanıtımın Verimliliğini Destekler",
  manifest: "/fast/manifest.json",
  appleWebApp: {
    capable: true,
    title: "FAST-AI",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/fast/fast_favicon.svg",
    apple: "/fast/fast_favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="tr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
