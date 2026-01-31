const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('./database');
const cors = require('cors');

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.static('public'));
app.use(express.json());

// Multer Storage Configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'public/uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ storage: storage });

// API Endpoints

// Get all photos (with optional category filter)
app.get('/api/photos', (req, res) => {
    const category = req.query.category;
    let sql = "SELECT * FROM photos ORDER BY uploaded_at DESC";
    let params = [];

    if (category) {
        sql = "SELECT * FROM photos WHERE category = ? ORDER BY uploaded_at DESC";
        params = [category];
    }

    db.all(sql, params, (err, rows) => {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": rows
        });
    });
});

// Get categories list
app.get('/api/categories', (req, res) => {
    const sql = "SELECT category, count(*) as count FROM photos GROUP BY category";
    db.all(sql, [], (err, rows) => {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": rows
        });
    });
});

// Upload new photo
app.post('/api/photos', upload.single('photo'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'Please upload a file' });
    }

    const { title, category } = req.body;
    const filename = req.file.filename;
    const cat = category || 'Uncategorized';

    const sql = 'INSERT INTO photos (filename, title, category) VALUES (?, ?, ?)';
    const params = [filename, title || '', cat];

    db.run(sql, params, function (err) {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": {
                id: this.lastID,
                filename: filename,
                title: title,
                category: cat
            }
        });
    });
});

// Delete photo
app.delete('/api/photos/:id', (req, res) => {
    const id = req.params.id;

    db.get('SELECT filename FROM photos WHERE id = ?', [id], (err, row) => {
        if (err) {
            return res.status(400).json({ "error": err.message });
        }
        if (!row) {
            return res.status(404).json({ "error": "Photo not found" });
        }

        const filePath = path.join(__dirname, 'public/uploads', row.filename);

        db.run('DELETE FROM photos WHERE id = ?', [id], function (err) {
            if (err) {
                return res.status(400).json({ "error": err.message });
            }

            fs.unlink(filePath, (err) => {
                if (err) {
                    console.error("Failed to delete local file:", err);
                }
                res.json({ "message": "deleted", changes: this.changes });
            });
        });
    });
});

// Replace photo
app.put('/api/photos/:id', upload.single('photo'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'Please upload a new file' });
    }

    const id = req.params.id;
    const { title, category } = req.body;
    const newFilename = req.file.filename;

    db.get('SELECT filename FROM photos WHERE id = ?', [id], (err, row) => {
        if (err) {
            return res.status(400).json({ "error": err.message });
        }
        if (!row) {
            fs.unlink(path.join(__dirname, 'public/uploads', newFilename), () => { });
            return res.status(404).json({ "error": "Photo not found" });
        }

        const oldFilePath = path.join(__dirname, 'public/uploads', row.filename);

        const sql = `UPDATE photos SET filename = ?, title = coalesce(?, title), category = coalesce(?, category), uploaded_at = CURRENT_TIMESTAMP WHERE id = ?`;
        const params = [newFilename, title, category, id];

        db.run(sql, params, function (err) {
            if (err) {
                return res.status(400).json({ "error": err.message });
            }

            fs.unlink(oldFilePath, (err) => {
                if (err) console.error("Failed to delete old file:", err);
            });

            res.json({
                "message": "updated",
                "data": {
                    id: id,
                    filename: newFilename,
                    title: title,
                    category: category
                }
            });
        });
    });
});

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}

module.exports = app;
