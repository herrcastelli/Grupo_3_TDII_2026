// Intentionally empty by default.
// Add Drizzle tables here when the site actually needs a database.
// See examples/d1/db/schema.ts for an opt-in example.
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const shopState = sqliteTable('shop_state', { id:text('id').primaryKey(),body:text('body').notNull(),version:integer('version').notNull().default(1) });
export const customerAccounts = sqliteTable('customer_accounts', { id:text('id').primaryKey(),email:text('email').notNull(),name:text('name').notNull(),createdAt:text('created_at').notNull() });
export const customerPreferences=sqliteTable('customer_preferences',{id:text('id').primaryKey(),body:text('body').notNull()});
export const shopOrders=sqliteTable('shop_orders',{id:text('id').primaryKey(),customerId:text('customer_id'),body:text('body').notNull(),version:integer('version').notNull().default(1),mutationId:text('mutation_id'),createdAt:text('created_at').notNull()});
export const analyticsSessions=sqliteTable('analytics_sessions',{id:text('id').primaryKey(),visitorHash:text('visitor_hash').notNull(),startedAt:integer('started_at').notNull(),lastSeen:integer('last_seen').notNull(),day:text('day').notNull()});
export const analyticsClicks=sqliteTable('analytics_clicks',{id:text('id').primaryKey(),sessionId:text('session_id').notNull(),product:text('product').notNull(),day:text('day').notNull(),count:integer('count').notNull(),lastClick:integer('last_click').notNull()});
export const requestLimits=sqliteTable('request_limits',{id:text('id').primaryKey(),count:integer('count').notNull(),expiresAt:integer('expires_at').notNull()});
export const cashClosures=sqliteTable('cash_closures',{id:text('id').primaryKey(),day:text('day').notNull().unique(),body:text('body').notNull(),createdAt:text('created_at').notNull()});
