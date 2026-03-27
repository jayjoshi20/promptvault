CREATE TABLE users (
  id VARCHAR(36) PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  gemini_api_key VARCHAR(255),
  groq_api_key VARCHAR(255),
  workspace_api_key VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);

CREATE TABLE projects (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX idx_projects_user_id ON projects(user_id);

CREATE TABLE prompts (
  id VARCHAR(36) PRIMARY KEY,
  project_id VARCHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  evaluation_rubric TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id)
);

CREATE INDEX idx_prompts_project_id ON prompts(project_id);

CREATE TABLE prompt_versions (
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

CREATE INDEX idx_prompt_versions_prompt_id ON prompt_versions(prompt_id);

CREATE TABLE test_results (
  id VARCHAR(36) PRIMARY KEY,
  prompt_version_id VARCHAR(36) NOT NULL,
  model VARCHAR(100) NOT NULL,
  input_variables TEXT,
  output TEXT NOT NULL,
  latency_ms INT NOT NULL,
  tokens_used INT,
  score INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (prompt_version_id) REFERENCES prompt_versions(id)
);

CREATE INDEX idx_test_results_prompt_version_id ON test_results(prompt_version_id);
