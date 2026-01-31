const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('./database');
const cors = require('cors');

const app = express();
const PORT = 3001;

const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
require('dotenv').config();

// Middleware
app.use(cors());
app.use(express.static('public'));
app.use(express.json());

let storage;

// Check if Cloudinary credentials are provided
if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
    console.log("Using Cloudinary Storage");
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET
    });

    storage = new CloudinaryStorage({
        cloudinary: cloudinary,
        params: {
            folder: 'wexdark_gallery',
            allowed_formats: ['jpg', 'png', 'jpeg', 'webp', 'gif'],
        },
    });
} else {
    // Fallback to local storage
    console.log("Using Local Disk Storage (Not persistent on Vercel)");
    storage = multer.diskStorage({
        destination: (req, file, cb) => {
            const uploadDir = 'public/uploads/';
            if (!fs.existsSync(uploadDir)) {
                fs.mkdirSync(uploadDir, { recursive: true });
            }
            cb(null, uploadDir);
        },
        filename: (req, file, cb) => {
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
            cb(null, uniqueSuffix + path.extname(file.originalname));
        }
    });
}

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
    // Cloudinary uses .path (the URL), Disk uses .filename
    const filename = req.file.path || req.file.filename;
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

        db.run('DELETE FROM photos WHERE id = ?', [id], function (err) {
            if (err) {
                return res.status(400).json({ "error": err.message });
            }

            // If it's a Cloudinary URL (doesn't look like a local filename usually, or we check storage mode)
            // Ideally we should delete from Cloudinary using the API, but for now we just skip local unlink if it's not local
            if (row.filename && !row.filename.startsWith('http')) {
                const filePath = path.join(__dirname, 'public/uploads', row.filename);
                fs.unlink(filePath, (err) => {
                    if (err) console.error("Failed to delete local file (or it was cloud):", err.message);
                });
            } else {
                // It's likely a cloud image. 
                // To delete from Cloudinary we'd need the public_id, but we only stored filename/path.
                // Improvement: Store public_id in DB. For now, we just leave it in cloud to avoid errors.
                console.log("Skipping local delete for cloud image");
            }

            res.json({ "message": "deleted", changes: this.changes });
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
    // Cloudinary returns .path for the URL, Local returns .filename
    const newFilename = req.file.path || req.file.filename;

    db.get('SELECT filename FROM photos WHERE id = ?', [id], (err, row) => {
        if (err) {
            return res.status(400).json({ "error": err.message });
        }

        // Update DB
        const sql = `UPDATE photos SET filename = ?, title = coalesce(?, title), category = coalesce(?, category), uploaded_at = CURRENT_TIMESTAMP WHERE id = ?`;
        const params = [newFilename, title, category, id];

        db.run(sql, params, function (err) {
            if (err) return res.status(400).json({ "error": err.message });

            // Cleanup old local file if exists
            if (row && row.filename && !row.filename.startsWith('http')) {
                const oldFilePath = path.join(__dirname, 'public/uploads', row.filename);
                fs.unlink(oldFilePath, (err) => { if (err) console.error("Ignored unlink error"); });
            }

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
