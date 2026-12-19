"use client";
import { use, useEffect, useState } from "react";
import { currentPoints, type HostAction } from "@/lib/jeopardy";
import { Podiums, sigUrl } from "../../podium";
import { Board, ClueCard, DISPLAY, GOLD, hardShadow, hostKeyFor, Logo, money, useGame, type Snapshot } from "../../shared";

type Send = (a: HostAction) => Promise<void>;

export default function HostPage({ params }: { params: Promise<{ code: string }> }) {
  const code = use(params).code.toUpperCase();
  const [key, setKey] = useState<string | null | undefined>(undefined);
  useEffect(() => setKey(hostKeyFor(code)), [code]);
  if (key === undefined) return null;
  if (!key) return <main className="p-8 text-xl">This browser isn&apos;t the host of game {code}.</main>;
  return <HostControls code={code} hostKey={key} />;
}

const BTN = `${DISPLAY} uppercase tracking-wider font-bold rounded-md px-6 py-3 text-xl transition active:scale-95`;

function HostControls({ code, hostKey }: { code: string; hostKey: string }) {
  const { snap, error } = useGame(code, hostKey);
  const [actionErr, setActionErr] = useState("");
  // Local to this screen: every clue starts with its answer hidden, in case others can see it.
  const [shownFor, setShownFor] = useState<string | null>(null);
  const send: Send = async (action) => {
    const res = await fetch(`/api/jeopardy/${code}/host`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: hostKey, action }),
    });
    setActionErr(res.ok ? "" : (await res.json()).error);
  };

  if (!snap) return <main className="p-8">{error ?? "Loading…"}</main>;
  const s = snap.state;
  const pts = currentPoints(s);
  const clueId = s.current && `${s.current.cat}-${s.current.clue}`;
  const showAnswer = !!clueId && shownFor === clueId;

  return (
    <main className="min-h-dvh flex flex-col gap-4 p-3">
      {s.phase === "setup" && <Setup snap={snap} send={send} />}
      {s.phase !== "setup" && (
        <button
          className={`${BTN} self-center text-base py-2 ${s.hideQuestion ? "bg-red-700 hover:bg-red-600" : "bg-white/15 hover:bg-white/25"}`}
          onClick={() => send({ type: "setHideQuestion", hidden: !s.hideQuestion })}
        >
          {s.hideQuestion ? "Question hidden on TV — show it" : "Hide question on TV"}
        </button>
      )}
      {s.phase === "board" && (
        <div className="h-[68vh] flex">
          <Board state={s} onPick={(cat, clue) => send({ type: "pick", cat, clue })} />
        </div>
      )}
      {s.phase !== "setup" && s.phase !== "board" && (
        <>
          <div className="h-[42vh] flex">
            <ClueCard state={s} answer={showAnswer} compact />
          </div>
          {s.phase !== "answer" && (
            <button className="self-center text-white/70 underline" onClick={() => setShownFor(showAnswer ? null : clueId)}>
              {showAnswer ? "Hide answer" : "Show answer"}
            </button>
          )}
          <Controls snap={snap} send={send} pts={pts ?? 0} />
          {s.phase !== "answer" && <WhoGotIt code={code} snap={snap} send={send} />}
        </>
      )}
      {actionErr && <div className="text-red-400 text-center">{actionErr}</div>}
      <Podiums
        code={code}
        state={s}
        players={snap.players}
        step={pts ?? 100}
        onAdjust={s.phase === "setup" ? undefined : (teamId, delta) => send({ type: "adjustScore", teamId, delta })}
      />
    </main>
  );
}

