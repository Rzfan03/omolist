import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const omoFont = localFont({
  src: "./fonts/inter-variable-latin.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  variable: "--font-omo",
});

export const metadata: Metadata = {
  title: "OMO",
  description: "Local-first music player with a glass interface and cover-driven ambient color.",
  applicationName: "OMO",
  icons: {
    icon: [{ url: "/brand/omo-app-icon.png", type: "image/png", sizes: "512x512" }],
    apple: [{ url: "/brand/omo-app-icon-180.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#070707",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning className={omoFont.variable}>
      <body>{children}</body>
    </html>
  );
}
