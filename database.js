const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config();

let db;

if (process.env.POSTGRES_URL) {
    // Vercel / Cloud Postgres
    console.log('Connecting to PostgreSQL...');
    const pool = new Pool({
        connectionString: process.env.POSTGRES_URL,
        ssl: {
            rejectUnauthorized: false
        }
    });

    // Wrapper to make PG look like SQLite for simple compatibility
    db = {
        pool: pool,
        run: function (sql, params, callback) {
            // Convert SQLite ? syntax to PG $1, $2 syntax
            let i = 1;
            const pgSql = sql.replace(/\?/g, () => '$' + (i++));

            this.pool.query(pgSql, params, (err, res) => {
                // Determine `this.lastID` (for INSERT) and `this.changes` (for UPDATE/DELETE)
                // Note: RETURNING id is needed in INSERT statements for this to work perfectly in PG
                // This is a basic polyfill.
                const context = {};
                if (res) {
                    if (res.command === 'INSERT' && res.rows.length > 0) {
                        context.lastID = res.rows[0].id;
                    }
                    context.changes = res.rowCount;
                }
                if (callback) callback.call(context, err);
            });
        },
        all: function (sql, params, callback) {
            let i = 1;
            const pgSql = sql.replace(/\?/g, () => '$' + (i++));
            this.pool.query(pgSql, params, (err, res) => {
                callback(err, res ? res.rows : []);
            });
        },
        get: function (sql, params, callback) {
            let i = 1;
            const pgSql = sql.replace(/\?/g, () => '$' + (i++));
            this.pool.query(pgSql, params, (err, res) => {
                callback(err, res && res.rows.length ? res.rows[0] : null);
            });
        },
        init: function () {
            // Create Table for Postgres
            const createTable = `CREATE TABLE IF NOT EXISTS photos (
                id SERIAL PRIMARY KEY,
                filename TEXT NOT NULL,
                title TEXT,
                category TEXT DEFAULT 'Uncategorized',
                uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )`;
            this.pool.query(createTable, (err) => {
                if (err) console.error("Error creating table (PG):", err);
                else console.log("Table photos ensured (PG)");
            });
        }
    };

    db.init();

} else {
    // Local SQLite
    console.log('Using Local SQLite...');
    const dbPath = path.resolve(__dirname, 'gallery.db');
    db = new sqlite3.Database(dbPath, (err) => {
        if (err) {
            console.error('Error opening database ' + dbPath + ': ' + err.message);
        } else {
            console.log('Connected to the SQLite database.');
            db.serialize(() => {
                db.run(`CREATE TABLE IF NOT EXISTS photos (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    filename TEXT NOT NULL,
                    title TEXT,
                    category TEXT DEFAULT 'Uncategorized',
                    uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )`, (err) => {
                    if (err) console.error("Error creating table: " + err.message);
                    else {
                        db.run("ALTER TABLE photos ADD COLUMN category TEXT DEFAULT 'Uncategorized'", (err) => { });
                    }
                });
            });
        }
    });
}

module.exports = db;
