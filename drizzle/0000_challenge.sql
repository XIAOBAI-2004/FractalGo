CREATE TABLE players (
  nickname TEXT PRIMARY KEY,
  display TEXT NOT NULL,
  owner TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE games (
  id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL REFERENCES players(nickname),
  model TEXT NOT NULL CHECK (model IN ('A','B','D','U')),
  side INTEGER NOT NULL CHECK (side IN (1,2)),
  won INTEGER CHECK (won IN (0,1)),
  finished_at INTEGER
);
--> statement-breakpoint
CREATE INDEX games_by_model ON games(model, nickname, won) WHERE won IS NOT NULL;
