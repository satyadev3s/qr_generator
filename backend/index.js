const express = require('express');
const cors = require('cors');
const QRCode = require('qrcode');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { put } = require('@vercel/blob');

const app = express();
const PORT = process.env.PORT || 5000;
const UPLOADS_DIR = process.env.VERCEL
    ? path.join(os.tmpdir(), 'qr-uploads')
    : path.join(__dirname, 'uploads');

function getPublicHost(req) {
    const host = req.get('host');
    if (process.env.VERCEL || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) {
        return host;
    }
    const nets = os.networkInterfaces();
    for (const list of Object.values(nets)) {
        for (const net of list || []) {
            if (net.family === 'IPv4' && !net.internal) {
                return host.replace(/^(localhost|127\.0\.0\.1)/, net.address);
            }
        }
    }
    return host;
}

if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

const ALLOWED_MIME_EXTENSIONS = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/svg+xml': 'svg',
};

app.post('/generate', async (req, res) => {
    try {
        const { text } = req.body;

        if (!text || !text.trim()) {
            return res.status(400).json({
                message: 'Text is required'
            });
        }

        const qr = await QRCode.toDataURL(text, { width: 320, margin: 2 });

        res.json({ qr });

    } catch (error) {
        res.status(500).json({
            message: 'QR generation failed'
        });
    }
});

app.post('/generate-image', async (req, res) => {
    try {
        const { imageData } = req.body;

        if (!imageData || typeof imageData !== 'string') {
            return res.status(400).json({
                message: 'Image data is required'
            });
        }

        const match = imageData.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (!match) {
            return res.status(400).json({
                message: 'Invalid image format'
            });
        }

        const mimeType = match[1].toLowerCase();
        const ext = ALLOWED_MIME_EXTENSIONS[mimeType];
        if (!ext) {
            return res.status(400).json({
                message: 'Unsupported image type. Use PNG, JPG, WebP, GIF, or SVG.'
            });
        }

        const buffer = Buffer.from(match[2], 'base64');
        if (buffer.length === 0) {
            return res.status(400).json({
                message: 'Uploaded image is empty'
            });
        }

        const filename = `${crypto.randomUUID()}.${ext}`;
        let imageUrl;

        if (process.env.BLOB_READ_WRITE_TOKEN) {
            const blob = await put(`qr-uploads/${filename}`, buffer, {
                access: 'public',
                contentType: mimeType,
            });
            imageUrl = blob.url;
        } else {
            await fs.promises.writeFile(path.join(UPLOADS_DIR, filename), buffer);
            imageUrl = `${req.protocol}://${getPublicHost(req)}/uploads/${filename}`;
        }

        const qr = await QRCode.toDataURL(imageUrl, { width: 320, margin: 2 });

        res.json({ qr, imageUrl });
    } catch (error) {
        res.status(500).json({
            message: 'Image QR generation failed'
        });
    }
});

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}

module.exports = app;
