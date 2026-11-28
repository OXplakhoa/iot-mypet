-- Port B candidate migration: source attribution for the command ledger.
-- Existing rows get NULL; the range-rows query maps NULL/empty/invalid to 'unknown'.
ALTER TABLE commands ADD COLUMN source TEXT;
CREATE INDEX IF NOT EXISTS idx_commands_source ON commands(source);
CREATE INDEX IF NOT EXISTS idx_cycles_event_at ON cycles(event_at_utc);
