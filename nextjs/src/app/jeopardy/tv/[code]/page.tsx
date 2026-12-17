"use client";
import { use } from "react";
import { Podiums, ScoreFlash, useScoreFlash } from "../../podium";
import { Board, ClueCard, useGame } from "../../shared";

/** Read-only display for the shared screen. Never receives answers until they're revealed. */
export default function TvPage({ params }: { params: Promise<{ code: string }> }) {
  const code = use(params).code.toUpperCase();
  const { snap, error } = useGame(code);
  const flash = useScoreFlash(snap);
  if (!snap) return <main className="min-h-dvh bg-black text-white p-8 text-2xl">{error ?? "Loading…"}</main>;
  const s = snap.state;
  const winnerTeam = s.teams.find((t) => t.id === s.winner?.teamId);

  return (
    <main className="min-h-dvh bg-black text-white flex flex-col gap-4 p-4">
      {s.phase === "setup" ? (
        <section className="flex-1 flex flex-col items-center justify-center gap-6 text-center">
          <h1 className="text-6xl lg:text-8xl font-black text-[#FFCC00] uppercase" style={{ textShadow: "5px 5px 0 #060CE9" }}>
            Jeopardy!
          </h1>
          <div className="text-3xl lg:text-5xl font-bold">
            Join at <span className="text-[#FFCC00]">{location.host}/jeopardy</span>
          </div>
          <div className="text-5xl lg:text-8xl font-black tracking-[0.3em]">{code}</div>
        </section>
      ) : s.phase === "board" ? (
        <Board state={s} />
      ) : (
        <>
          <ClueCard state={s} />
          <div className="text-center text-3xl lg:text-5xl font-black h-14">
            {s.phase === "open" &&
              (snap.buzzed ? <span className="text-[#FFCC00]">BUZZED!</span> : <span className="text-red-500 animate-pulse">BUZZ IN!</span>)}
            {s.phase === "judging" && s.winner && (
              <span className="text-[#FFCC00]">
                {s.winner.name} · {winnerTeam?.name}
              </span>
            )}
          </div>
        </>
      )}
      <Podiums code={code} state={s} players={snap.players} />
      <ScoreFlash code={code} event={flash} snap={snap} />
    </main>
  );
}
