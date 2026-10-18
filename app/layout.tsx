import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";

import AppSidebar from "@/components/utlis/app-sidebar";
import "./globals.css";
import { ThemeProvider } from "@/components/utlis/theme-provider";
import { TRPCReactProvider } from "@/trpc/client";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "My AI",
  description: "Your intelligent AI assistant",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full font-sans bg-background text-foreground">
  <ThemeProvider
    attribute="class"
    defaultTheme="system"
    enableSystem
    disableTransitionOnChange
  >
    <Toaster position="top-right" />
        <TRPCReactProvider>

    <AppSidebar />

    <div className="min-h-screen pl-0 md:pl-16">
      {children}
    </div>
        </TRPCReactProvider>
  </ThemeProvider>
</body>
    </html>
  );
}