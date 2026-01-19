// Database type definitions based on schema.sql

export interface User {
  id: string;
  email: string;
  password: string;
  first_name: string | null;
  last_name: string | null;
  avatar: string | null;
  email_verified: boolean;
  email_verification_token: string | null;
  timezone: string | null;
  language: string | null;
  bio: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RefreshToken {
  id: string;
  token: string;
  user_id: string;
  expires_at: string;
  created_at: string;
}

export interface Website {
  id: string;
  user_id: string;
  name: string;
  url: string;
  description: string | null;
  cms_type: string | null;
  is_active: boolean;
  last_checked: string | null;
  created_at: string;
  updated_at: string;
}

export interface SeoMetric {
  id: string;
  website_id: string;
  overall_score: number;
  performance_score: number;
  accessibility_score: number;
  best_practices_score: number;
  seo_score: number;
  mobile_score: number | null;
  page_load_time: number | null;
  first_contentful_paint: number | null;
  largest_contentful_paint: number | null;
  total_blocking_time: number | null;
  cumulative_layout_shift: number | null;
  speed_index: number | null;
  checked_at: string;
}

export interface Keyword {
  id: string;
  website_id: string;
  keyword: string;
  current_rank: number | null;
  previous_rank: number | null;
  search_volume: number | null;
  difficulty: number | null;
  clicks: number;
  impressions: number;
  ctr: number;
  is_tracking: boolean;
  created_at: string;
  updated_at: string;
}

export interface KeywordHistory {
  id: string;
  keyword_id: string;
  rank: number;
  clicks: number;
  impressions: number;
  ctr: number;
  checked_at: string;
}

export interface Backlink {
  id: string;
  website_id: string;
  source_url: string;
  target_url: string;
  anchor_text: string | null;
  domain_authority: number | null;
  page_authority: number | null;
  is_dofollow: boolean;
  is_active: boolean;
  first_seen: string;
  last_seen: string;
}

export interface Competitor {
  id: string;
  website_id: string;
  name: string;
  url: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CompetitorMetric {
  id: string;
  competitor_id: string;
  seo_score: number | null;
  backlinks_count: number | null;
  keywords: number | null;
  traffic: number | null;
  checked_at: string;
}

export interface AuditResult {
  id: string;
  website_id: string;
  type: string;
  severity: string;
  title: string;
  description: string;
  recommendation: string | null;
  is_fixed: boolean;
  created_at: string;
}

export interface Automation {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  type: string;
  config: Record<string, any>;
  schedule: string;
  is_active: boolean;
  last_run: string | null;
  next_run: string | null;
  created_at: string;
  updated_at: string;
}

export interface AutomationRun {
  id: string;
  automation_id: string;
  status: string;
  result: Record<string, any> | null;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
}

export interface Report {
  id: string;
  user_id: string;
  title: string;
  type: string;
  format: string;
  data: Record<string, any>;
  file_url: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  data: Record<string, any> | null;
  is_read: boolean;
  created_at: string;
}

export interface NotificationPreference {
  id: string;
  user_id: string;
  type: string;
  email_enabled: boolean;
  in_app_enabled: boolean;
  push_enabled: boolean;
  threshold: number | null;
  created_at: string;
  updated_at: string;
}

export interface ApiKey {
  id: string;
  user_id: string;
  service_name: string;
  encrypted_key: string;
  created_at: string;
  last_used_at: string | null;
}

// Table name to type mapping
export type TableName = 
  | 'users'
  | 'refresh_tokens'
  | 'websites'
  | 'seo_metrics'
  | 'keywords'
  | 'keyword_history'
  | 'backlinks'
  | 'competitors'
  | 'competitor_metrics'
  | 'audit_results'
  | 'automations'
  | 'automation_runs'
  | 'reports'
  | 'notifications'
  | 'notification_preferences'
  | 'api_keys';

export type TableTypeMap = {
  users: User;
  refresh_tokens: RefreshToken;
  websites: Website;
  seo_metrics: SeoMetric;
  keywords: Keyword;
  keyword_history: KeywordHistory;
  backlinks: Backlink;
  competitors: Competitor;
  competitor_metrics: CompetitorMetric;
  audit_results: AuditResult;
  automations: Automation;
  automation_runs: AutomationRun;
  reports: Report;
  notifications: Notification;
  notification_preferences: NotificationPreference;
  api_keys: ApiKey;
};
