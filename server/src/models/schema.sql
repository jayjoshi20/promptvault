CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(36) PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  gemini_api_key VARCHAR(1024),
  groq_api_key VARCHAR(1024),
  workspace_api_key VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

CREATE TABLE IF NOT EXISTS projects (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id);

CREATE TABLE IF NOT EXISTS prompts (
  id VARCHAR(36) PRIMARY KEY,
  project_id VARCHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  evaluation_rubric TEXT,
  min_score INTEGER DEFAULT 70,
  production_model VARCHAR(32),
  required_variables TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id)
);

CREATE INDEX IF NOT EXISTS idx_prompts_project_id ON prompts(project_id);

CREATE TABLE IF NOT EXISTS prompt_versions (
  id VARCHAR(36) PRIMARY KEY,
  prompt_id VARCHAR(36) NOT NULL,
  version_number INT NOT NULL,
  content TEXT NOT NULL,
  description VARCHAR(255),
  is_active BOOLEAN DEFAULT FALSE,
  temperature REAL,
  max_tokens INT,
  top_p REAL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (prompt_id) REFERENCES prompts(id)
);

CREATE INDEX IF NOT EXISTS idx_prompt_versions_prompt_id ON prompt_versions(prompt_id);

CREATE TABLE IF NOT EXISTS test_results (
  id VARCHAR(36) PRIMARY KEY,
  prompt_version_id VARCHAR(36) NOT NULL,
  model VARCHAR(100) NOT NULL,
  input_variables TEXT,
  output TEXT NOT NULL,
  latency_ms INT NOT NULL,
  tokens_used INT,
  score INT,
  score_rationale TEXT,
  criterion_scores TEXT,
  case_id VARCHAR(36),
  suite_run_id VARCHAR(36),
  side VARCHAR(16),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (prompt_version_id) REFERENCES prompt_versions(id)
);

CREATE INDEX IF NOT EXISTS idx_test_results_prompt_version_id ON test_results(prompt_version_id);

CREATE TABLE IF NOT EXISTS prompt_cases (
  id VARCHAR(36) PRIMARY KEY,
  prompt_id VARCHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  variables TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (prompt_id) REFERENCES prompts(id)
);

CREATE INDEX IF NOT EXISTS idx_prompt_cases_prompt_id ON prompt_cases(prompt_id);

CREATE TABLE IF NOT EXISTS suite_runs (
  id VARCHAR(36) PRIMARY KEY,
  prompt_id VARCHAR(36) NOT NULL,
  version_id VARCHAR(36) NOT NULL,
  baseline_version_id VARCHAR(36),
  model VARCHAR(32) NOT NULL,
  min_score INTEGER NOT NULL,
  passed BOOLEAN DEFAULT FALSE,
  candidate_average REAL,
  baseline_average REAL,
  summary TEXT,
  case_results TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (prompt_id) REFERENCES prompts(id),
  FOREIGN KEY (version_id) REFERENCES prompt_versions(id)
);

CREATE INDEX IF NOT EXISTS idx_suite_runs_version_id ON suite_runs(version_id);

CREATE TABLE IF NOT EXISTS promotions (
  id VARCHAR(36) PRIMARY KEY,
  prompt_id VARCHAR(36) NOT NULL,
  version_id VARCHAR(36) NOT NULL,
  previous_version_id VARCHAR(36),
  suite_run_id VARCHAR(36),
  model VARCHAR(32),
  kind VARCHAR(16) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (prompt_id) REFERENCES prompts(id)
);

CREATE INDEX IF NOT EXISTS idx_promotions_prompt_id ON promotions(prompt_id);

CREATE TABLE IF NOT EXISTS production_calls (
  id VARCHAR(36) PRIMARY KEY,
  prompt_id VARCHAR(36) NOT NULL,
  version_id VARCHAR(36),
  user_id VARCHAR(36) NOT NULL,
  model VARCHAR(32),
  variables TEXT,
  output TEXT,
  latency_ms INT,
  tokens_used INT,
  status VARCHAR(16) NOT NULL,
  error TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (prompt_id) REFERENCES prompts(id)
);

CREATE INDEX IF NOT EXISTS idx_production_calls_prompt_id ON production_calls(prompt_id);
