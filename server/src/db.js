import mysql from "mysql2/promise";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || process.env.MYSQLHOST || "localhost",
  port: Number(process.env.DB_PORT || process.env.MYSQLPORT || 3306),
  user: process.env.DB_USER || process.env.MYSQLUSER || "root",
  password: process.env.DB_PASSWORD || process.env.MYSQLPASSWORD || "",
  database: process.env.DB_NAME || process.env.MYSQLDATABASE || "tradesim_app",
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
      password VARCHAR(255) NOT NULL, balance DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      is_admin TINYINT(1) NOT NULL DEFAULT 0,
      PRIMARY KEY (id), UNIQUE KEY username (username)) ENGINE=InnoDB`);
    // make sure is_admin exists even on older databases
    const [cols] = await conn.query("SHOW COLUMNS FROM users LIKE 'is_admin'");
    if (cols.length === 0) {
      await conn.query("ALTER TABLE users ADD COLUMN is_admin TINYINT(1) NOT NULL DEFAULT 0");
    }
    await conn.query("ALTER TABLE users MODIFY password VARCHAR(255) NOT NULL");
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
      const username = process.env.ADMIN_USERNAME || (process.env.NODE_ENV === "production" ? "" : "agrim");
      const password = process.env.ADMIN_PASSWORD || (process.env.NODE_ENV === "production" ? "" : "123");
      if (!username || !password) {
        throw new Error("ADMIN_USERNAME and ADMIN_PASSWORD are required for an empty production database.");
      }
      const passwordHash = await bcrypt.hash(password, 12);
      await conn.query(
        "INSERT INTO users (username, password, balance, is_admin) VALUES (?, ?, ?, 1)",
        [username, passwordHash, Number(process.env.STARTING_BALANCE || 100000)]
      );
    }
    console.log("Database ready.");
  } finally {
    conn.release();
  }
}

export default pool;
