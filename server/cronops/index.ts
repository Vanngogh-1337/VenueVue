import { startScheduler, stopScheduler, isSchedulerRunning } from './scheduler';
import { getAllJobs } from './registry';
import { runJob } from './runner';
import { generateHealthReport } from './report';

import './jobs/presence_expire_stale_rows';
import './jobs/presence_reconcile_missing';
import './jobs/presence_grouping_invariants';
import './jobs/presence_stable_sort_seed';
import './jobs/presence_radius_sanity';
import './jobs/shadow_venues_dedupe';
import './jobs/shadow_venues_cache_refresh';
import './jobs/shadow_venues_prune_unused';
import './jobs/checkins_expire';
import './jobs/checkins_repair_missing';
import './jobs/follow_state_reconcile';
import './jobs/follow_request_notifications';
import './jobs/follow_request_expire';
import './jobs/social_graph_orphan_cleanup';
import './jobs/matches_reconcile_mutual';
import './jobs/daily_caps_reset';
import './jobs/stale_like_cleanup';
import './jobs/boosts_expire';
import './jobs/boosts_reconcile_hud';
import './jobs/notifications_compact_dedupe';
import './jobs/notifications_prune_seen';
import './jobs/hud_ticker_refresh';
import './jobs/media_auth_audit';
import './jobs/story_expire_24h';
import './jobs/story_owner_delete_check';
import './jobs/media_thumbnail_backfill';
import './jobs/media_orphan_cleanup';
import './jobs/media_transcode_guard';
import './jobs/moderation_worker_tick';
import './jobs/moderation_quarantine';
import './jobs/moderation_drift_watchdog';
import './jobs/entitlements_reconcile';
import './jobs/devstub_purchase_sanity';
import './jobs/revenue_rollups';
import './jobs/admin_permissions_invariants';
import './jobs/audit_log_rotation';
import './jobs/admin_dashboard_metrics';
import './jobs/admin_daily_coins';
import './jobs/session_prune';
import './jobs/suspicious_activity';
import './jobs/ip_rate_limit_cleanup';
import './jobs/invariants_master_sweep';
import './jobs/referential_integrity_scan';
import './jobs/index_hint_report';
import './jobs/venue_chat_epoch_reset';
import './jobs/presence_janitor';
import './jobs/pass_ttl_janitor';
import './jobs/anomaly_watchdog';
import './jobs/data_sync_watchdog';
import './jobs/wallet_backfill';
import './jobs/catalog_integrity';
import './jobs/purchase_reconciliation';
import './jobs/seed_data_drift_guard';
import './jobs/media_asset_cleanup';
import './jobs/notification_cleanup';
import './jobs/presence_cache_sync';
import './jobs/gcal_token_cleanup';
import './jobs/menu_orphan_cleanup';
import './jobs/table_assignment_cleanup';
import './jobs/venue_orders_cleanup';
import './jobs/support_ticket_autoclose';
import './jobs/bulletin_expire';
import './jobs/events_outbox_prune';
import './jobs/venue_events_archive';
import './jobs/presence_cache_cleanup';
import './jobs/store_selfheal';
import './jobs/media_thumbnail_selfheal';
import './jobs/media_anomaly_logger';
import './jobs/compute_recommendations';
import './jobs/upload_sessions_cleanup';

export {
  startScheduler,
  stopScheduler,
  isSchedulerRunning,
  getAllJobs,
  runJob,
  generateHealthReport,
};
