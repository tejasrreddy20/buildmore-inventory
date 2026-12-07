CREATE DATABASE IF NOT EXISTS buildmore_inventory;
USE buildmore_inventory;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  display_name VARCHAR(100) NOT NULL,
  username VARCHAR(60) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('ADMIN', 'STAFF') NOT NULL DEFAULT 'STAFF',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sku VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'Building Material',
  qty INT NOT NULL DEFAULT 0,
  min_qty INT NOT NULL DEFAULT 0,
  amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tx_date DATE NOT NULL,
  tx_type ENUM('IN', 'OUT') NOT NULL,
  sku VARCHAR(40) NOT NULL,
  product_name VARCHAR(200) NOT NULL,
  qty INT NOT NULL,
  note VARCHAR(255) DEFAULT '',
  created_by VARCHAR(60) DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT IGNORE INTO users (display_name, username, password_hash, role) VALUES
  ('Buildmore Administrator', 'admin', '$2b$10$8K1p/a0dL1LXMIgoEDFrwOfx6G7h8Z2n9z5o2q6w9y3x1v4u7t2r6', 'ADMIN'),
  ('Store Staff', 'staff', '$2b$10$8K1p/a0dL1LXMIgoEDFrwOfx6G7h8Z2n9z5o2q6w9y3x1v4u7t2r6', 'STAFF');

INSERT IGNORE INTO products (sku, name, category, qty, min_qty, amount) VALUES
  ('TIL-01', 'Vitrified Floor Tile 2x2', 'Tiles', 0, 0, 0.00),
  ('SAN-02', 'One-Piece Water Closet', 'Sanitaryware', 0, 0, 0.00),
  ('PLM-03', 'CPVC Ball Valve 1 in', 'Plumbing', 0, 0, 0.00),
  ('PNT-04', 'Interior Emulsion 20L', 'Paints', 0, 0, 0.00),
  ('HW-05', 'SS Bathroom Mixer Set', 'Hardware', 0, 0, 0.00),
  ('CEM-06', 'OPC 53 Grade Cement Bag', 'Building Material', 0, 0, 0.00);
