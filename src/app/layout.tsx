import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { SITE_NAME, siteUrl } from "@/lib/site";
import "./globals.css";

const head = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-head" });
const body = Figtree({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${SITE_NAME}: what's on in Boyertown, Gilbertsville & Pottstown`, template: `%s | ${SITE_NAME}` },
  description: "Events and things to do in Boyertown, Gilbertsville and Pottstown, PA. Filter by town, age, nap time, cost and real drive time.",
  openGraph: { siteName: SITE_NAME, type: "website", locale: "en_US" },
};
export const viewport: Viewport = { themeColor: "#1d5a48" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${head.variable} ${body.variable}`}><body>{children}</body></html>;
}
