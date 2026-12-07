"use client";
import { useEffect, useState } from "react";
type Order = {
  id: string;
  asset: string;
  task: string;
  assignee: string;
  due: string;
  stage: string;
  finding: string;
  version: number;
};
type Desk = {
  signedIn: boolean;
  spaces?: { id: string; name: string }[];
  current?: string;
  owner?: boolean;
  items?: Order[];
};
const stages = ["Queued", "In progress", "Completed"];
const samples = [
  ["CNC mill 04", "Inspect spindle vibration", "Dev Patel", "Queued", ""],
  ["Compressor 02", "Check air-line pressure drop", "Mira Shah", "Queued", ""],
  ["Conveyor B", "Inspect belt alignment", "Ravi Desai", "In progress", ""],
  [
    "Coolant pump 01",
    "Check filter and flow",
    "Asha Joshi",
    "Completed",
    "Filter cleaned. Flow returned to its reference range.",
  ],
];
function date(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
function blank(): Order {
  return {
    id: "",
    asset: "",
    task: "",
    assignee: "",
    due: date(),
    stage: "Queued",
    finding: "",
    version: 0,
  };
}
const fmt = (s: string) =>
  new Date(s + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
export default function Dashboard() {
  const [desk, setDesk] = useState<Desk | null>(null),
    [demo, setDemo] = useState<Order[]>([]),
    [filter, setFilter] = useState(""),
    [panel, setPanel] = useState(""),
    [edit, setEdit] = useState<Order>(blank),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [msg, setMsg] = useState("");
  async function refresh(id?: string) {
    const r = await fetch(
      "/api/desk" + (id ? "?space=" + encodeURIComponent(id) : ""),
      { cache: "no-store" },
    );
    if (!r.ok)
      throw Error("Could not load the workspace. Refresh to try again.");
    setDesk(await r.json());
  }
  useEffect(() => {
    setDemo(
      samples.map(([asset, task, assignee, stage, finding], i) => ({
        ...blank(),
        asset,
        task,
        assignee,
        stage,
        finding,
        due: date(i === 0 ? -1 : i % 2),
        id: "sample-" + i,
      })),
    );
    refresh().catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (!panel) return;
    const dialog = document.getElementById("editor") as HTMLDialogElement;
    dialog.showModal();
    return () => {
      dialog.close();
    };
  }, [panel]);
  const preview = !desk?.current;
  const items = preview ? demo : desk?.items || [];
  const shown = items.filter((o) =>
    (o.asset + " " + o.task + " " + o.assignee)
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  );
  const name =
    desk?.spaces?.find((s) => s.id === desk.current)?.name ||
    "Workshop preview";
  function open(type: string, o?: Order) {
    setError("");
    setMsg("");
    setPanel(type);
    if (type === "order") setEdit(o || blank());
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (panel === "order" && preview) {
        const value = {
          ...edit,
          ...Object.fromEntries(
            Object.entries(data).map(([key, value]) => [
              key,
              String(value).trim(),
            ]),
          ),
          id: edit.id || crypto.randomUUID(),
        } as Order;
        if (
          !value.task ||
          !value.asset ||
          !value.assignee ||
          (value.stage === "Completed" && !value.finding)
        )
          throw Error("Enter the required fields before saving.");
        setDemo((old) =>
          edit.id
            ? old.map((o) => (o.id === edit.id ? value : o))
            : [...old, value],
        );
        setMsg("Preview updated. Create a workspace to save inspections.");
      } else {
        const r = await fetch("/api/desk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...data,
            ...(panel === "order"
              ? { id: edit.id, version: edit.version }
              : {}),
            action: panel === "order" ? "save" : panel,
            space: desk?.current,
          }),
        });
        const result = (await r.json()) as { id?: string; error?: string };
        if (!r.ok) {
          if (r.status === 409) await refresh(desk?.current);
          throw Error(result.error || "Could not save.");
        }
        await refresh(panel === "create" ? result.id : desk?.current);
        setMsg(
          panel === "member"
            ? "Member added. Share the site with their sign-in email."
            : "Saved to workspace.",
        );
      }
      setPanel("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Request failed. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <a className="brand" href="/">
            <img src="/favicon.svg" width="36" height="36" alt="" />
            Roundbook
          </a>
          <a href="/play" className="button">Play Shift Sprint</a>
        </div>
      </header>
      <main className="wrap">
        <div className="workspace">
          <strong>{name}</strong>
          <div className="actions">
            {desk?.spaces && desk.spaces.length > 1 && (
              <select
                aria-label="Switch workspace"
                value={desk.current}
                onChange={async (e) => {
                  try {
                    await refresh(e.target.value);
                    setFilter("");
                  } catch {
                    setError("Could not switch workspace.");
                  }
                }}
              >
                {desk.spaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            {desk?.owner && (
              <button onClick={() => open("member")}>Add teammate</button>
            )}
            {desk?.signedIn ? (
              <button onClick={() => open("create")}>Create workspace</button>
            ) : (
              desk && (
                <a
                  className="button"
                  href="/signin-with-chatgpt?return_to=%2F"
                  target="_top"
                >
                  Sign in to save
                </a>
              )
            )}
          </div>
        </div>
        <section className="hero">
          <div>
            <p className="eyebrow">INSPECTION REGISTER</p>
            <h1>Inspection board</h1>
            <p>
              {preview
                ? "Try the board with sample inspections. Create a workspace to save your team’s work."
                : "Track open inspections, assign the next check and record what your team finds."}
            </p>
          </div>
          <div className="counter">
            <strong>
              {
                items.filter((o) => o.stage !== "Completed" && o.due < date())
                  .length
              }
            </strong>
            <span>overdue</span>
          </div>
        </section>
        <div className="toolbar">
          <label>
            Find an inspection
            <input
              type="search"
              placeholder="Machine, task or assignee"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
          <button
            className="primary"
            disabled={!desk}
            onClick={() => open("order")}
          >
            ＋ New inspection
          </button>
        </div>
        {error && !panel && <p role="alert">{error}</p>}
        {msg && <p role="status">{msg}</p>}
        <div className="board">
          {stages.map((stage, i) => (
            <section className={"lane lane" + i} key={stage}>
              <h2>
                {stage}{" "}
                <small>{shown.filter((o) => o.stage === stage).length}</small>
              </h2>
              {shown
                .filter((o) => o.stage === stage)
                .sort((a, b) => a.due.localeCompare(b.due))
                .map((o) => (
                  <button
                    className="card"
                    key={o.id}
                    onClick={() => open("order", o)}
                  >
                    <span className="asset">{o.asset}</span>
                    <strong>{o.task}</strong>
                    <span className="cardfoot">
                      <span>{o.assignee}</span>
                      <time
                        className={
                          o.stage !== "Completed" && o.due < date()
                            ? "late"
                            : ""
                        }
                        dateTime={o.due}
                      >
                        {fmt(o.due)}
                      </time>
                    </span>
                  </button>
                ))}
              {!shown.some((o) => o.stage === stage) && (
                <p className="empty">
                  {filter ? "No matches" : "No inspections"}
                </p>
              )}
            </section>
          ))}
        </div>
      </main>
      {panel && (
        <dialog
          aria-labelledby="editor-title"
          id="editor"
          onCancel={(e) => {
            if (busy) e.preventDefault();
            else setPanel("");
          }}
        >
          <form onSubmit={submit}>
            <div className="dialoghead">
              <h2 id="editor-title">
                {panel === "order"
                  ? edit.id
                    ? "Edit inspection"
                    : "New inspection"
                  : panel === "member"
                    ? "Add teammate"
                    : "Create workspace"}
              </h2>
              <button
                type="button"
                disabled={busy}
                aria-label="Close"
                onClick={() => setPanel("")}
              >
                ×
              </button>
            </div>
            {panel === "order" ? (
              <>
                <label>
                  Machine
                  <input
                    name="asset"
                    required
                    maxLength={80}
                    defaultValue={edit.asset}
                    placeholder="e.g. CNC mill 04"
                  />
                </label>
                <label>
                  Inspection task
                  <input
                    name="task"
                    required
                    maxLength={180}
                    defaultValue={edit.task}
                    placeholder="What needs checking?"
                  />
                </label>
                <div className="pair">
                  <label>
                    Assigned to
                    <input
                      name="assignee"
                      required
                      maxLength={80}
                      defaultValue={edit.assignee}
                    />
                  </label>
                  <label>
                    Due date
                    <input
                      type="date"
                      name="due"
                      required
                      defaultValue={edit.due}
                    />
                  </label>
                </div>
                <label>
                  Status
                  <select
                    name="stage"
                    value={edit.stage}
                    onChange={(e) =>
                      setEdit({ ...edit, stage: e.target.value })
                    }
                  >
                    {stages.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Findings{" "}
                  {edit.stage === "Completed" ? "(required)" : "(optional)"}
                  <textarea
                    name="finding"
                    rows={3}
                    maxLength={1000}
                    required={edit.stage === "Completed"}
                    defaultValue={edit.finding}
                  />
                </label>
              </>
            ) : panel === "create" ? (
              <label>
                Workspace name
                <input
                  name="name"
                  maxLength={80}
                  required
                  placeholder="e.g. Ahmedabad workshop"
                />
              </label>
            ) : (
              <>
                <label>
                  Teammate’s sign-in email
                  <input type="email" name="email" required maxLength={254} />
                </label>
                <p>
                  Members can view and update this workspace. For a private
                  site, also grant them access in the site’s sharing settings.
                </p>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy}>
              {busy
                ? "Saving…"
                : panel === "order"
                  ? "Save inspection"
                  : panel === "member"
                    ? "Add teammate"
                    : "Create workspace"}
            </button>
          </form>
        </dialog>
      )}
    </>
  );
}
