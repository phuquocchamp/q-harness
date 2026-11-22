#!/usr/bin/env bash
# An underspecified request: caching has open choices (TTL, invalidation, scope).
set -euo pipefail
mkdir -p src
cat > src/users.js <<'JS'
const db = require("./db")

async function getUser(id) {
  return db.query("SELECT * FROM users WHERE id = $1", [id])
}

async function updateUser(id, fields) {
  return db.query("UPDATE users SET data = $2 WHERE id = $1", [id, fields])
}

module.exports = { getUser, updateUser }
JS
