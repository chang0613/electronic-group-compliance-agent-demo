import mysql from "mysql2/promise";
import { dbConfig, rootDbConfig } from "./config.js";

let pool;

export async function createRootConnection() {
  return mysql.createConnection(rootDbConfig);
}

export function getPool() {
  if (!pool) {
    pool = mysql.createPool(dbConfig);
  }
  return pool;
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}
