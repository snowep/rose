import AppShell from "@/components/organisms/AppShell";
import { StartupInitializer } from "@/components/StartupInitializer/StartupInitializer";
import ThemeRegistry from "@/theme/ThemeRegistry";
import type { Metadata } from "next";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Rose",
  description: "Personal AI command center and agent ecosystem",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable} style={{ width: "100%", overflowX: "hidden" }}>
      <body className={inter.className} style={{ width: "100%", overflowX: "hidden" }}>
        <ThemeRegistry fontFamily={inter.style.fontFamily}>
          <AppShell>{children}</AppShell>
          <StartupInitializer />
        </ThemeRegistry>
      </body>
    </html>
  );
}
