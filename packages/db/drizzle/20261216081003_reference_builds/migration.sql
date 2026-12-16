ALTER TABLE `reference` ADD `edited` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `reference` ADD `link_key` text;--> statement-breakpoint
ALTER TABLE `reference` ADD `post` text;--> statement-breakpoint
ALTER TABLE `reference` ADD `status` text DEFAULT 'ready' NOT NULL;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_reference_build` (
	`builder` text NOT NULL,
	`component_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`error` text,
	`id` text PRIMARY KEY,
	`pull_request_url` text,
	`reference_id` text,
	`session_id` text,
	`status` text NOT NULL,
	`target` text DEFAULT 'account' NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`user_id` text NOT NULL,
	CONSTRAINT `fk_reference_build_component_id_content_component_id_fk` FOREIGN KEY (`component_id`) REFERENCES `content_component`(`id`) ON DELETE SET NULL,
	CONSTRAINT `fk_reference_build_reference_id_reference_id_fk` FOREIGN KEY (`reference_id`) REFERENCES `reference`(`id`) ON DELETE SET NULL,
	CONSTRAINT `fk_reference_build_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
-- Hand-edited: each existing build gets a new id (a v4 UUID, like insertBuild's), its reference's owner,
-- and `built` renamed to `ready`. A build without a reference fails the NOT NULL on user_id, and the
-- migration rolls back as a whole.
INSERT INTO `__new_reference_build`(`builder`, `reference_id`, `component_id`, `created_at`, `error`, `id`, `pull_request_url`, `session_id`, `status`, `target`, `updated_at`, `user_id`) SELECT `builder`, `reference_id`, `component_id`, `reference_build`.`created_at`, `error`, lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2) || '-' || substr('89ab', 1 + abs(random()) % 4, 1) || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))), `pull_request_url`, `session_id`, CASE `status` WHEN 'built' THEN 'ready' ELSE `status` END, `target`, `updated_at`, (SELECT `reference`.`user_id` FROM `reference` WHERE `reference`.`id` = `reference_build`.`reference_id`) FROM `reference_build`;--> statement-breakpoint
DROP TABLE `reference_build`;--> statement-breakpoint
ALTER TABLE `__new_reference_build` RENAME TO `reference_build`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `reference_build_reference_idx` ON `reference_build` (`reference_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `reference_build_session_idx` ON `reference_build` (`session_id`);--> statement-breakpoint
CREATE INDEX `reference_build_user_created_idx` ON `reference_build` (`user_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `reference_user_link_idx` ON `reference` (`user_id`,`link_key`);