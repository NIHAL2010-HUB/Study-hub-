const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');
const METADATA_FILE = path.join(DATA_DIR, 'pdfs.json');
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB

const ALLOWED_SUBJECTS = new Set([
  'Mathematics',
  'Physics',
  'Chemistry',
  'Computer Science',
  'Biology',
  'Literature',
  'History',
  'Engineering',
  'Business',
  'Other',
]);

// Ensure runtime storage directories exist.
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function readMetadata() {
  try {
    if (!fs.existsSync(METADATA_FILE)) {
      return [];
    }
    const raw = fs.readFileSync(METADATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to read metadata file:', err.message);
    return [];
  }
}

function writeMetadata(records) {
  const tempPath = `${METADATA_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(records, null, 2), 'utf8');
  fs.renameSync(tempPath, METADATA_FILE);
}

function cleanText(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeDownloadFilename(name) {
  const base = path.basename(String(name || 'document.pdf')).replace(/[\r\n"\\]/g, '_');
  const safe = base.replace(/[^a-zA-Z0-9._ -]/g, '_').trim();
  if (!safe) return 'document.pdf';
  return safe.toLowerCase().endsWith('.pdf') ? safe : `${safe}.pdf`;
}

function resolveUploadPath(storedFilename) {
  const safeName = path.basename(String(storedFilename || ''));
  const resolved = path.resolve(UPLOADS_DIR, safeName);
  const uploadsRoot = path.resolve(UPLOADS_DIR) + path.sep;
  if (!resolved.startsWith(uploadsRoot)) {
    return null;
  }
  return resolved;
}

function hasPdfMagicHeader(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(5);
    const bytesRead = fs.readSync(fd, buffer, 0, 5, 0);
    return bytesRead === 5 && buffer.toString('ascii') === '%PDF-';
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      fs.closeSync(fd);
    }
  }
}

function removeFileQuietly(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Ignore cleanup errors.
  }
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, _file, cb) => cb(null, `${crypto.randomUUID()}.pdf`),
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();
    const validMime = mime === 'application/pdf' || mime === 'application/x-pdf' || mime === 'application/octet-stream';
    if (ext !== '.pdf' || !validMime) {
      return cb(new Error('Only PDF files (.pdf) are allowed.'));
    }
    cb(null, true);
  },
});

app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '1mb' }));
app.use(express.static(PUBLIC_DIR));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'study-hub' });
});

app.get('/api/pdfs', (req, res) => {
  const q = cleanText(req.query.q, 120).toLowerCase();
  const subject = cleanText(req.query.subject, 60);
  const semester = cleanText(req.query.semester, 60).toLowerCase();
  const sort = cleanText(req.query.sort, 30) || 'newest';

  const all = readMetadata();
  const totalBytes = all.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
  const totalDownloads = all.reduce((sum, item) => sum + (Number(item.downloads) || 0), 0);
  const subjects = [...new Set(all.map((item) => item.subject).filter(Boolean))].sort();
  const semesters = [...new Set(all.map((item) => item.semester).filter(Boolean))].sort();

  let filtered = all;

  if (q) {
    filtered = filtered.filter((item) => {
      const haystack = [
        item.title,
        item.description,
        item.subject,
        item.semester,
        item.uploadedBy,
        item.originalName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  if (subject && subject !== 'All') {
    filtered = filtered.filter((item) => item.subject === subject);
  }

  if (semester && semester !== 'all') {
    filtered = filtered.filter((item) => (item.semester || '').toLowerCase() === semester);
  }

  const sorted = [...filtered].sort((a, b) => {
    switch (sort) {
      case 'downloads':
        return (b.downloads || 0) - (a.downloads || 0);
      case 'title':
        return (a.title || '').localeCompare(b.title || '');
      case 'size':
        return (b.size || 0) - (a.size || 0);
      case 'newest':
      default:
        return new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime();
    }
  });

  res.json({
    items: sorted.map(({ storedName: _storedName, ...publicItem }) => publicItem),
    stats: {
      totalCount: all.length,
      subjectCount: subjects.length,
      totalDownloads,
      totalBytes,
    },
    filters: {
      subjects,
      semesters,
    },
  });
});

app.post('/api/pdfs', (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ error: 'File is too large. Maximum allowed size is 25 MB.' });
      }
      return res.status(400).json({ error: err.message || 'Upload failed.' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Please select a PDF file to upload.' });
    }

    const uploadedPath = resolveUploadPath(req.file.filename);
    if (!uploadedPath || !hasPdfMagicHeader(uploadedPath)) {
      removeFileQuietly(req.file.path);
      return res.status(400).json({ error: 'The uploaded file is not a valid PDF document.' });
    }

    const rawOriginal = path.basename(req.file.originalname || 'study-document.pdf');
    const fallbackTitle = rawOriginal.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
    const title = cleanText(req.body.title, 140) || fallbackTitle || 'Untitled PDF';
    const rawSubject = cleanText(req.body.subject, 60);
    const subject = ALLOWED_SUBJECTS.has(rawSubject) ? rawSubject : 'Other';
    const semester = cleanText(req.body.semester, 60);
    const description = cleanText(req.body.description, 500);
    const uploadedBy = cleanText(req.body.uploadedBy, 80) || 'Student';

    const record = {
      id: crypto.randomUUID(),
      title,
      subject,
      semester,
      description,
      uploadedBy,
      originalName: rawOriginal,
      storedName: req.file.filename,
      size: req.file.size,
      downloads: 0,
      uploadedAt: new Date().toISOString(),
    };

    const records = readMetadata();
    records.unshift(record);
    writeMetadata(records);

    const { storedName: _storedName, ...publicItem } = record;
    res.status(201).json(publicItem);
  });
});

app.get('/api/pdfs/:id/file', (req, res) => {
  const records = readMetadata();
  const item = records.find((entry) => entry.id === req.params.id);
  if (!item) {
    return res.status(404).json({ error: 'Document not found.' });
  }

  const filePath = resolveUploadPath(item.storedName);
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'PDF file is missing from storage.' });
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${sanitizeDownloadFilename(item.title)}"`);
  res.sendFile(filePath);
});

app.get('/api/pdfs/:id/download', (req, res) => {
  const records = readMetadata();
  const index = records.findIndex((entry) => entry.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Document not found.' });
  }

  const item = records[index];
  const filePath = resolveUploadPath(item.storedName);
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'PDF file is missing from storage.' });
  }

  records[index] = {
    ...item,
    downloads: (Number(item.downloads) || 0) + 1,
  };
  writeMetadata(records);

  const downloadName = sanitizeDownloadFilename(item.title || item.originalName);
  res.download(filePath, downloadName);
});

app.delete('/api/pdfs/:id', (req, res) => {
  const records = readMetadata();
  const index = records.findIndex((entry) => entry.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Document not found.' });
  }

  const [removed] = records.splice(index, 1);
  writeMetadata(records);
  removeFileQuietly(resolveUploadPath(removed.storedName));

  res.json({ deleted: true, id: removed.id });
});

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return next();
  }
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.use((err, _req, res, _next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(PORT, HOST, () => {
  console.log(`Study Hub running at http://localhost:${PORT}`);
});
