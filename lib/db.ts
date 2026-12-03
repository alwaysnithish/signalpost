import { Pool } from "@neondatabase/serverless";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export const q = async <T = any>(
  text: string,
  params: any[] = []
): Promise<T[]> => {
  const result = await pool.query(text, params);
  return result.rows as T[];
};
