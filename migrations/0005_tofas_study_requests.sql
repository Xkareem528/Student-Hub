CREATE TABLE IF NOT EXISTS tofas_access_codes (
  id TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL DEFAULT 'كود TOFAS',
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS tofas_requests (
  id TEXT PRIMARY KEY,
  access_code_id TEXT NOT NULL,
  topic TEXT NOT NULL,
  exam_date TEXT NOT NULL,
  exam_time TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (access_code_id) REFERENCES tofas_access_codes(id)
);
CREATE INDEX IF NOT EXISTS idx_tofas_requests_created_at ON tofas_requests(created_at);
