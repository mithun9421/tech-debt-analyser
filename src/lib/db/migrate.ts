import postgres from "postgres";

export async function ensureTablesExist() {
  const sql = postgres(process.env.POSTGRES_URL!, { prepare: false });
  await sql`
    CREATE TABLE IF NOT EXISTS scans (
      id VARCHAR(36) PRIMARY KEY,
      user_id TEXT NOT NULL,
      repo_url TEXT,
      repo_name TEXT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'pending',
      debt_score INTEGER,
      result JSONB,
      logs JSONB DEFAULT '[]'::jsonb,
      scan_depth VARCHAR(10) NOT NULL DEFAULT 'quick',
      model VARCHAR(10) NOT NULL DEFAULT 'sonnet',
      created_at TIMESTAMP DEFAULT NOW() NOT NULL,
      updated_at TIMESTAMP DEFAULT NOW() NOT NULL
    )
  `;
  await sql.end();
}
