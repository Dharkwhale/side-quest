import type { Metadata, Viewport } from "next";
import { Baloo_2 } from "next/font/google";
import { DevMenuSlot } from "@/components/dev/DevMenuSlot";
import { APP_NAME, THEME_COLOR } from "@/lib/tokens";
import { Providers } from "./providers";
import "./globals.css";

const baloo = Baloo_2({
  variable: "--font-baloo",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  fallback: ["Trebuchet MS", "Arial Rounded MT Bold", "system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  applicationName: APP_NAME,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLOR.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLOR.dark },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={baloo.variable}>
      <body>
        <Providers>
          {children}
          <DevMenuSlot />
        </Providers>
      </body>
    </html>
  );
}