/** Status + the one or two buttons that matter right now. */
function Controls({ snap, send, pts }: { snap: Snapshot; send: Send; pts: number }) {
  const s = snap.state;
  const team = s.teams.find((t) => t.id === s.winner?.teamId);
  if (s.phase === "answer") {
    return (
      <div className="flex justify-center">
        <button className={`${BTN} bg-[#E8B53D] text-black text-2xl px-10`} onClick={() => send({ type: "backToBoard" })}>
          Back to board
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-3">
      {s.phase === "judging" && s.winner ? (
        <>
          <div className={`${DISPLAY} w-full bg-[#E8B53D] text-black text-center uppercase font-bold tracking-wider py-3 text-3xl lg:text-4xl rounded-md`}>
            {s.winner.name} — {team?.name}
            <span className="text-black/60 text-xl ml-3 normal-case">{(s.winner.reactionMs / 1000).toFixed(2)}s</span>
          </div>
          <div className="flex gap-3">
            <button className={`${BTN} bg-green-600 hover:bg-green-500 text-2xl px-10`} onClick={() => send({ type: "judge", correct: true })}>
              Correct +{money(pts)}
            </button>
            <button className={`${BTN} bg-red-700 hover:bg-red-600 text-2xl px-10`} onClick={() => send({ type: "judge", correct: false })}>
              Wrong −{money(pts)}
            </button>
          </div>
        </>
      ) : (
        <div className={`${DISPLAY} uppercase tracking-wider text-2xl ${snap.buzzed ? GOLD : "text-white/70 animate-pulse"}`}>
          {snap.buzzed ? "Buzz in — checking who was first…" : "Buzzers are live"}
        </div>
      )}
      <button className="text-white/60 underline text-sm" onClick={() => send({ type: "reveal" })}>
        Nobody got it — reveal answer
      </button>
    </div>
  );
}

/** Award the current clue to anyone, independent of the buzzers. Fires the podium flash. */
function WhoGotIt({ code, snap, send }: { code: string; snap: Snapshot; send: Send }) {
  return (
    <section className="flex flex-col items-center gap-2 border-t border-white/10 pt-3">
      <div className={`${DISPLAY} uppercase tracking-wider text-white/60 text-sm`}>Or award it directly</div>
      <div className="flex flex-wrap gap-3 justify-center">
        {snap.state.teams.map((t) => (
          <div key={t.id} className="flex flex-col gap-1 bg-white/5 p-2 rounded-md min-w-40">
            <button
              className={`${DISPLAY} uppercase tracking-wide bg-green-700 hover:bg-green-600 font-bold py-1 px-3 rounded`}
              onClick={() => send({ type: "award", teamId: t.id, playerId: null })}
            >
              {t.name}
            </button>
            {snap.players
              .filter((p) => p.teamId === t.id)
              .map((p) => (
                <button
                  key={p.id}
                  className="flex items-center gap-2 bg-[#04086e] hover:bg-[#1b28ff] rounded px-2 py-1 text-sm"
                  onClick={() => send({ type: "award", teamId: t.id, playerId: p.id })}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- tiny dynamic PNG */}
                  <img
                    src={sigUrl(code, p.id)}
                    alt=""
                    onError={(e) => (e.currentTarget.style.visibility = "hidden")} // no drawing: the name beside it is enough
                    className="h-6 w-16 object-contain"
                  />
                  {p.name}
                </button>
              ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function Setup({ snap, send }: { snap: Snapshot; send: Send }) {
  const [names, setNames] = useState(snap.state.teams.map((t) => t.name));
  const save = () => send({ type: "setTeams", names });
  return (
    <section className="flex flex-col items-center gap-6 py-8">
      <Logo small />
      <div className="text-center">
        <div className={`${DISPLAY} uppercase tracking-wider text-white/70`}>Players join at {location.host}/jeopardy</div>
        <div className={`${DISPLAY} ${GOLD} text-7xl font-bold tracking-[0.25em]`} style={hardShadow(4)}>
          {snap.code}
        </div>
        <a href={`/jeopardy/tv/${snap.code}`} target="_blank" className="underline text-white/70 text-sm">
          Open the TV screen ↗
        </a>
      </div>
      <div className="flex flex-col gap-2 w-full max-w-sm">
        <div className={`${DISPLAY} uppercase tracking-wider text-white/70 text-sm`}>Teams</div>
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
      </div>
      <button className={`${BTN} bg-[#E8B53D] text-black text-3xl px-12 py-4`} onClick={async () => (await save(), send({ type: "start" }))}>
        Start game
      </button>
    </section>
  );
}
