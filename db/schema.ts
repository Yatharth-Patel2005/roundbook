import {
  sqliteTable,
  text,
  integer,
  primaryKey,
} from "drizzle-orm/sqlite-core";

export const spaces = sqliteTable("spaces", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  owner: text("owner").notNull(),
});
export const members = sqliteTable(
  "members",
  {
    space: text("space")
      .notNull()
      .references(() => spaces.id),
    email: text("email").notNull(),
  },
  (t) => [primaryKey({ columns: [t.space, t.email] })],
);
export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  space: text("space")
    .notNull()
    .references(() => spaces.id),
  asset: text("asset").notNull(),
  task: text("task").notNull(),
  assignee: text("assignee").notNull(),
  due: text("due").notNull(),
  stage: text("stage").notNull(),
  finding: text("finding").notNull(),
  version: integer("version").notNull(),
});
