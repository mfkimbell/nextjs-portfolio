"use client";
import { use, useEffect, useState } from "react";
import type { HostAction } from "@/lib/jeopardy";
import { Podiums, sigUrl } from "../../podium";
import { Board, ClueCard, hostKeyFor, useGame, type Snapshot } from "../../shared";

export default function HostPage({ params }: { params: Promise<{ code: string }> }) {
  const code = use(params).code.toUpperCase();
  const [key, setKey] = useState<string | null | undefined>(undefined);
  useEffect(() => setKey(hostKeyFor(code)), [code]);
  if (key === undefined) return null;
  if (!key) return <main className="min-h-dvh bg-[#060CE9] text-white p-8 text-xl">This browser isn&apos;t the host of game {code}.</main>;
  return <HostControls code={code} hostKey={key} />;
}

function HostControls({ code, hostKey }: { code: string; hostKey: string }) {
  const { snap, error } = useGame(code, hostKey);
  const [actionErr, setActionErr] = useState("");
  const send = async (action: HostAction) => {
    const res = await fetch(`/api/jeopardy/${code}/host`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: hostKey, action }),
    });
    setActionErr(res.ok ? "" : (await res.json()).error);
  };

  if (!snap) return <main className="min-h-dvh bg-black text-white p-8">{error ?? "Loading…"}</main>;
  const s = snap.state;
  const winnerTeam = s.teams.find((t) => t.id === s.winner?.teamId);
  const btn = "px-5 py-3 rounded font-black text-lg";

  return (
    <main className="min-h-dvh bg-black text-white flex flex-col gap-4 p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-2xl font-black">
          HOST · ROOM <span className="text-[#FFCC00]">{code}</span>
        </div>
        <a href={`/jeopardy/tv/${code}`} target="_blank" className="underline text-white/80">
          Open TV screen ↗
        </a>
      </header>

      {s.phase === "setup" && <Setup snap={snap} send={send} />}
      {s.phase === "board" && <Board state={s} onPick={(cat, clue) => send({ type: "pick", cat, clue })} />}

      {s.phase !== "setup" && s.phase !== "board" && (
        <>
          <ClueCard state={s} showAnswer />
          <div className="flex flex-wrap gap-3 justify-center items-center">
            {s.phase === "reading" && (
              <button className={`${btn} bg-red-600`} onClick={() => send({ type: "openBuzzers" })}>
                OPEN BUZZERS
              </button>
            )}
            {s.phase === "open" && <div className="text-2xl font-bold animate-pulse">Buzzers open — waiting…</div>}
            {s.phase === "judging" && s.winner && (
              <>
                <div className="text-2xl font-bold">
                  {s.winner.name} ({winnerTeam?.name}) · {s.winner.reactionMs} ms
                </div>
                <button className={`${btn} bg-green-600`} onClick={() => send({ type: "judge", correct: true })}>
                  CORRECT
                </button>
                <button className={`${btn} bg-red-700`} onClick={() => send({ type: "judge", correct: false })}>
                  WRONG
                </button>
              </>
            )}
            {s.phase !== "answer" && (
              <button className={`${btn} bg-white/15`} onClick={() => send({ type: "reveal" })}>
                Nobody got it — reveal
              </button>
            )}
            {s.phase === "answer" && (
              <button className={`${btn} bg-[#FFCC00] text-black`} onClick={() => send({ type: "backToBoard" })}>
                BACK TO BOARD
              </button>
            )}
          </div>
          {s.phase !== "answer" && <WhoGotIt code={code} snap={snap} send={send} />}
        </>
      )}

      {actionErr && <div className="text-red-400 text-center">{actionErr}</div>}
      <Podiums code={code} state={s} players={snap.players} onAdjust={(teamId, delta) => send({ type: "adjustScore", teamId, delta })} />
    </main>
  );
}

/** Award the current clue to anyone, independent of the buzzers. Fires the podium flash. */
function WhoGotIt({ code, snap, send }: { code: string; snap: Snapshot; send: (a: HostAction) => Promise<void> }) {
  return (
    <section className="flex flex-col items-center gap-2">
      <div className="font-bold text-white/80">Who got it right?</div>
      <div className="flex flex-wrap gap-3 justify-center">
        {snap.state.teams.map((t) => (
          <div key={t.id} className="flex flex-col gap-1 bg-white/5 p-2 rounded min-w-40">
            <button className="bg-green-700 hover:bg-green-600 font-bold py-1 px-3 rounded" onClick={() => send({ type: "award", teamId: t.id, playerId: null })}>
              {t.name}
            </button>
            {snap.players
              .filter((p) => p.teamId === t.id)
              .map((p) => (
                <button
                  key={p.id}
                  className="flex items-center gap-2 bg-[#0a1a9e] hover:bg-[#2a30ff] rounded px-2 py-1 text-sm"
                  onClick={() => send({ type: "award", teamId: t.id, playerId: p.id })}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- tiny dynamic PNG */}
                  <img src={sigUrl(code, p.id)} alt="" className="h-6 w-16 object-contain" />
                  {p.name}
                </button>
              ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function Setup({ snap, send }: { snap: Snapshot; send: (a: HostAction) => Promise<void> }) {
  const [names, setNames] = useState(snap.state.teams.map((t) => t.name));
  const save = () => send({ type: "setTeams", names });
  return (
    <section className="flex flex-col items-center gap-4 py-6">
      <p className="text-white/80 text-center">
        Players go to <b>{location.host}/jeopardy</b> and enter code <b className="text-[#FFCC00]">{snap.code}</b>.
      </p>
      <div className="flex flex-col gap-2 w-full max-w-sm">
        {names.map((n, i) => (
          <div key={i} className="flex gap-2">
            <input
              value={n}
              onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))}
              onBlur={save}
              className="flex-1 px-3 py-2 bg-white text-black rounded"
            />
            <button className="px-3 bg-white/15 rounded" disabled={names.length < 2} onClick={() => setNames(names.filter((_, j) => j !== i))}>
              ✕
            </button>
          </div>
        ))}
        <button className="py-2 bg-white/15 rounded" onClick={() => setNames([...names, `Team ${names.length + 1}`])}>
          + Add team
        </button>
        <button className="py-2 bg-white/25 rounded" onClick={save}>
          Save teams
        </button>
      </div>
      <button className="px-8 py-4 rounded font-black text-2xl bg-[#FFCC00] text-black" onClick={async () => (await save(), send({ type: "start" }))}>
        START GAME
      </button>
    </section>
  );
}
