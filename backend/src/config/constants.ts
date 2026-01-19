export const RATE_LIMIT = {
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 100 : 1000, // Higher limit for development
};

export const PAGINATION = {
  defaultLimit: 20,
  maxLimit: 100,
};

export const FILE_UPLOAD = {
  maxSize: 5 * 1024 * 1024, // 5MB
  allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'],
};

export const SEO_SCORES = {
  excellent: 90,
  good: 70,
  needsImprovement: 50,
  poor: 0,
};

export const AUTOMATION_TYPES = {
  SEO_AUDIT: 'seo_audit',
  KEYWORD_TRACKING: 'keyword_tracking',
  BACKLINK_CHECK: 'backlink_check',
  COMPETITOR_MONITOR: 'competitor_monitor',
  SOCIAL_POST: 'social_post',
  REPORT_GENERATION: 'report_generation',
} as const;

export const SOCIAL_PLATFORMS = {
  TWITTER: 'twitter',
  FACEBOOK: 'facebook',
  INSTAGRAM: 'instagram',
  LINKEDIN: 'linkedin',
} as const;
