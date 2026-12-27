// Load the variables from the .env file
import "dotenv/config";
// PostgreSQL connection pool and the type of one connection
import { Pool, type PoolClient } from "pg";
// Checked settings of the app
import { env } from "@/config/env";

// A pool keeps connections open and shares them between requests
export const pool = new Pool({
  // Address of the database
  connectionString: env.databaseUrl,
  // At most 10 connections at once
  max: 10,
  // Close a connection that is unused for 30 seconds
  idleTimeoutMillis: 30000,
  // Give up if connecting takes more than 10 seconds
  connectionTimeoutMillis: 10000,
});

// Runs when an idle connection breaks
pool.on("error", (error) => {
  // Log the error instead of crashing the server
  console.error("Unexpected PostgreSQL pool error:", error);
});

// A query can run on the pool or on one connection (inside a transaction)
export type Db = Pool | PoolClient;

// Runs several queries as one unit: all of them are saved, or none
export async function withTransaction<T>(
  // The function that runs the queries
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  // Take one connection from the pool
  const client = await pool.connect();
  try {
    // Start the transaction
    await client.query("BEGIN");
    // Run the queries
    const result = await work(client);
    // Save all the changes
    await client.query("COMMIT");
    // Give back what the function returned
    return result;
  } catch (error) {
    // Something failed: undo all the changes
    await client.query("ROLLBACK");
    // Pass the error on to the caller
    throw error;
  } finally {
    // Always give the connection back to the pool
    client.release();
  }
}

// Checks that the database can be reached when the server starts
export async function connectDatabase(): Promise<void> {
  // Take one connection from the pool
  const client = await pool.connect();
  try {
    // Run a tiny query as a test
    await client.query("SELECT 1");
    // The query worked, so we are connected
    console.log("Connected to PostgreSQL successfully.");
  } finally {
    // Always give the connection back to the pool
    client.release();
  }
}
