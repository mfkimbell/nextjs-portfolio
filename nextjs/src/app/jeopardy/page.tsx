"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function Landing() {
  const router = useRouter();
  const [code, setCode] = useState(useSearchParams().get("code")?.toUpperCase().slice(0, 4) ?? "");
  const [busy, setBusy] = useState(false);

  const host = async () => {
    setBusy(true);
    const { code, hostKey } = await fetch("/api/jeopardy", { method: "POST" }).then((r) => r.json());
    localStorage.setItem(`jeopardy-host-${code}`, hostKey);
    router.push(`/jeopardy/host/${code}`);
  };

  return (
    <main className="min-h-dvh bg-[#060CE9] text-white flex flex-col items-center justify-center gap-8 p-6">
      <h1 className="text-5xl sm:text-7xl font-black text-[#FFCC00] uppercase" style={{ textShadow: "4px 4px 0 #000" }}>
        Jeopardy!
      </h1>
      <form
        className="flex flex-col gap-3 w-full max-w-xs"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 4) router.push(`/jeopardy/play/${code}`);
        }}
      >
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))}
          placeholder="ROOM CODE"
          autoCapitalize="characters"
          autoComplete="off"
          className="text-center text-4xl font-black tracking-[0.3em] py-3 bg-white text-black rounded"
        />
        <button className="bg-[#FFCC00] text-black font-black text-2xl py-3 rounded disabled:opacity-50" disabled={code.length !== 4}>
          JOIN
        </button>
      </form>
      <button onClick={host} disabled={busy} className="underline text-white/80 disabled:opacity-50">
        {busy ? "Creating…" : "Host a new game"}
      </button>
    </main>
  );
}

export default function JeopardyLanding() {
  return (
    <Suspense>
      <Landing />
    </Suspense>
  );
}
