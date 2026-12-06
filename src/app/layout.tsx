import AppShell from "@/components/organisms/AppShell";
import { StartupInitializer } from "@/components/StartupInitializer/StartupInitializer";
import ThemeRegistry from "@/theme/ThemeRegistry";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rose",
  description: "Personal AI command center and agent ecosystem",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ThemeRegistry>
          <AppShell>{children}</AppShell>
          <StartupInitializer />
        </ThemeRegistry>
      </body>
    </html>
  );
}
