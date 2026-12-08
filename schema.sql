CREATE DATABASE IF NOT EXISTS buildmore_inventory;
USE buildmore_inventory;

CREATE TABLE IF NOT EXISTS warehouses (
  id VARCHAR(40) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  location VARCHAR(150) NOT NULL DEFAULT '',
  capacity INT NOT NULL DEFAULT 5000
);

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  display_name VARCHAR(100) NOT NULL,
  username VARCHAR(60) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('ADMIN', 'STAFF') NOT NULL DEFAULT 'STAFF',
  assigned_warehouse VARCHAR(40) NOT NULL DEFAULT 'wh_1',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  warehouse_id VARCHAR(40) NOT NULL DEFAULT 'wh_1',
  sku VARCHAR(40) NOT NULL,
  name VARCHAR(200) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'Building Material',
  qty INT NOT NULL DEFAULT 0,
  min_qty INT NOT NULL DEFAULT 0,
  amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_wh_sku (warehouse_id, sku)
);

CREATE TABLE IF NOT EXISTS transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  warehouse_id VARCHAR(40) NOT NULL DEFAULT 'wh_1',
  tx_date DATE NOT NULL,
  tx_type ENUM('IN', 'OUT') NOT NULL,
  sku VARCHAR(40) NOT NULL,
  product_name VARCHAR(200) NOT NULL,
  qty INT NOT NULL,
  note VARCHAR(255) DEFAULT '',
  created_by VARCHAR(60) DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT IGNORE INTO warehouses (id, name, location, capacity) VALUES
  ('wh_1', 'Warehouse 1 (Hosakote)', 'Hosakote, Bengaluru', 5000),
  ('wh_2', 'Warehouse 2 (Whitefield)', 'Whitefield, Bengaluru', 5000),
  ('wh_3', 'Warehouse 3 (KR Puram)', 'KR Puram, Bengaluru', 5000);
