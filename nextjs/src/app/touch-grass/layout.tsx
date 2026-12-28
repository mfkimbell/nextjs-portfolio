import type { Metadata, Viewport } from "next";

const words = { title: "Touch Grass", description: "Less screen time. More farm." };

export const metadata: Metadata = {
  metadataBase: new URL("https://touchgrass.mitchellkimbell.com"),
  ...words,
  alternates: { canonical: "/" },
  manifest: null,
  icons: { icon: "/touchgrass/icon.png", apple: "/touchgrass/icon.png" },
  openGraph: { ...words, url: "/", siteName: "Touch Grass", type: "website", images: [{ url: "/touchgrass/app-icon.png", width: 512, height: 512, alt: "Touch Grass app icon" }] },
  twitter: { card: "summary", ...words, images: ["/touchgrass/app-icon.png"] },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#C0D470" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh text-[#24381A] bg-[#C0D470] [image-rendering:pixelated]" style={{ backgroundImage: "url(/touchgrass/grass.png)", backgroundSize: "640px 480px" }}>
      {children}
    </div>
  );
}
