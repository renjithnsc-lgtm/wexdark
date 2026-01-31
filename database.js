const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'gallery.db');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database ' + dbPath + ': ' + err.message);
    } else {
        console.log('Connected to the SQLite database.');

        db.serialize(() => {
            // Create table if not exists
            db.run(`CREATE TABLE IF NOT EXISTS photos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                filename TEXT NOT NULL,
                title TEXT,
                category TEXT DEFAULT 'Uncategorized',
                uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`, (err) => {
                if (err) {
                    console.error("Error creating table: " + err.message);
                } else {
                    // Migration: Add category column if it doesn't exist
                    // This is a simple way to handle migrations for this scale
                    db.run("ALTER TABLE photos ADD COLUMN category TEXT DEFAULT 'Uncategorized'", (err) => {
                        // Ignore error if column already exists
                        if (err && !err.message.includes("duplicate column name")) {
                            console.log("Migration info:", err.message);
                        }
                    });
                }
            });
        });
    }
});

module.exports = db;
