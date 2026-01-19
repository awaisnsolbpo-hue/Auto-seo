export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export const ROUTES = {
  LOGIN: '/login',
  REGISTER: '/register',
  DASHBOARD: '/app/dashboard',
  WEBSITES: '/app/websites',
  SEO: '/app/seo',
  KEYWORDS: '/app/keywords',
  ANALYTICS: '/app/analytics',
  AUTOMATION: '/app/automation',
  SETTINGS: '/app/settings',
  SOCIAL: '/app/social',
  CONTENT_IDEAS: '/app/content-ideas',
  ADMIN: '/app/admin',
} as const;
