import "dotenv/config";
import { defaults, Pool, types, type PoolClient } from "pg";
import { env } from "@/config/env";

// The tables save times without a time zone, so read and write them all as UTC.
types.setTypeParser(types.builtins.TIMESTAMP, (value) => new Date(`${value}Z`));
defaults.parseInputDatesAsUTC = true;

export const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  onConnect: async (client) => {
    await client.query("SET TIME ZONE 'UTC'");
  },
});

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL pool error:", error);
});

export type Db = Pool | PoolClient;

export async function withTransaction<T>(
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function connectDatabase(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("SELECT 1");
    console.log("Connected to PostgreSQL successfully.");
  } finally {
    client.release();
  }
}
