import type { Metadata } from "next";
import { Libre_Baskerville, Oswald } from "next/font/google";

// Stand-ins for the show's faces: a tall condensed sans for categories and dollar values,
// and a bold serif (Korinna-like) for clue text.
const display = Oswald({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-jeo-display" });
const clue = Libre_Baskerville({ subsets: ["latin"], weight: ["700"], variable: "--font-jeo-clue" });

export const metadata: Metadata = { title: "Jeopardy!" };

export default function JeopardyLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${display.variable} ${clue.variable} jeo bg-black text-white min-h-dvh`}>{children}</div>;
}
