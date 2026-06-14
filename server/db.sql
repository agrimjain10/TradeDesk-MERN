-- TradeSim MySQL schema
CREATE DATABASE IF NOT EXISTS tradesim_app
  DEFAULT CHARACTER SET utf8mb4 DEFAULT COLLATE utf8mb4_general_ci;
USE tradesim_app;

CREATE TABLE IF NOT EXISTS users (
  id INT NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  password VARCHAR(50) NOT NULL,
  balance DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  is_admin TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY username (username)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS holdings (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  stock_name VARCHAR(100) NOT NULL,
  quantity INT NOT NULL DEFAULT 0,
  buy_price DECIMAL(12,2) NOT NULL,
  instrument_key VARCHAR(120) DEFAULT NULL,
  display_name VARCHAR(120) DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY unique_holding (user_id, instrument_key)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS price_history (
  id INT NOT NULL AUTO_INCREMENT,
  stock_name VARCHAR(100) NOT NULL,
  price DECIMAL(12,2) NOT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS trades (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  instrument_key VARCHAR(120) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  side VARCHAR(10) NOT NULL,
  quantity INT NOT NULL,
  price DECIMAL(12,2) NOT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS watchlist (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  symbol VARCHAR(40) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY user_symbol_unique (user_id, symbol)
) ENGINE=InnoDB;

INSERT IGNORE INTO users (id, username, password, balance, is_admin) VALUES (1, 'agrim', '123', 100000.00, 1);
