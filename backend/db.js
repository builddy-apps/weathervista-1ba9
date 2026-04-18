import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

// Create data directory if it doesn't exist
const dataDir = path.join(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

// Initialize database connection
const dbPath = path.join(dataDir, 'app.db');
const db = new Database(dbPath);

// Enable WAL mode for better concurrent performance
db.pragma('journal_mode = WAL');

// Create tables
db.exec(`
    CREATE TABLE IF NOT EXISTS preferences (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS weather_cache (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        lat REAL NOT NULL,
        lng REAL NOT NULL,
        data_type TEXT NOT NULL,
        data TEXT NOT NULL,
        expiry TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS locations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        lat REAL NOT NULL,
        lng REAL NOT NULL,
        created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_weather_cache_lookup ON weather_cache(lat, lng, data_type, expiry);
`);

// Preference helpers
export function getPreference(key) {
    try {
        const stmt = db.prepare('SELECT value FROM preferences WHERE key = ?');
        const row = stmt.get(key);
        return row ? row.value : null;
    } catch (err) {
        console.error('Error getting preference:', err);
        return null;
    }
}

export function setPreference(key, value) {
    try {
        const stmt = db.prepare(`
            INSERT INTO preferences (key, value, updated_at)
            VALUES (?, ?, datetime('now'))
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
        `);
        return stmt.run(key, value);
    } catch (err) {
        console.error('Error setting preference:', err);
        throw err;
    }
}

// Weather cache helpers
export function getCachedWeather(lat, lng, dataType) {
    try {
        // Round coordinates to 4 decimal places to normalize similar queries
        const latRounded = parseFloat(lat).toFixed(4);
        const lngRounded = parseFloat(lng).toFixed(4);

        const stmt = db.prepare(`
            SELECT data FROM weather_cache
            WHERE lat = ? AND lng = ? AND data_type = ? AND expiry > datetime('now')
            ORDER BY created_at DESC
            LIMIT 1
        `);
        const row = stmt.get(latRounded, lngRounded, dataType);
        return row ? JSON.parse(row.data) : null;
    } catch (err) {
        console.error('Error getting cached weather:', err);
        return null;
    }
}

export function setCachedWeather(lat, lng, dataType, data, ttlMinutes = 15) {
    try {
        const latRounded = parseFloat(lat).toFixed(4);
        const lngRounded = parseFloat(lng).toFixed(4);

        const stmt = db.prepare(`
            INSERT INTO weather_cache (lat, lng, data_type, data, expiry)
            VALUES (?, ?, ?, ?, datetime('now', '+' || ? || ' minutes'))
        `);
        return stmt.run(latRounded, lngRounded, dataType, JSON.stringify(data), ttlMinutes);
    } catch (err) {
        console.error('Error setting cached weather:', err);
        throw err;
    }
}

export default db;