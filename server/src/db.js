import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "tradesim_app",
  waitForConnections: true,
  connectionLimit: 10,
  charset: "utf8mb4_general_ci",
});

// Make sure base tables + default user exist on boot
export async function initDatabase() {
  const conn = await pool.getConnection();
  try {
    await conn.query(`CREATE TABLE IF NOT EXISTS users (
      id INT NOT NULL AUTO_INCREMENT, username VARCHAR(50) NOT NULL,
      password VARCHAR(50) NOT NULL, balance DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      is_admin TINYINT(1) NOT NULL DEFAULT 0,
      PRIMARY KEY (id), UNIQUE KEY username (username)) ENGINE=InnoDB`);
    // make sure is_admin exists even on older databases
    const [cols] = await conn.query("SHOW COLUMNS FROM users LIKE 'is_admin'");
    if (cols.length === 0) {
      await conn.query("ALTER TABLE users ADD COLUMN is_admin TINYINT(1) NOT NULL DEFAULT 0");
    }
    await conn.query(`CREATE TABLE IF NOT EXISTS holdings (
      id INT NOT NULL AUTO_INCREMENT, user_id INT NOT NULL, stock_name VARCHAR(100) NOT NULL,
      quantity INT NOT NULL DEFAULT 0, buy_price DECIMAL(12,2) NOT NULL,
      instrument_key VARCHAR(120) DEFAULT NULL, display_name VARCHAR(120) DEFAULT NULL,
      PRIMARY KEY (id), UNIQUE KEY unique_holding (user_id, instrument_key)) ENGINE=InnoDB`);
    await conn.query(`CREATE TABLE IF NOT EXISTS price_history (
      id INT NOT NULL AUTO_INCREMENT, stock_name VARCHAR(100) NOT NULL,
      price DECIMAL(12,2) NOT NULL, created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id)) ENGINE=InnoDB`);
    await conn.query(`CREATE TABLE IF NOT EXISTS trades (
      id INT NOT NULL AUTO_INCREMENT, user_id INT NOT NULL, instrument_key VARCHAR(120) NOT NULL,
      display_name VARCHAR(120) NOT NULL, side VARCHAR(10) NOT NULL, quantity INT NOT NULL,
      price DECIMAL(12,2) NOT NULL, created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id)) ENGINE=InnoDB`);
    await conn.query(`CREATE TABLE IF NOT EXISTS watchlist (
      id INT NOT NULL AUTO_INCREMENT, user_id INT NOT NULL, symbol VARCHAR(40) NOT NULL,
      display_name VARCHAR(120) NOT NULL, created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id), UNIQUE KEY user_symbol_unique (user_id, symbol)) ENGINE=InnoDB`);

    const [rows] = await conn.query("SELECT COUNT(*) AS total FROM users");
    if (rows[0].total === 0) {
      await conn.query(
        "INSERT INTO users (username, password, balance, is_admin) VALUES ('agrim', '123', 100000.00, 1)"
      );
    }
    console.log("Database ready.");
  } finally {
    conn.release();
  }
}

export default pool;
