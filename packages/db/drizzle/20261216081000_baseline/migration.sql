-- Hand-edited: the schema main had when the repo moved from push to migrations, with IF NOT EXISTS so
-- the production database, built by push, records it as applied without changing anything.
CREATE TABLE IF NOT EXISTS `account` (
	`access_token` text,
	`access_token_expires_at` integer,
	`account_id` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`id` text PRIMARY KEY,
	`id_token` text,
	`password` text,
	`provider_id` text NOT NULL,
	`refresh_token` text,
	`refresh_token_expires_at` integer,
	`scope` text,
	`updated_at` integer NOT NULL,
	`user_id` text NOT NULL,
	CONSTRAINT `fk_account_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `jwks` (
	`alg` text,
	`created_at` integer NOT NULL,
	`crv` text,
	`expires_at` integer,
	`id` text PRIMARY KEY,
	`private_key` text NOT NULL,
	`public_key` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `oauth_access_token` (
	`authorization_code_id` text,
	`client_id` text NOT NULL,
	`confirmation` text,
	`created_at` integer,
	`expires_at` integer,
	`id` text PRIMARY KEY,
	`reference_id` text,
	`refresh_id` text,
	`requested_user_info_claims` text,
	`resources` text,
	`revoked` integer,
	`scopes` text NOT NULL,
	`session_id` text,
	`token` text UNIQUE,
	`user_id` text,
	CONSTRAINT `fk_oauth_access_token_client_id_oauth_client_client_id_fk` FOREIGN KEY (`client_id`) REFERENCES `oauth_client`(`client_id`) ON DELETE CASCADE,
	CONSTRAINT `fk_oauth_access_token_refresh_id_oauth_refresh_token_id_fk` FOREIGN KEY (`refresh_id`) REFERENCES `oauth_refresh_token`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_oauth_access_token_session_id_session_id_fk` FOREIGN KEY (`session_id`) REFERENCES `session`(`id`) ON DELETE SET NULL,
	CONSTRAINT `fk_oauth_access_token_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `oauth_client` (
	`application_type` text,
	`backchannel_logout_session_required` integer,
	`backchannel_logout_uri` text,
	`client_credentials_scopes` text,
	`client_discovery_id` text,
	`client_id` text NOT NULL UNIQUE,
	`client_secret` text,
	`contacts` text,
	`created_at` integer,
	`disabled` integer,
	`dpop_bound_access_tokens` integer,
	`enable_end_session` integer,
	`grant_types` text,
	`icon` text,
	`id` text PRIMARY KEY,
	`jwks` text,
	`jwks_uri` text,
	`metadata` text,
	`name` text,
	`policy` text,
	`post_logout_redirect_uris` text,
	`redirect_uris` text NOT NULL,
	`reference_id` text,
	`require_pkce` integer,
	`response_types` text,
	`scopes` text,
	`skip_consent` integer,
	`software_id` text,
	`software_statement` text,
	`software_version` text,
	`subject_type` text,
	`token_endpoint_auth_method` text,
	`tos` text,
	`updated_at` integer,
	`uri` text,
	`user_id` text,
	CONSTRAINT `fk_oauth_client_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `oauth_client_assertion` (
	`expires_at` integer NOT NULL,
	`id` text PRIMARY KEY
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `oauth_client_resource` (
	`client_id` text NOT NULL,
	`created_at` integer,
	`id` text PRIMARY KEY,
	`metadata` text,
	`resource_id` text NOT NULL,
	CONSTRAINT `fk_oauth_client_resource_client_id_oauth_client_client_id_fk` FOREIGN KEY (`client_id`) REFERENCES `oauth_client`(`client_id`) ON DELETE CASCADE,
	CONSTRAINT `fk_oauth_client_resource_resource_id_oauth_resource_identifier_fk` FOREIGN KEY (`resource_id`) REFERENCES `oauth_resource`(`identifier`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `oauth_consent` (
	`client_id` text NOT NULL,
	`created_at` integer,
	`id` text PRIMARY KEY,
	`reference_id` text,
	`requested_user_info_claims` text,
	`resources` text,
	`scopes` text NOT NULL,
	`updated_at` integer,
	`user_id` text,
	CONSTRAINT `fk_oauth_consent_client_id_oauth_client_client_id_fk` FOREIGN KEY (`client_id`) REFERENCES `oauth_client`(`client_id`) ON DELETE CASCADE,
	CONSTRAINT `fk_oauth_consent_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `oauth_refresh_token` (
	`authorization_code_id` text,
	`auth_time` integer,
	`client_id` text NOT NULL,
	`confirmation` text,
	`created_at` integer,
	`expires_at` integer,
	`id` text PRIMARY KEY,
	`reference_id` text,
	`requested_user_info_claims` text,
	`resources` text,
	`revoked` integer,
	`rotated_at` integer,
	`rotation_replay_expires_at` integer,
	`rotation_replay_response` text,
	`scopes` text NOT NULL,
	`session_id` text,
	`token` text NOT NULL UNIQUE,
	`user_id` text NOT NULL,
	CONSTRAINT `fk_oauth_refresh_token_client_id_oauth_client_client_id_fk` FOREIGN KEY (`client_id`) REFERENCES `oauth_client`(`client_id`) ON DELETE CASCADE,
	CONSTRAINT `fk_oauth_refresh_token_session_id_session_id_fk` FOREIGN KEY (`session_id`) REFERENCES `session`(`id`) ON DELETE SET NULL,
	CONSTRAINT `fk_oauth_refresh_token_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `oauth_resource` (
	`access_token_ttl` integer,
	`allowed_scopes` text,
	`created_at` integer,
	`custom_claims` text,
	`disabled` integer,
	`dpop_bound_access_tokens_required` integer,
	`id` text PRIMARY KEY,
	`identifier` text NOT NULL UNIQUE,
	`metadata` text,
	`name` text NOT NULL,
	`policy_version` integer,
	`refresh_token_ttl` integer,
	`signing_algorithm` text,
	`signing_key_id` text,
	`updated_at` integer
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `rate_limit` (
	`count` integer NOT NULL,
	`id` text PRIMARY KEY,
	`key` text NOT NULL UNIQUE,
	`last_request` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `session` (
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`expires_at` integer NOT NULL,
	`id` text PRIMARY KEY,
	`ip_address` text,
	`token` text NOT NULL UNIQUE,
	`updated_at` integer NOT NULL,
	`user_agent` text,
	`impersonated_by` text,
	`user_id` text NOT NULL,
	CONSTRAINT `fk_session_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `user` (
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`email` text NOT NULL UNIQUE,
	`email_verified` integer DEFAULT false NOT NULL,
	`id` text PRIMARY KEY,
	`image` text,
	`name` text NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`username` text UNIQUE,
	`role` text,
	`banned` integer DEFAULT false,
	`ban_reason` text,
	`ban_expires` integer
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `verification` (
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`expires_at` integer NOT NULL,
	`id` text PRIMARY KEY,
	`identifier` text NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `anonymous_write` (
	`count` integer NOT NULL,
	`key` text PRIMARY KEY,
	`window_start` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `reference` (
	`author` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`description` text NOT NULL,
	`files` text NOT NULL,
	`html` text,
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`page_url` text,
	`links` text NOT NULL,
	`selector` text,
	`spec` text,
	`tags` text DEFAULT '[]' NOT NULL,
	`user_id` text NOT NULL,
	CONSTRAINT `fk_reference_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `reference_build` (
	`builder` text NOT NULL,
	`reference_id` text PRIMARY KEY,
	`component_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`error` text,
	`pull_request_url` text,
	`session_id` text,
	`status` text NOT NULL,
	`target` text DEFAULT 'account' NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	CONSTRAINT `fk_reference_build_reference_id_reference_id_fk` FOREIGN KEY (`reference_id`) REFERENCES `reference`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_reference_build_component_id_content_component_id_fk` FOREIGN KEY (`component_id`) REFERENCES `content_component`(`id`) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `content_component` (
	`build` text NOT NULL,
	`reference_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`tags` text DEFAULT '[]' NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`user_id` text NOT NULL,
	`visibility` text DEFAULT 'private' NOT NULL,
	CONSTRAINT `fk_content_component_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `account_userId_idx` ON `account` (`user_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `oauth_access_token_authorizationCodeId_idx` ON `oauth_access_token` (`authorization_code_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `oauth_access_token_clientId_idx` ON `oauth_access_token` (`client_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `oauth_access_token_refreshId_idx` ON `oauth_access_token` (`refresh_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `oauth_access_token_sessionId_idx` ON `oauth_access_token` (`session_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `oauth_access_token_userId_idx` ON `oauth_access_token` (`user_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `oauth_client_userId_idx` ON `oauth_client` (`user_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `oauth_client_resource_clientId_idx` ON `oauth_client_resource` (`client_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `oauth_client_resource_resourceId_idx` ON `oauth_client_resource` (`resource_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `oauth_consent_clientId_idx` ON `oauth_consent` (`client_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `oauth_consent_userId_idx` ON `oauth_consent` (`user_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `oauth_refresh_token_authorizationCodeId_idx` ON `oauth_refresh_token` (`authorization_code_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `oauth_refresh_token_clientId_idx` ON `oauth_refresh_token` (`client_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `oauth_refresh_token_sessionId_idx` ON `oauth_refresh_token` (`session_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `oauth_refresh_token_userId_idx` ON `oauth_refresh_token` (`user_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `session_userId_idx` ON `session` (`user_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `verification_identifier_idx` ON `verification` (`identifier`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `reference_user_created_idx` ON `reference` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `reference_build_session_idx` ON `reference_build` (`session_id`);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `content_component_user_slug_idx` ON `content_component` (`user_id`,`slug`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `content_component_updated_idx` ON `content_component` (`updated_at`);