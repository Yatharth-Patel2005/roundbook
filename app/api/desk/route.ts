import { and, eq, inArray, or } from "drizzle-orm";
import { getDb } from "../../../db";
import { members, orders, spaces } from "../../../db/schema";
import { getChatGPTUser } from "../../chatgpt-auth";

export const dynamic = "force-dynamic";
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const field = (value: unknown, limit: number) =>
  typeof value === "string" && value.trim().length <= limit ? value.trim() : "";
function accessible(id: string, email: string) {
  return or(
    eq(spaces.owner, id),
    inArray(
      spaces.id,
      getDb()
        .select({ id: members.space })
        .from(members)
        .where(eq(members.email, email.toLowerCase())),
    ),
  );
}
export async function GET(req: Request) {
  const user = await getChatGPTUser();
  if (!user) return reply({ signedIn: false });
  const db = getDb();
  const list = await db
    .select()
    .from(spaces)
    .where(accessible(user.userId, user.email))
    .orderBy(spaces.name);
  const requested = new URL(req.url).searchParams.get("space");
  const space = requested ? list.find((w) => w.id === requested) : list[0];
  if (requested && !space)
    return reply({ error: "Workspace unavailable." }, 404);
  const items = space
    ? await db
        .select()
        .from(orders)
        .where(eq(orders.space, space.id))
        .orderBy(orders.due, orders.id)
    : [];
  return reply({
    signedIn: true,
    spaces: list.map((w) => ({ id: w.id, name: w.name })),
    current: space?.id,
    owner: space?.owner === user.userId,
    items,
  });
}
export async function POST(req: Request) {
  const user = await getChatGPTUser();
  if (!user) return reply({ error: "Sign in to save changes." }, 401);
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return reply({ error: "Expected JSON." }, 415);
  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body))
    return reply({ error: "Invalid request." }, 400);
  const b = body as Record<string, unknown>;
  const db = getDb();
  if (b.action === "create") {
    const name = field(b.name, 80);
    if (!name)
      return reply(
        { error: "Enter a workspace name of up to 80 characters." },
        400,
      );
    const id = crypto.randomUUID();
    await db.insert(spaces).values({ id, name, owner: user.userId });
    return reply({ id }, 201);
  }
  const id = field(b.space, 64);
  const [space] = await db
    .select()
    .from(spaces)
    .where(and(eq(spaces.id, id), accessible(user.userId, user.email)));
  if (!space) return reply({ error: "Workspace unavailable." }, 404);
  if (b.action === "member") {
    if (space.owner !== user.userId)
      return reply({ error: "Only the workspace owner can add members." }, 403);
    const email = field(b.email, 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return reply({ error: "Enter a valid account email." }, 400);
    await db.insert(members).values({ space: id, email }).onConflictDoNothing();
    return reply({ ok: true });
  }
  if (b.action !== "save") return reply({ error: "Unknown action." }, 400);
  const asset = field(b.asset, 80),
    task = field(b.task, 180),
    assignee = field(b.assignee, 80),
    due = field(b.due, 10),
    finding = field(b.finding, 1000);
  if (
    (b.finding !== undefined &&
      (typeof b.finding !== "string" || b.finding.trim().length > 1000)) ||
    !asset ||
    !task ||
    !assignee ||
    !/^\d{4}-\d{2}-\d{2}$/.test(due) ||
    !Number.isFinite(Date.parse(due)) ||
    new Date(due).toISOString().slice(0, 10) !== due ||
    typeof b.stage !== "string" ||
    !["Queued", "In progress", "Completed"].includes(b.stage) ||
    (b.stage === "Completed" && !finding)
  )
    return reply(
      {
        error:
          "Check the required fields. Completed inspections need a finding.",
      },
      400,
    );
  const values = { asset, task, assignee, due, finding, stage: b.stage };
  if (b.id) {
    if (
      !field(b.id, 64) ||
      typeof b.version !== "number" ||
      !Number.isSafeInteger(b.version) ||
      b.version < 1
    )
      return reply({ error: "Reload the inspection and try again." }, 400);
    const updated = await db
      .update(orders)
      .set({ ...values, version: b.version + 1 })
      .where(
        and(
          eq(orders.space, id),
          eq(orders.id, field(b.id, 64)),
          eq(orders.version, b.version),
        ),
      )
      .returning({ id: orders.id });
    if (!updated.length)
      return reply(
        {
          error:
            "This inspection changed. Close and reopen it to edit the latest version.",
        },
        409,
      );
  } else {
    await db
      .insert(orders)
      .values({ ...values, id: crypto.randomUUID(), space: id, version: 1 });
  }
  return reply({ ok: true });
}
