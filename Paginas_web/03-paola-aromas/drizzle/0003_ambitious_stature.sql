CREATE TABLE `analytics_clicks` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`product` text NOT NULL,
	`day` text NOT NULL,
	`count` integer NOT NULL,
	`last_click` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `analytics_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`visitor_hash` text NOT NULL,
	`started_at` integer NOT NULL,
	`last_seen` integer NOT NULL,
	`day` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `cash_closures` (
	`id` text PRIMARY KEY NOT NULL,
	`day` text NOT NULL,
	`body` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cash_closures_day_unique` ON `cash_closures` (`day`);--> statement-breakpoint
CREATE TABLE `request_limits` (
	`id` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`expires_at` integer NOT NULL
);
