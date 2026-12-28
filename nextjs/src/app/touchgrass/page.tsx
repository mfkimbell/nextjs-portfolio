"use client";
import { useCallback, useEffect, useState } from "react";

// Reports live in AWS. This page holds no secrets: AWS checks the password and hands back a pass that lasts 30 days.
const API = "https://wzlifuhl5zsurl4gwfijzwkso40icdlu.lambda-url.us-east-2.on.aws";
const PASS = "touchgrass-pass";

type Report = { id: string; text: string; device: string; at: number };
type Reports = { bugs: Report[]; ideas: Report[] };

const card = "bg-[#FBFAEC]/95 border-2 border-[#2F4A1E] rounded-xl";
const button = "rounded-lg border-2 border-[#2F4A1E] font-semibold px-4 py-2.5 disabled:opacity-50 cursor-pointer";

function when(at: number) {
  const ago = Date.now() / 1000 - at;
  if (ago < 60) return "just now";
  if (ago < 3600) return `${Math.floor(ago / 60)}m ago`;
  if (ago < 86400) return `${Math.floor(ago / 3600)}h ago`;
  return new Date(at * 1000).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function TouchGrassReports() {
  const [pass, setPass] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<Reports | null>(null);
  const [tab, setTab] = useState<keyof Reports>("bugs");
  const [password, setPassword] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const signOut = useCallback((why = "") => {
    localStorage.removeItem(PASS);
    setPass(null);
    setData(null);
    setNote(why);
  }, []);

  const load = useCallback(async (token: string) => {
    try {
      const r = await fetch(`${API}/reports`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.status === 401) return signOut("Please sign in again.");
      if (!r.ok) throw new Error();
      setData(await r.json());
      setNote("");
    } catch {
      setNote("Couldn’t load the reports. Trying again soon.");
    }
  }, [signOut]);

  useEffect(() => {
    setPass(localStorage.getItem(PASS));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!pass) return;
    load(pass);
    const timer = setInterval(() => document.visibilityState === "visible" && load(pass), 60000);
    return () => clearInterval(timer);
  }, [pass, load]);

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNote("");
    try {
      const r = await fetch(`${API}/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      if (r.ok) {
        const { token } = await r.json();
        localStorage.setItem(PASS, token);
        setPassword("");
        setPass(token);
      } else setNote(r.status === 401 ? "That password isn’t right." : r.status === 429 ? "Too many tries today. Please try again tomorrow." : "Something went wrong. Please try again.");
    } catch {
      setNote("Couldn’t connect. Please try again.");
    }
    setBusy(false);
  };

  const list = data?.[tab] ?? [];
  return (
    <main className="min-h-dvh text-[#24381A] bg-[#C0D470] px-4 py-8 [image-rendering:pixelated]" style={{ backgroundImage: "url(/touchgrass/grass.png)", backgroundSize: "640px 480px" }}>
      <div className="mx-auto w-full max-w-2xl flex flex-col gap-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/touchgrass/logo.png" alt="Touch Grass" width={220} height={138} className="self-center" />
        {ready && !pass && (
          <form onSubmit={signIn} className={`${card} p-5 flex flex-col gap-3 w-full max-w-sm self-center`}>
            <h1 className="text-xl font-bold">Bug reports and ideas</h1>
            <label htmlFor="password" className="text-sm">Password</label>
            <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-lg border-2 border-[#2F4A1E] bg-white px-3 py-2.5 text-base" />
            <button disabled={!password || busy} className={`${button} bg-[#2F4A1E] text-white`}>{busy ? "Signing in" : "Sign in"}</button>
            {note && <p role="alert" className="text-sm font-medium text-[#9B1C1C]">{note}</p>}
          </form>
        )}
        {pass && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {(["bugs", "ideas"] as const).map((t) => (
                <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className={`${button} ${tab === t ? "bg-[#2F4A1E] text-white" : "bg-[#FBFAEC]"}`}>
                  {t === "bugs" ? "Bugs" : "Ideas"}{data ? ` ${data[t].length}` : ""}
                </button>
              ))}
              <button onClick={() => signOut()} className={`${button} bg-[#FBFAEC] ml-auto`}>Sign out</button>
            </div>
            {note && <p role="alert" className={`${card} p-3 text-sm`}>{note}</p>}
            {!data && !note && <p className={`${card} p-5`}>Loading</p>}
            {data && !list.length && <p className={`${card} p-5`}>{tab === "bugs" ? "No bug reports yet." : "No ideas yet."}</p>}
            <ul className="flex flex-col gap-3">
              {list.map((r) => (
                <li key={r.id} className={`${card} p-4`}>
                  <p className="whitespace-pre-wrap break-words leading-relaxed">{r.text}</p>
                  <p className="mt-2 text-sm text-[#55653F]">{when(r.at)}{r.device && ` · ${r.device}`}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </main>
  );
}
