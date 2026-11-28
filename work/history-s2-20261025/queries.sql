-- name: hourly
SELECT strftime('%Y-%m-%d %H', CAST(event_at_utc / 1000 AS INTEGER) + 25200, 'unixepoch') AS hour_local,
       COUNT(*) AS terminal_rows,
       SUM(CASE WHEN status IN ('completed','completed_after_timeout') THEN 1 ELSE 0 END) AS completed,
       SUM(CASE WHEN dispensed_g IS NOT NULL THEN 1 ELSE 0 END) AS measured,
       SUM(CASE WHEN status IN ('completed','completed_after_timeout')
                 AND dispensed_g IS NULL THEN 1 ELSE 0 END) AS missing,
       SUM(CASE WHEN mass_status = 'unverified_access' THEN 1 ELSE 0 END) AS unverified,
       SUM(dispensed_g) AS grams_sum
FROM cycles
WHERE event_at_utc IS NOT NULL
  AND event_at_utc >= ? AND event_at_utc < ?
  AND event_time_quality = 'receipt_exact'
GROUP BY hour_local
ORDER BY hour_local;

-- name: daily
SELECT strftime('%Y-%m-%d', CAST(event_at_utc / 1000 AS INTEGER) + 25200, 'unixepoch') AS day_local,
       SUM(CASE WHEN status IN ('completed','completed_after_timeout') THEN 1 ELSE 0 END) AS completed,
       SUM(CASE WHEN dispensed_g IS NOT NULL THEN 1 ELSE 0 END) AS measured,
       SUM(CASE WHEN status IN ('completed','completed_after_timeout')
                 AND dispensed_g IS NULL THEN 1 ELSE 0 END) AS missing,
       SUM(CASE WHEN mass_status = 'unverified_access' THEN 1 ELSE 0 END) AS unverified,
       SUM(CASE WHEN late_ack = 1 THEN 1 ELSE 0 END) AS approx_time,
       SUM(dispensed_g) AS grams_sum
FROM cycles
WHERE event_at_utc IS NOT NULL
  AND event_at_utc >= ? AND event_at_utc < ?
GROUP BY day_local
ORDER BY day_local;

-- name: unknown_status_counts
SELECT status, COUNT(*) AS n
FROM commands
WHERE status IN ('timeout','resolved_unknown')
  AND COALESCE(ended_at_utc, created_at_utc) >= ?
  AND COALESCE(ended_at_utc, created_at_utc) < ?
GROUP BY status
ORDER BY status;

-- name: range_stats
SELECT SUM(CASE WHEN status IN ('completed','completed_after_timeout') THEN 1 ELSE 0 END) AS completed,
       SUM(CASE WHEN dispensed_g IS NOT NULL THEN 1 ELSE 0 END) AS measured,
       SUM(CASE WHEN status IN ('completed','completed_after_timeout')
                 AND dispensed_g IS NULL THEN 1 ELSE 0 END) AS missing,
       SUM(CASE WHEN mass_status = 'unverified_access' THEN 1 ELSE 0 END) AS unverified,
       SUM(CASE WHEN late_ack = 1 THEN 1 ELSE 0 END) AS approx_time,
       SUM(dispensed_g) AS grams_sum
FROM cycles
WHERE event_at_utc IS NOT NULL
  AND event_at_utc >= ? AND event_at_utc < ?;
