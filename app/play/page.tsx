"use client";
import { useEffect, useState } from "react";
import "./sprint.css";

type Job = {
  asset: string;
  zone: string;
  due: number;
  check: number;
  walk: number;
};
type Round = { number: number; pack: string; jobs: Job[] };
const slack = (job: Job) => job.due - job.walk - job.check;
const runLength = 5;

function shuffledRun(deck: Round[]) {
  const copy = [...deck];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, runLength);
}
export default function Play() {
  const [deck, setDeck] = useState<Round[]>([]),
    [run, setRun] = useState<Round[]>([]);
  const [position, setPosition] = useState(0),
    [pick, setPick] = useState<number | null>(null);
  const [score, setScore] = useState(0),
    [best, setBest] = useState(0),
    [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/shift-sprint/rounds.jsonl", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw Error("Load failed");
        const text = await response.text();
        const rounds: Round[] = text
          .trim()
          .split("\n")
          .map((line) => JSON.parse(line));
        if (rounds.length < runLength) throw Error("Incomplete deck");
        setDeck(rounds);
        setRun(shuffledRun(rounds));
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    try {
      setBest(Number(localStorage.getItem("roundbook:sprint:best")) || 0);
    } catch {}
    return () => controller.abort();
  }, []);
  const round = run[position];
  const finished = run.length > 0 && position >= run.length;
  const answer = round
    ? round.jobs.reduce(
        (low, j, i) => (slack(j) < slack(round.jobs[low]) ? i : low),
        0,
      )
    : -1;
  function choose(index: number) {
    if (pick !== null || !round) return;
    setPick(index);
    if (index === answer) setScore((old) => old + 1);
  }
  function advance() {
    if (position + 1 === run.length && score > best) {
      setBest(score);
      try {
        localStorage.setItem("roundbook:sprint:best", String(score));
      } catch {}
    }
    setPosition((p) => p + 1);
    setPick(null);
  }
  function restart() {
    setRun(shuffledRun(deck));
    setPosition(0);
    setScore(0);
    setPick(null);
  }
  return (
    <main className="sprint">
      <nav>
        <a href="/">Roundbook</a>
        <span>Shift Sprint</span>
      </nav>
      <div className="sprint-head">
        <div>
          <h1>Shift Sprint</h1>
          <p>
            Three jobs. One technician. Which job has the least time to spare?
          </p>
        </div>
        <div className="sprint-score">
          <strong>
            {score}/{runLength}
          </strong>
          <span>Score</span>
        </div>
      </div>
      {error ? (
        <p role="alert">
          The deck couldn’t load. <a href="/play">Try again</a>
        </p>
      ) : finished ? (
        <section className="round-result">
          <h2>Shift complete</h2>
          <p>
            You picked the tightest deadline in {score} of {run.length} rounds.
            Your best on this device is {best}.
          </p>
          <button className="sprint-next" onClick={restart}>
            Play another shift
          </button>
        </section>
      ) : round ? (
        <section>
          <div className="sprint-meta">
            <strong>
              Round {position + 1} of {run.length}
            </strong>
            <span>
              {round.pack} · #{round.number}
            </span>
          </div>
          <p className="sprint-rule">
            Time to spare = minutes until due − walk time − check time. Pick the
            smallest result.
          </p>
          <div className="job-grid">
            {round.jobs.map((job, i) => (
              <button
                key={job.asset}
                disabled={pick !== null}
                className={
                  "job " +
                  (pick !== null && i === answer
                    ? "right"
                    : pick === i
                      ? "wrong"
                      : "")
                }
                onClick={() => choose(i)}
              >
                <span>{job.zone}</span>
                <strong>{job.asset}</strong>
                <dl>
                  {[
                    ["Due in", job.due],
                    ["Walk", job.walk],
                    ["Check", job.check],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value} min</dd>
                    </div>
                  ))}
                </dl>
                {pick !== null && <b>{slack(job)} min to spare</b>}
              </button>
            ))}
          </div>
          {pick !== null && (
            <div className="round-result" role="status">
              <h2>
                {pick === answer
                  ? "Right call."
                  : "Tighter deadline on another job."}
              </h2>
              <p>
                {round.jobs[answer].asset} has the smallest margin at{" "}
                {slack(round.jobs[answer])} min.
              </p>
              <button className="sprint-next" onClick={advance}>
                {position + 1 === run.length ? "See score" : "Next round"}
              </button>
            </div>
          )}
        </section>
      ) : (
        <p role="status">Loading rounds…</p>
      )}
    </main>
  );
}
