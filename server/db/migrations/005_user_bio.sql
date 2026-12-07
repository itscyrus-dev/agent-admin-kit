-- 005_user_bio.sql
-- Add personal bio column to users table for self-service profile center

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '';
