CREATE TABLE `members` (
	`space` text NOT NULL,
	`email` text NOT NULL,
	PRIMARY KEY(`space`, `email`),
	FOREIGN KEY (`space`) REFERENCES `spaces`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` text PRIMARY KEY NOT NULL,
	`space` text NOT NULL,
	`asset` text NOT NULL,
	`task` text NOT NULL,
	`assignee` text NOT NULL,
	`due` text NOT NULL,
	`stage` text NOT NULL,
	`finding` text NOT NULL,
	`version` integer NOT NULL,
	FOREIGN KEY (`space`) REFERENCES `spaces`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `spaces` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`owner` text NOT NULL
);
