-- AutoSEO Database Schema Fixes
-- Run this SQL in your Supabase SQL Editor

-- Fix backlinks table
ALTER TABLE backlinks 
ADD COLUMN IF NOT EXISTS discovered_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Add missing columns to social_accounts if table exists
DO $$ 
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'social_accounts') THEN
    ALTER TABLE social_accounts ADD COLUMN IF NOT EXISTS discovered_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
  ELSE
    CREATE TABLE social_accounts (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      platform VARCHAR(50) NOT NULL,
      account_id VARCHAR(255) NOT NULL,
      account_name VARCHAR(255),
      access_token TEXT,
      refresh_token TEXT,
      token_expires_at TIMESTAMP WITH TIME ZONE,
      followers_count INTEGER DEFAULT 0,
      posts_count INTEGER DEFAULT 0,
      engagement_rate DECIMAL(5,2) DEFAULT 0,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE(user_id, platform, account_id)
    );
  END IF;
END $$;

-- Add social_posts table
CREATE TABLE IF NOT EXISTS social_posts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  social_account_id UUID REFERENCES social_accounts(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  media_urls TEXT[],
  scheduled_for TIMESTAMP WITH TIME ZONE,
  published_at TIMESTAMP WITH TIME ZONE,
  status VARCHAR(20) DEFAULT 'draft',
  platform_post_id VARCHAR(255),
  likes_count INTEGER DEFAULT 0,
  comments_count INTEGER DEFAULT 0,
  shares_count INTEGER DEFAULT 0,
  reach INTEGER DEFAULT 0,
  engagement_rate DECIMAL(5,2) DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add CMS integrations table
CREATE TABLE IF NOT EXISTS cms_integrations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  website_id UUID REFERENCES websites(id) ON DELETE CASCADE,
  cms_type VARCHAR(50) NOT NULL,
  site_url VARCHAR(500) NOT NULL,
  api_key TEXT,
  username VARCHAR(255),
  password TEXT,
  last_sync_at TIMESTAMP WITH TIME ZONE,
  sync_status VARCHAR(50) DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, website_id, cms_type)
);

-- Fix audit results table structure
-- Check if seo_audits table exists, create it if not, then add issues column
DO $$ 
BEGIN
  -- Check if seo_audits table exists
  IF NOT EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'seo_audits'
  ) THEN
    -- Create seo_audits table if it doesn't exist
    CREATE TABLE seo_audits (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      website_id UUID NOT NULL REFERENCES websites(id) ON DELETE CASCADE,
      overall_score INTEGER,
      performance_score INTEGER,
      seo_score INTEGER,
      accessibility_score INTEGER,
      issues JSONB DEFAULT '[]',
      recommendations JSONB DEFAULT '[]',
      meta_data JSONB,
      raw_data JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
  END IF;
  
  -- Add issues column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public'
    AND table_name = 'seo_audits' 
    AND column_name = 'issues'
  ) THEN
    ALTER TABLE seo_audits ADD COLUMN issues JSONB DEFAULT '[]';
  END IF;
  
  -- Add recommendations column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public'
    AND table_name = 'seo_audits' 
    AND column_name = 'recommendations'
  ) THEN
    ALTER TABLE seo_audits ADD COLUMN recommendations JSONB DEFAULT '[]';
  END IF;
  
  -- Add meta_data column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public'
    AND table_name = 'seo_audits' 
    AND column_name = 'meta_data'
  ) THEN
    ALTER TABLE seo_audits ADD COLUMN meta_data JSONB;
  END IF;
  
  -- Add raw_data column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public'
    AND table_name = 'seo_audits' 
    AND column_name = 'raw_data'
  ) THEN
    ALTER TABLE seo_audits ADD COLUMN raw_data JSONB;
  END IF;
END $$;

-- Create index for seo_audits
CREATE INDEX IF NOT EXISTS idx_seo_audits_website ON seo_audits(website_id);
CREATE INDEX IF NOT EXISTS idx_seo_audits_created ON seo_audits(created_at);

-- Fix automation_status enum - Add missing values
DO $$ 
BEGIN
  -- Check if automation_status enum exists and add missing values
  IF EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'automation_status'
  ) THEN
    -- Add 'queued' if it doesn't exist
    BEGIN
      ALTER TYPE automation_status ADD VALUE 'queued';
    EXCEPTION WHEN duplicate_object THEN null;
    END;
    
    -- Add 'waiting' if it doesn't exist
    BEGIN
      ALTER TYPE automation_status ADD VALUE 'waiting';
    EXCEPTION WHEN duplicate_object THEN null;
    END;
  END IF;
END $$;

-- If automation_status enum doesn't exist, check what the actual enum name is
-- Common alternatives: run_status, job_status, status
-- You may need to adjust the enum name above based on your actual schema

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_social_accounts_user ON social_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_social_posts_user ON social_posts(user_id);
CREATE INDEX IF NOT EXISTS idx_social_posts_status ON social_posts(status);
CREATE INDEX IF NOT EXISTS idx_backlinks_discovered ON backlinks(discovered_at);
CREATE INDEX IF NOT EXISTS idx_cms_integrations_user ON cms_integrations(user_id);
CREATE INDEX IF NOT EXISTS idx_cms_integrations_website ON cms_integrations(website_id);

-- OPTIONAL: Add alias enum values for automation types
-- This is only needed if you want to support 'audit', 'keyword', 'backlink' as aliases
-- The recommended approach is to use the correct enum values: 'seo_audit', 'keyword_tracking', 'backlink_check'
-- Uncomment below if you prefer to add alias values to the enum:

/*
-- Check current enum values
SELECT unnest(enum_range(NULL::automation_type))::text;

-- Add missing enum values (if automation_type enum exists)
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'automation_type') THEN
    -- Note: PostgreSQL doesn't allow IF NOT EXISTS for ALTER TYPE ADD VALUE
    -- These will fail silently if values already exist, or need to be wrapped in exception handling
    BEGIN
      ALTER TYPE automation_type ADD VALUE 'audit';
    EXCEPTION WHEN duplicate_object THEN null;
    END;
    
    BEGIN
      ALTER TYPE automation_type ADD VALUE 'keyword';
    EXCEPTION WHEN duplicate_object THEN null;
    END;
    
    BEGIN
      ALTER TYPE automation_type ADD VALUE 'backlink';
    EXCEPTION WHEN duplicate_object THEN null;
    END;
  END IF;
END $$;

-- Verify
SELECT unnest(enum_range(NULL::automation_type))::text;
*/