PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 2000;

CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL);
INSERT INTO schema_version(version)
  SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM schema_version);

-- status uses the flow literals only: accepted | completed | rejected | timeout
-- completed_after_timeout | rejected_after_timeout | resolved_unknown.
CREATE TABLE IF NOT EXISTS cycles (
  request_id            TEXT PRIMARY KEY,
  source                TEXT NOT NULL,
  status                TEXT NOT NULL,
  reason                TEXT,
  accepted_at_utc       INTEGER NOT NULL,
  accepted_time_source  TEXT,
  terminal_at_utc       INTEGER,
  event_at_utc          INTEGER,
  event_time_source     TEXT,
  event_time_quality    TEXT,
  late_ack              INTEGER NOT NULL DEFAULT 0,
  before_g              REAL,
  after_g               REAL,
  net_bowl_delta_g      REAL,
  dispensed_g           REAL,
  mass_status           TEXT,
  access_mode           TEXT,
  access_confirmed_by   TEXT,
  cal_version           INTEGER,
  boot_id               TEXT,
  device_time_sync      INTEGER,
  recorded_at_utc       INTEGER NOT NULL,
  raw                   TEXT,
  CHECK (dispensed_g IS NULL OR dispensed_g >= 0),
  CHECK (status IN ('accepted','completed','rejected','timeout',
                    'completed_after_timeout','rejected_after_timeout','resolved_unknown'))
);

CREATE TABLE IF NOT EXISTS events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  boot_id      TEXT,
  msg_seq      INTEGER,
  event        TEXT NOT NULL,
  level_pct    REAL,
  request_id   TEXT,
  event_at_utc INTEGER NOT NULL,
  UNIQUE (boot_id, msg_seq, event)
);

CREATE TABLE IF NOT EXISTS commands (
  request_id      TEXT PRIMARY KEY,
  source          TEXT,
  status          TEXT NOT NULL,
  ttl_ms          INTEGER,
  created_at_utc  INTEGER NOT NULL,
  accepted_at_utc INTEGER,
  ended_at_utc    INTEGER,
  note            TEXT,
  CHECK (status IN ('pending','accepted','completed','rejected','timeout',
                    'completed_after_timeout','rejected_after_timeout','resolved_unknown'))
);
