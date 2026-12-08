import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ModalProvider } from "@/context/ModalContext";
import { AppearanceProvider } from "@/context/AppearanceContext";
import { appearanceBootstrap } from "@/lib/appearance.mjs";
import InstallAppPrompt from "@/components/install-app-prompt";
import Providers from "@/app/providers";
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
  applicationName: "PBS Bisu",
  appleWebApp: { capable: true, title: "PBS Bisu", statusBarStyle: "default" },
  icons: { icon: "/logo.png", apple: "/logo.png" },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: appearanceBootstrap }} /></head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Providers>
          <AppearanceProvider>
            <ModalProvider>
              <InstallAppPrompt />
              {children}
            </ModalProvider>
          </AppearanceProvider>
        </Providers>
      </body>
    </html>
  );
}
