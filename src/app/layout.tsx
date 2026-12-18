import AppShell from "@/components/organisms/AppShell";
import { StartupInitializer } from "@/components/StartupInitializer/StartupInitializer";
import "@/styles/globals.css";
import ThemeRegistry from "@/theme/ThemeRegistry";
import type { Metadata } from "next";
import { Fraunces, Inter, JetBrains_Mono } from "next/font/google";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const fontVariables = [fraunces.variable, inter.variable, jetBrainsMono.variable].join(" ");

export const metadata: Metadata = {
  title: "Rose",
  description: "Personal AI command center and agent ecosystem",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body className={inter.className}>
        <ThemeRegistry>
          <AppShell>{children}</AppShell>
          <StartupInitializer />
        </ThemeRegistry>
      </body>
    </html>
  );
}
