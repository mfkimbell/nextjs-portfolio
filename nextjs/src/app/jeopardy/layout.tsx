import type { Metadata } from "next";
import { Libre_Baskerville, Oswald } from "next/font/google";

// Stand-ins for the show's faces: a tall condensed sans for categories and dollar values,
// and a bold serif (Korinna-like) for clue text.
const display = Oswald({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-jeo-display" });
const clue = Libre_Baskerville({ subsets: ["latin"], weight: ["700"], variable: "--font-jeo-clue" });

export const metadata: Metadata = { title: "Jeopardy!" };

// A screen left open across a deploy asks for script chunks the new build no longer has and
// crashes ("Application error"). Reload instead, at most once every 10 seconds. Inline so it
// runs before the app's own scripts, which are what fail.
const RELOAD_ON_STALE_CHUNK = `(() => {
  const stale = (m) => /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module/.test(String(m || ""));
  const reload = () => {
    const last = +sessionStorage.getItem("jeo-reload") || 0;
    if (Date.now() - last < 10000) return;
    sessionStorage.setItem("jeo-reload", String(Date.now()));
    location.reload();
  };
  addEventListener("error", (e) => stale(e.message || (e.error && e.error.name)) && reload(), true);
  addEventListener("unhandledrejection", (e) => stale(e.reason && (e.reason.name + " " + e.reason.message)) && reload());
})();`;

export default function JeopardyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${display.variable} ${clue.variable} jeo bg-black text-white min-h-dvh`}>
      <script dangerouslySetInnerHTML={{ __html: RELOAD_ON_STALE_CHUNK }} />
      {children}
    </div>
  );
}
