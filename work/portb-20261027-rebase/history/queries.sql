-- name: range-rows
-- One row per cycle, half-open [startUtc, endUtc), ordered newest first.
-- source is explicit attribution; legacy NULL/empty/invalid becomes 'unknown'.
-- dispensed_g is passed through unchanged: NULL stays NULL (never 0).
SELECT
  c.request_id,
  CASE
    WHEN c.source IN ('manual', 'schedule') THEN c.source
    ELSE 'unknown'
  END AS source,
  c.status AS command_status,
  c.reason,
  cy.status AS cycle_status,
  cy.accepted_at_utc AS cycle_accepted_at_utc,
  cy.dispensed_g,
  cy.mass_status,
  cy.net_bowl_delta_g,
  cy.event_at_utc,
  cy.event_time_quality,
  cy.late_ack,
  cy.accepted_time_source
FROM commands c
JOIN cycles cy ON cy.request_id = c.request_id
WHERE cy.event_at_utc IS NOT NULL
  AND cy.event_at_utc >= $start
  AND cy.event_at_utc < $end
ORDER BY cy.event_at_utc DESC, c.request_id ASC;
