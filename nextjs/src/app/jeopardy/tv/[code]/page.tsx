"use client";
import { use } from "react";
import { useSoundEffects, useThinkMusic } from "../../music";
import { Podiums, ScoreFlash, useScoreFlash } from "../../podium";
import { Board, ClueCard, DISPLAY, GOLD, hardShadow, Logo, useGame } from "../../shared";

/** Read-only display for the shared screen. Never receives answers until they're revealed. */
export default function TvPage({ params }: { params: Promise<{ code: string }> }) {
  const code = use(params).code.toUpperCase();
  const { snap, error } = useGame(code);
  const flash = useScoreFlash(snap);
  // Plays while buzzers are live; stops the moment anyone buzzes.
  const music = useThinkMusic(snap?.state.phase === "open" && !snap.buzzed);
  useSoundEffects(snap);
  if (!snap) return <main className="h-dvh p-8 text-2xl">{error ?? "Loading…"}</main>;
  const s = snap.state;
  const winnerTeam = s.teams.find((t) => t.id === s.winner?.teamId);
  const buzzedIn = s.phase === "judging" && s.winner;

  return (
    <main className="h-dvh flex flex-col gap-3 p-3 overflow-hidden">
      {s.phase === "setup" ? (
        <section className="flex-1 flex flex-col items-center justify-center gap-8 text-center">
          <Logo />
          <div className={`${DISPLAY} text-3xl lg:text-5xl uppercase tracking-wide`}>
            Join at <span className={GOLD}>{location.host}/jeopardy</span>
          </div>
          <div className={`${DISPLAY} ${GOLD} text-7xl lg:text-9xl font-bold tracking-[0.25em]`} style={hardShadow(5)}>
            {code}
          </div>
        </section>
      ) : s.phase === "board" ? (
        <Board state={s} />
      ) : (
        <div className="flex-1 min-h-0 flex flex-col">
          <ClueCard state={s} />
          <div
            className={`${DISPLAY} h-16 lg:h-20 shrink-0 flex items-center justify-center uppercase font-bold tracking-wider text-3xl lg:text-5xl transition-colors ${buzzedIn || snap.buzzed ? "bg-[#E8B53D] text-black" : "text-white/0"}`}
          >
            {buzzedIn ? `${s.winner!.name} — ${winnerTeam?.name}` : snap.buzzed ? "Buzzed in!" : "·"}
          </div>
        </div>
      )}
      <Podiums code={code} state={s} players={snap.players} />
      <ScoreFlash code={code} event={flash} snap={snap} />
      {!music.enabled && (
        <button onClick={music.enable} className={`${DISPLAY} fixed top-3 right-3 uppercase tracking-wider bg-white/15 hover:bg-white/25 rounded px-4 py-2`}>
          🔊 Sound on
        </button>
      )}
    </main>
  );
}
