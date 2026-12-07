{\rtf1\ansi\ansicpg1252\cocoartf2870
\cocoatextscaling0\cocoaplatform0{\fonttbl\f0\fswiss\fcharset0 Helvetica;}
{\colortbl;\red255\green255\blue255;}
{\*\expandedcolortbl;;}
\paperw11900\paperh16840\margl1440\margr1440\vieww29200\viewh17740\viewkind0
\pard\tx720\tx1440\tx2160\tx2880\tx3600\tx4320\tx5040\tx5760\tx6480\tx7200\tx7920\tx8640\pardirnatural\partightenfactor0

\f0\fs24 \cf0 require("dotenv").config();\
const express = require("express");\
const cors = require("cors");\
const jwt = require("jsonwebtoken");\
const bcrypt = require("bcrypt");\
const mysql = require("mysql2/promise");\
const path = require("path");\
\
const app = express();\
const PORT = process.env.PORT || 5000;\
const JWT_SECRET = process.env.JWT_SECRET || "buildmore_secret_key_change_in_prod";\
\
app.use(cors());\
app.use(express.json(\{ limit: "10mb" \}));\
app.use(express.static(path.join(__dirname, "public")));\
\
const pool = mysql.createPool(\{\
  host: process.env.DB_HOST || "localhost",\
  user: process.env.DB_USER || "root",\
  password: process.env.DB_PASSWORD || "",\
  database: process.env.DB_NAME || "buildmore_inventory",\
  waitForConnections: true,\
  connectionLimit: 10\
\});\
\
function authMiddleware(req, res, next) \{\
  const header = req.headers.authorization || "";\
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;\
  if (!token) return res.status(401).json(\{ error: "Missing token" \});\
\
  try \{\
    req.user = jwt.verify(token, JWT_SECRET);\
    next();\
  \} catch (err) \{\
    return res.status(401).json(\{ error: "Invalid or expired token" \});\
  \}\
\}\
\
// Login (supports bcrypt hash or demo plain-text "123" seed fallback)\
app.post("/api/auth/login", async (req, res) => \{\
  try \{\
    const \{ role, username, password \} = req.body;\
    const [rows] = await pool.query(\
      "SELECT id, display_name, username, password_hash, role FROM users WHERE LOWER(username) = LOWER(?) AND role = ?",\
      [String(username || "").trim(), String(role || "").trim()]\
    );\
    const user = rows[0];\
    if (!user) return res.status(401).json(\{ error: "Invalid credentials" \});\
\
    let valid = false;\
    try \{\
      valid = await bcrypt.compare(String(password), user.password_hash);\
    \} catch (_) \{\
      valid = false;\
    \}\
    if (!valid && String(password) === "123" && user.username.toLowerCase() === String(username).toLowerCase()) \{\
      valid = true;\
    \}\
\
    if (!valid) return res.status(401).json(\{ error: "Invalid credentials" \});\
\
    const token = jwt.sign(\
      \{ id: user.id, username: user.username, role: user.role, displayName: user.display_name \},\
      JWT_SECRET,\
      \{ expiresIn: "8h" \}\
    );\
\
    res.json(\{\
      token,\
      user: \{\
        id: user.id,\
        username: user.username,\
        role: user.role,\
        displayName: user.display_name\
      \}\
    \});\
  \} catch (err) \{\
    res.status(500).json(\{ error: err.message \});\
  \}\
\});\
\
// Get full snapshot (products + transactions + users)\
app.get("/api/snapshot", authMiddleware, async (req, res) => \{\
  try \{\
    const [products] = await pool.query("SELECT id, sku, name, category, qty, min_qty AS min, amount AS price FROM products ORDER BY id ASC");\
    const [transactions] = await pool.query("SELECT id, DATE_FORMAT(tx_date, '%Y-%m-%d') AS date, tx_type AS type, sku, product_name AS name, qty, note FROM transactions ORDER BY id DESC");\
    const [users] = await pool.query("SELECT id, display_name AS displayName, username, role FROM users ORDER BY id ASC");\
    res.json(\{ products, transactions, users \});\
  \} catch (err) \{\
    res.status(500).json(\{ error: err.message \});\
  \}\
\});\
\
// Create or update product\
app.post("/api/products", authMiddleware, async (req, res) => \{\
  try \{\
    const \{ id, sku, name, category, qty, min, price \} = req.body;\
    if (id) \{\
      await pool.query(\
        "UPDATE products SET sku = ?, name = ?, category = ?, qty = ?, min_qty = ?, amount = ? WHERE id = ?",\
        [sku, name, category, Number(qty) || 0, Number(min) || 0, Number(price) || 0, id]\
      );\
    \} else \{\
      await pool.query(\
        "INSERT INTO products (sku, name, category, qty, min_qty, amount) VALUES (?, ?, ?, ?, ?, ?)",\
        [sku, name, category || "Building Material", Number(qty) || 0, Number(min) || 0, Number(price) || 0]\
      );\
    \}\
    res.json(\{ ok: true \});\
  \} catch (err) \{\
    res.status(500).json(\{ error: err.message \});\
  \}\
\});\
\
// Delete product\
app.delete("/api/products/:id", authMiddleware, async (req, res) => \{\
  try \{\
    await pool.query("DELETE FROM products WHERE id = ?", [req.params.id]);\
    res.json(\{ ok: true \});\
  \} catch (err) \{\
    res.status(500).json(\{ error: err.message \});\
  \}\
\});\
\
// Stock In / Stock Out movement\
app.post("/api/movements", authMiddleware, async (req, res) => \{\
  const conn = await pool.getConnection();\
  try \{\
    await conn.beginTransaction();\
    const \{ productId, type, qty, note \} = req.body;\
    const moveQty = Math.max(1, Number(qty) || 1);\
\
    const [rows] = await conn.query("SELECT * FROM products WHERE id = ?", [productId]);\
    const prod = rows[0];\
    if (!prod) \{\
      await conn.rollback();\
      return res.status(404).json(\{ error: "Product not found" \});\
    \}\
\
    const nextQty = type === "IN" ? Number(prod.qty) + moveQty : Math.max(0, Number(prod.qty) - moveQty);\
    await conn.query("UPDATE products SET qty = ? WHERE id = ?", [nextQty, prod.id]);\
\
    const today = new Date().toISOString().slice(0, 10);\
    await conn.query(\
      "INSERT INTO transactions (tx_date, tx_type, sku, product_name, qty, note, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",\
      [today, type === "IN" ? "IN" : "OUT", prod.sku, prod.name, moveQty, note || "", req.user.username]\
    );\
\
    await conn.commit();\
    res.json(\{ ok: true \});\
  \} catch (err) \{\
    await conn.rollback();\
    res.status(500).json(\{ error: err.message \});\
  \} finally \{\
    conn.release();\
  \}\
\});\
\
// Import items from scanned bill (amount kept manual / 0 unless entered)\
app.post("/api/bills/import", authMiddleware, async (req, res) => \{\
  const conn = await pool.getConnection();\
  try \{\
    await conn.beginTransaction();\
    const \{ items, refNote \} = req.body;\
    const today = new Date().toISOString().slice(0, 10);\
\
    for (const item of items || []) \{\
      const name = String(item.name || "").trim();\
      const qtyToAdd = Math.max(1, Number(item.qty) || 1);\
      const manualAmount = Math.max(0, Number(item.price) || 0);\
      if (!name) continue;\
\
      const sku = String(item.sku || `BIL-$\{Date.now().toString().slice(-4)\}`).trim();\
      const [existingRows] = await conn.query(\
        "SELECT * FROM products WHERE LOWER(sku) = LOWER(?) OR LOWER(name) = LOWER(?) LIMIT 1",\
        [sku, name]\
      );\
\
      if (existingRows[0]) \{\
        const existing = existingRows[0];\
        const nextQty = Number(existing.qty) + qtyToAdd;\
        const nextAmount = manualAmount > 0 ? manualAmount : Number(existing.amount);\
        await conn.query("UPDATE products SET qty = ?, amount = ? WHERE id = ?", [nextQty, nextAmount, existing.id]);\
        await conn.query(\
          "INSERT INTO transactions (tx_date, tx_type, sku, product_name, qty, note, created_by) VALUES (?, 'IN', ?, ?, ?, ?, ?)",\
          [today, existing.sku, existing.name, qtyToAdd, refNote || "Bill Upload", req.user.username]\
        );\
      \} else \{\
        await conn.query(\
          "INSERT INTO products (sku, name, category, qty, min_qty, amount) VALUES (?, ?, ?, ?, 0, ?)",\
          [sku, name, item.category || "Building Material", qtyToAdd, manualAmount]\
        );\
        await conn.query(\
          "INSERT INTO transactions (tx_date, tx_type, sku, product_name, qty, note, created_by) VALUES (?, 'IN', ?, ?, ?, ?, ?)",\
          [today, sku, name, qtyToAdd, refNote || "Bill Upload", req.user.username]\
        );\
      \}\
    \}\
\
    await conn.commit();\
    res.json(\{ ok: true \});\
  \} catch (err) \{\
    await conn.rollback();\
    res.status(500).json(\{ error: err.message \});\
  \} finally \{\
    conn.release();\
  \}\
\});\
\
// Add user\
app.post("/api/users", authMiddleware, async (req, res) => \{\
  try \{\
    const \{ displayName, username, role, password \} = req.body;\
    const hash = await bcrypt.hash(String(password), 10);\
    await pool.query(\
      "INSERT INTO users (display_name, username, password_hash, role) VALUES (?, ?, ?, ?)",\
      [displayName, username, hash, role || "STAFF"]\
    );\
    res.json(\{ ok: true \});\
  \} catch (err) \{\
    res.status(400).json(\{ error: err.message \});\
  \}\
\});\
\
// Update user password\
app.patch("/api/users/:id/password", authMiddleware, async (req, res) => \{\
  try \{\
    const hash = await bcrypt.hash(String(req.body.password), 10);\
    await pool.query("UPDATE users SET password_hash = ? WHERE id = ?", [hash, req.params.id]);\
    res.json(\{ ok: true \});\
  \} catch (err) \{\
    res.status(500).json(\{ error: err.message \});\
  \}\
\});\
\
// Delete user\
app.delete("/api/users/:id", authMiddleware, async (req, res) => \{\
  try \{\
    const [[\{ cnt \}]] = await pool.query("SELECT COUNT(*) AS cnt FROM users");\
    if (cnt <= 1) return res.status(400).json(\{ error: "Cannot delete last user" \});\
    await pool.query("DELETE FROM users WHERE id = ?", [req.params.id]);\
    res.json(\{ ok: true \});\
  \} catch (err) \{\
    res.status(500).json(\{ error: err.message \});\
  \}\
\});\
\
// Reset stock and transactions\
app.post("/api/reset", authMiddleware, async (req, res) => \{\
  const conn = await pool.getConnection();\
  try \{\
    await conn.beginTransaction();\
    await conn.query("UPDATE products SET qty = 0, min_qty = 0, amount = 0");\
    await conn.query("DELETE FROM transactions");\
    await conn.commit();\
    res.json(\{ ok: true \});\
  \} catch (err) \{\
    await conn.rollback();\
    res.status(500).json(\{ error: err.message \});\
  \} finally \{\
    conn.release();\
  \}\
\});\
\
app.get("*", (req, res) => \{\
  res.sendFile(path.join(__dirname, "public", "index.html"));\
\});\
\
app.listen(PORT, () => \{\
  console.log(`Buildmore Inventory server running on http://localhost:$\{PORT\}`);\
\});}