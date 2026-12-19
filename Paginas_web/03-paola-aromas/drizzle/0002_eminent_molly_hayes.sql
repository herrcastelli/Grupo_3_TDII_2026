CREATE TABLE `customer_preferences` (
	`id` text PRIMARY KEY NOT NULL,
	`body` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `shop_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_id` text,
	`body` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`mutation_id` text,
	`created_at` text NOT NULL
);
