CREATE TABLE IF NOT EXISTS commands (
  request_id      TEXT PRIMARY KEY,
  status          TEXT NOT NULL,
  reason          TEXT,
  accepted_at_utc INTEGER,
  ended_at_utc    INTEGER,
  created_at_utc  INTEGER,
  source          TEXT
);
CREATE TABLE IF NOT EXISTS cycles (
  request_id          TEXT PRIMARY KEY,
  status              TEXT NOT NULL,
  accepted_at_utc     INTEGER NOT NULL,
  dispensed_g         REAL,
  mass_status         TEXT,
  net_bowl_delta_g    REAL,
  event_at_utc        INTEGER,
  event_time_quality  TEXT,
  late_ack            INTEGER DEFAULT 0,
  accepted_time_source TEXT
);
CREATE INDEX IF NOT EXISTS idx_commands_source ON commands(source);
CREATE INDEX IF NOT EXISTS idx_cycles_event_at ON cycles(event_at_utc);
