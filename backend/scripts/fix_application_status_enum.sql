-- Fix for "invalid input value for enum application_status: needs_clarification" error
-- Run this script in the Supabase SQL Editor

-- Add the missing value to the enum
ALTER TYPE application_status ADD VALUE IF NOT EXISTS 'needs_clarification';

-- Verify the change (optional)
-- SELECT enum_range(NULL::application_status);
