import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ModalProvider } from "@/context/ModalContext";
import { AppearanceProvider } from "@/context/AppearanceContext";
import { appearanceBootstrap } from "@/lib/appearance.mjs";
import "./theme.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "PBS Bisu",
  description: "Ecommerce Site for BISU",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: appearanceBootstrap }} /></head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <AppearanceProvider>
        <ModalProvider>
          {children}
        </ModalProvider>
        </AppearanceProvider>
      </body>
    </html>
  );
}
