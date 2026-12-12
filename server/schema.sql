-- FOUNDER 온라인 랭킹 (Cloudflare D1)
-- runs: 제출된 결정 기록과 검증 진행 상태 (state = 재생 중간 상태 JSON)
CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  created INTEGER NOT NULL,
  iph TEXT NOT NULL,
  hash TEXT NOT NULL UNIQUE,
  gv TEXT NOT NULL,
  params TEXT NOT NULL,
  acts TEXT NOT NULL,
  claimed INTEGER,
  state TEXT,
  next INTEGER NOT NULL DEFAULT 0,
  steps INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  score INTEGER,
  err TEXT,
  ch TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS runs_iph ON runs (iph, created);

-- scores: 서버가 재생해서 확인한 점수만
CREATE TABLE IF NOT EXISTS scores (
  id TEXT PRIMARY KEY,
  created INTEGER NOT NULL,
  score INTEGER NOT NULL,
  name TEXT NOT NULL,
  founder TEXT NOT NULL,
  ind TEXT NOT NULL,
  diff TEXT NOT NULL,
  bg TEXT NOT NULL,
  cof TEXT NOT NULL,
  kind TEXT NOT NULL,
  month INTEGER NOT NULL,
  seed TEXT NOT NULL,
  daily TEXT NOT NULL DEFAULT '',
  week TEXT NOT NULL,
  gv TEXT NOT NULL,
  ch TEXT NOT NULL DEFAULT '',          -- 도전장으로 한 판이면 그 도전장(처음 판)의 id
  ranked INTEGER NOT NULL DEFAULT 1,    -- 0이면 순위표에는 없고 공유·도전장에만 (0점 파산)
  fate INTEGER NOT NULL DEFAULT 0,      -- 운명 모드 판이면 운명 번호
  fpct REAL NOT NULL DEFAULT 0,         -- 운명 판: 평행우주를 몇 % 이겼나 (fates.js 표 기준)
  day TEXT NOT NULL DEFAULT '',          -- 올라간 날 (한국 시간) YYYY-MM-DD · 기간별 순위표와 정리에 쓴다
  mon TEXT NOT NULL DEFAULT '',          -- YYYY-MM
  yr TEXT NOT NULL DEFAULT '',           -- YYYY
  pin INTEGER NOT NULL DEFAULT 0        -- 1이면 매일 정리에서 빼고 영구 보관 (손으로 지정)
);
CREATE INDEX IF NOT EXISTS scores_all ON scores (score DESC);
CREATE INDEX IF NOT EXISTS scores_ch ON scores (ch, score DESC);
CREATE INDEX IF NOT EXISTS scores_ind ON scores (ind, score DESC);
CREATE INDEX IF NOT EXISTS scores_daily ON scores (daily, score DESC);
CREATE INDEX IF NOT EXISTS scores_week ON scores (week, score DESC);
CREATE INDEX IF NOT EXISTS scores_fate ON scores (fate, fpct DESC);
CREATE INDEX IF NOT EXISTS scores_day ON scores (day, score DESC);
CREATE INDEX IF NOT EXISTS scores_mon ON scores (mon, score DESC);
CREATE INDEX IF NOT EXISTS scores_yr ON scores (yr, score DESC);
CREATE INDEX IF NOT EXISTS scores_created ON scores (created);

-- 플레이어 수 (가입 없음). 기기 번호는 게임이 무작위로 만든 16자 — 이름 · 연락처 같은 개인정보는 없다
-- devices: 한 번이라도 센 기기 (IP를 두지 않는다)
CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  first INTEGER NOT NULL
) WITHOUT ROWID;
-- live: 최근 신호. iph = 비밀 값을 섞어 가린 IP 앞 16자 (IP 하나가 「지금 플레이 중」을 부풀리지 못하게). 10분 지나면 지운다
CREATE TABLE IF NOT EXISTS live (
  id TEXT PRIMARY KEY,
  iph TEXT NOT NULL,
  t INTEGER NOT NULL
) WITHOUT ROWID;
-- IP 하나가 「지금」에 몇 대를 올렸는지 그 IP 줄만 읽고 세도록 (iph 는 IP가 바뀔 때만 고쳐 쓰므로 색인 쓰기는 드물다)
CREATE INDEX IF NOT EXISTS live_iph ON live (iph);
-- newdev: IP별 새 기기 수 제한용 (가린 IP · 시각). 이틀 지나면 지운다
CREATE TABLE IF NOT EXISTS newdev (
  iph TEXT NOT NULL,
  t INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS newdev_iph ON newdev (iph, t);
-- stats: 누적 플레이어 수 (행 하나)
CREATE TABLE IF NOT EXISTS stats (
  k TEXT PRIMARY KEY,
  v INTEGER NOT NULL
);
INSERT OR IGNORE INTO stats (k, v) VALUES ('players', 0);
