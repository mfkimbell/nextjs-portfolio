"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { DISPLAY, Logo } from "./shared";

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
    <main className="min-h-dvh bg-[radial-gradient(ellipse_at_top,#1b28ff,#060CE9_45%,#02055e)] flex flex-col items-center justify-center gap-10 p-6">
      <Logo />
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
          className={`${DISPLAY} text-center text-5xl font-bold tracking-[0.3em] py-3 bg-white text-black rounded placeholder:text-3xl placeholder:tracking-wider`}
        />
        <button
          className={`${DISPLAY} uppercase tracking-wider bg-[#E8B53D] text-black font-bold text-3xl py-3 rounded disabled:opacity-50`}
          disabled={code.length !== 4}
        >
          Join
        </button>
      </form>
      <button onClick={host} disabled={busy} className="underline text-white/70 disabled:opacity-50">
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
