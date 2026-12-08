const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 5000;
const DB_FILE = path.join(__dirname, "data-store.json");

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname, "public")));

function readStore() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      return { warehouses: {}, users: [] };
    }
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : { warehouses: {}, users: [] };
  } catch (_) {
    return { warehouses: {}, users: [] };
  }
}

function writeStore(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "buildmore-inventory" });
});

app.post("/api/auth/login", (req, res) => {
  const { role, username, password, warehouseId } = req.body || {};
  if (!String(username || "").trim() || !String(password || "").trim()) {
    return res.status(400).json({ error: "Username and password required" });
  }
  const cleanRole = role === "ADMIN" ? "ADMIN" : "STAFF";
  const displayName = cleanRole === "ADMIN" ? "Buildmore Owner" : "Store Staff";
  return res.json({
    token: `session_${Date.now()}`,
    user: {
      id: cleanRole === "ADMIN" ? 1 : 2,
      role: cleanRole,
      username: String(username).trim(),
      displayName,
      warehouseId: warehouseId || "ALL"
    }
  });
});

app.get("/api/store", (req, res) => {
  res.json(readStore());
});

app.post("/api/store", (req, res) => {
  if (!req.body || typeof req.body !== "object") {
    return res.status(400).json({ error: "Invalid store payload" });
  }
  const current = readStore();
  const next = { ...current, ...req.body };
  writeStore(next);
  return res.json({ ok: true });
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Buildmore Inventory running at http://localhost:${PORT}`);
});
