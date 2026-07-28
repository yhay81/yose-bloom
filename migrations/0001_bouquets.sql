PRAGMA foreign_keys = ON;

CREATE TABLE bouquets (
  id TEXT PRIMARY KEY,
  owner_token_hash TEXT NOT NULL,
  reveal_token_hash TEXT NOT NULL,
  creator_session_id TEXT NOT NULL,
  recipient TEXT NOT NULL CHECK (length(recipient) BETWEEN 1 AND 30),
  occasion TEXT NOT NULL CHECK (
    occasion IN ('farewell', 'birthday', 'thanks', 'graduation', 'cheer', 'other')
  ),
  prompt TEXT NOT NULL DEFAULT '' CHECK (length(prompt) <= 100),
  theme TEXT NOT NULL CHECK (theme IN ('garden', 'sunset', 'meadow', 'night')),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'closed', 'hidden')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  expires_at INTEGER NOT NULL,
  revealed_at INTEGER
);

CREATE INDEX bouquets_expiry_idx ON bouquets (expires_at);

CREATE TABLE blooms (
  id TEXT PRIMARY KEY,
  bouquet_id TEXT NOT NULL REFERENCES bouquets(id) ON DELETE CASCADE,
  edit_token_hash TEXT NOT NULL,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 20),
  message TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 140),
  flower TEXT NOT NULL CHECK (
    flower IN ('cosmos', 'tulip', 'daisy', 'poppy', 'bell', 'leaf')
  ),
  is_hidden INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden IN (0, 1)),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX blooms_bouquet_idx ON blooms (bouquet_id, created_at, id);

CREATE TABLE reports (
  bouquet_id TEXT NOT NULL REFERENCES bouquets(id) ON DELETE CASCADE,
  reporter_session_id TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('spam', 'unsafe', 'other')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (bouquet_id, reporter_session_id)
);

CREATE TABLE product_events (
  session_id TEXT NOT NULL,
  name TEXT NOT NULL CHECK (
    name IN (
      'visited',
      'bouquet_created',
      'contribution_saved',
      'share_copied',
      'bouquet_closed',
      'reveal_opened',
      'returned'
    )
  ),
  context TEXT NOT NULL DEFAULT '',
  occurred_on TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE (session_id, name, context, occurred_on)
);

CREATE INDEX product_events_date_idx ON product_events (occurred_on, name);
