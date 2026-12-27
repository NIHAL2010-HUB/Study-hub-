# Study Hub

A simple, responsive web application where students can **upload, organize, preview, search, and download study PDFs**.

## Features

- **Upload PDFs** via drag-and-drop or file picker with live upload progress (up to 25 MB, verified PDF magic header)
- **Organize** documents by title, subject, semester/class, contributor, and description
- **Search & Filter** by keyword, subject chips, semester, and sort order (newest, most downloaded, title, file size)
- **In-Browser PDF Preview** modal + direct tab view
- **Download Counter** and library summary stats (total PDFs, subjects, downloads, storage used)
- **Delete** documents with confirmation prompt

## Download as ZIP

Download the latest source directly from GitHub:

- **[Download Study-hub-.zip](https://github.com/NIHAL2010-HUB/Study-hub-/archive/refs/heads/main.zip)**

Or clone with Git:

```bash
git clone https://github.com/NIHAL2010-HUB/Study-hub-.git
cd Study-hub-
```

## Run Locally

Requires **Node.js 18+**.

```bash
npm install
npm start
```

Open `http://localhost:8080` in your browser.

## Project Structure

```text
Study-hub-/
├── package.json        # Dependencies and scripts
├── server.js           # Express API and PDF file storage
├── public/
│   ├── index.html      # Main UI and modals
│   ├── styles.css      # Responsive styling
│   └── app.js          # Upload, filter, preview & download logic
├── uploads/            # Uploaded PDFs (auto-created at runtime, gitignored)
└── data/               # PDF metadata JSON (auto-created at runtime, gitignored)
```

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/pdfs` | List PDFs (supports `q`, `subject`, `semester`, `sort`) |
| `POST` | `/api/pdfs` | Upload a PDF (`multipart/form-data`, field `file`) |
| `GET` | `/api/pdfs/:id/file` | Stream PDF inline for preview |
| `GET` | `/api/pdfs/:id/download` | Download PDF and increment download counter |
| `DELETE` | `/api/pdfs/:id` | Delete a PDF and its metadata |

## Notes

- Uploaded PDFs and metadata are stored locally in `uploads/` and `data/` (excluded from Git via `.gitignore`).
- For production multi-user cloud hosting, pair the upload/metadata layer with persistent object storage (such as Google Cloud Storage) and a cloud database (such as Firestore).
