export const DB_HOST = process.env.DB_HOST ?? "127.0.0.1";
export const DB_PORT = Number(process.env.DB_PORT ?? "3306");
export const DB_USER = process.env.DB_USER ?? "root";
export const DB_PASSWORD = process.env.DB_PASSWORD ?? "catchy0613";
export const DB_NAME = process.env.DB_NAME ?? "compliance_agent";
export const API_PORT = Number(process.env.API_PORT ?? "3007");

export const rootDbConfig = {
  host: DB_HOST,
  port: DB_PORT,
  user: DB_USER,
  password: DB_PASSWORD,
  multipleStatements: true,
};

export const dbConfig = {
  ...rootDbConfig,
  database: DB_NAME,
  charset: "utf8mb4",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
};
