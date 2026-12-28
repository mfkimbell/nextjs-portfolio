import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Touch Grass reports",
  description: "Bug reports and ideas",
  robots: { index: false, follow: false },
  icons: { icon: "/touchgrass/icon.png", apple: "/touchgrass/icon.png" },
  openGraph: { title: "Touch Grass reports", description: "Bug reports and ideas", images: [] },
  twitter: { card: "summary", title: "Touch Grass reports", description: "Bug reports and ideas", images: [] },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#C0D470" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
