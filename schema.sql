CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company TEXT NOT NULL CHECK (length(trim(company)) > 0),
  job_title TEXT NOT NULL CHECK (length(trim(job_title)) > 0),
  status TEXT NOT NULL DEFAULT 'interested'
    CHECK (status IN (
      'interested', 'applied', 'interviewing',
      'offered', 'rejected', 'withdrawn'
    )),
  location TEXT NOT NULL DEFAULT '',
  job_url TEXT NOT NULL DEFAULT '',
  salary_range TEXT NOT NULL DEFAULT '',
  applied_date TEXT,
  deadline TEXT,
  interview_date TEXT,
  follow_up_date TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
