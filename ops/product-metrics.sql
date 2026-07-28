WITH
event_counts AS (
  SELECT
    COUNT(DISTINCT CASE WHEN name = 'visited' THEN session_id END) AS users,
    COUNT(DISTINCT CASE WHEN name = 'share_copied' THEN context END) AS shared_bouquets,
    COUNT(DISTINCT CASE WHEN name = 'returned' THEN session_id END) AS returned,
    COUNT(DISTINCT CASE
      WHEN name = 'visited' AND occurred_on >= date('now', '-6 days') THEN session_id
    END) AS users_7d
  FROM product_events
),
bouquet_counts AS (
  SELECT
    COUNT(CASE WHEN status <> 'hidden' THEN 1 END) AS bouquets_created,
    COUNT(CASE WHEN status = 'closed' THEN 1 END) AS closed_bouquets,
    COUNT(CASE WHEN status <> 'hidden' AND revealed_at IS NOT NULL THEN 1 END)
      AS revealed_bouquets,
    COUNT(CASE
      WHEN status <> 'hidden' AND created_at >= unixepoch() - (7 * 86400) THEN 1
    END) AS bouquets_7d
  FROM bouquets
),
bloom_counts AS (
  SELECT
    COUNT(*) AS blooms_saved,
    COUNT(DISTINCT blooms.bouquet_id) AS bouquets_with_blooms
  FROM blooms
  JOIN bouquets ON bouquets.id = blooms.bouquet_id
  WHERE blooms.is_hidden = 0 AND bouquets.status <> 'hidden'
),
ten_bloom_bouquets AS (
  SELECT COUNT(*) AS bouquets_with_ten_blooms
  FROM (
    SELECT blooms.bouquet_id
    FROM blooms
    JOIN bouquets ON bouquets.id = blooms.bouquet_id
    WHERE blooms.is_hidden = 0 AND bouquets.status <> 'hidden'
    GROUP BY blooms.bouquet_id
    HAVING COUNT(*) >= 10
  )
),
repeat_organizers AS (
  SELECT COUNT(*) AS repeat_organizers
  FROM (
    SELECT creator_session_id
    FROM bouquets
    WHERE status <> 'hidden'
    GROUP BY creator_session_id
    HAVING COUNT(*) >= 2
  )
)
SELECT
  event_counts.*,
  bouquet_counts.*,
  bloom_counts.*,
  ten_bloom_bouquets.bouquets_with_ten_blooms,
  repeat_organizers.repeat_organizers
FROM event_counts, bouquet_counts, bloom_counts,
  ten_bloom_bouquets, repeat_organizers;
