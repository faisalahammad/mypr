-- Migration 007: Show every repository by default
-- Repos used to start hidden, so a hidden repo did not mean the user chose to
-- hide it. Turn them all on once; from now on is_active = false only comes
-- from the user switching a repo off in Settings, and sync keeps that choice.

ALTER TABLE public.repositories
  ALTER COLUMN is_active SET DEFAULT TRUE;

UPDATE public.repositories
  SET is_active = TRUE
  WHERE is_active = FALSE;
