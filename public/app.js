const SUBJECT_OPTIONS = [
  'All',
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
];

const BADGE_CLASS_MAP = {
  Mathematics: 'badge-math',
  Physics: 'badge-physics',
  Chemistry: 'badge-chemistry',
  'Computer Science': 'badge-cs',
  Biology: 'badge-biology',
  Literature: 'badge-literature',
  History: 'badge-history',
  Engineering: 'badge-engineering',
  Business: 'badge-business',
  Other: 'badge-other',
};

const state = {
  items: [],
  activeSubject: 'All',
  activeSemester: 'all',
  query: '',
  sort: 'newest',
  selectedFile: null,
};

const elements = {
  statTotal: document.getElementById('statTotal'),
  statSubjects: document.getElementById('statSubjects'),
  statDownloads: document.getElementById('statDownloads'),
  statStorage: document.getElementById('statStorage'),
  searchInput: document.getElementById('searchInput'),
  semesterSelect: document.getElementById('semesterSelect'),
  sortSelect: document.getElementById('sortSelect'),
  subjectChips: document.getElementById('subjectChips'),
  documentGrid: document.getElementById('documentGrid'),
  emptyState: document.getElementById('emptyState'),
  emptyTitle: document.getElementById('emptyTitle'),
  emptyText: document.getElementById('emptyText'),
  openUploadBtn: document.getElementById('openUploadBtn'),
  emptyUploadBtn: document.getElementById('emptyUploadBtn'),
  uploadModal: document.getElementById('uploadModal'),
  closeUploadBtn: document.getElementById('closeUploadBtn'),
  cancelUploadBtn: document.getElementById('cancelUploadBtn'),
  uploadForm: document.getElementById('uploadForm'),
  dropzone: document.getElementById('dropzone'),
  dropzoneLabel: document.getElementById('dropzoneLabel'),
  dropzoneHint: document.getElementById('dropzoneHint'),
  fileInput: document.getElementById('fileInput'),
  titleInput: document.getElementById('titleInput'),
  subjectInput: document.getElementById('subjectInput'),
  semesterInput: document.getElementById('semesterInput'),
  uploaderInput: document.getElementById('uploaderInput'),
  descriptionInput: document.getElementById('descriptionInput'),
  progressWrap: document.getElementById('progressWrap'),
  progressFill: document.getElementById('progressFill'),
  progressText: document.getElementById('progressText'),
  uploadError: document.getElementById('uploadError'),
  submitUploadBtn: document.getElementById('submitUploadBtn'),
  previewModal: document.getElementById('previewModal'),
  previewTitle: document.getElementById('previewTitle'),
  previewMeta: document.getElementById('previewMeta'),
  previewOpenLink: document.getElementById('previewOpenLink'),
  previewDownloadLink: document.getElementById('previewDownloadLink'),
  previewFrame: document.getElementById('previewFrame'),
  closePreviewBtn: document.getElementById('closePreviewBtn'),
  toastContainer: document.getElementById('toastContainer'),
};

function formatBytes(bytes) {
  const num = Number(bytes) || 0;
  if (num === 0) return '0 KB';
  if (num < 1024 * 1024) return `${Math.max(1, Math.round(num / 1024))} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

function showToast(message, type = 'default') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  elements.toastContainer.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}

function renderSubjectChips() {
  elements.subjectChips.innerHTML = '';
  SUBJECT_OPTIONS.forEach((subject) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chip${state.activeSubject === subject ? ' active' : ''}`;
    btn.textContent = subject;
    btn.addEventListener('click', () => {
      state.activeSubject = subject;
      renderSubjectChips();
      loadDocuments();
    });
    elements.subjectChips.appendChild(btn);
  });
}

function syncSemesterOptions(semesters) {
  const current = state.activeSemester;
  elements.semesterSelect.innerHTML = '';
  const defaultOpt = document.createElement('option');
  defaultOpt.value = 'all';
  defaultOpt.textContent = 'All Semesters';
  elements.semesterSelect.appendChild(defaultOpt);

  semesters.forEach((sem) => {
    const opt = document.createElement('option');
    opt.value = sem;
    opt.textContent = sem;
    elements.semesterSelect.appendChild(opt);
  });

  if (current !== 'all' && semesters.includes(current)) {
    elements.semesterSelect.value = current;
  } else {
    state.activeSemester = 'all';
    elements.semesterSelect.value = 'all';
  }
}

function renderCards(items) {
  elements.documentGrid.innerHTML = '';

  if (!items.length) {
    elements.documentGrid.classList.add('hidden');
    elements.emptyState.classList.remove('hidden');
    const isFiltering = Boolean(state.query || state.activeSubject !== 'All' || state.activeSemester !== 'all');
    elements.emptyTitle.textContent = isFiltering ? 'No matching PDFs found' : 'No study PDFs yet';
    elements.emptyText.textContent = isFiltering
      ? 'Try clearing your search or switching subject/semester filters.'
      : 'Upload lecture notes, textbooks, past papers, or study guides so students can preview and download them.';
    elements.emptyUploadBtn.classList.toggle('hidden', isFiltering);
    return;
  }

  elements.emptyState.classList.add('hidden');
  elements.documentGrid.classList.remove('hidden');

  items.forEach((item) => {
    const card = document.createElement('article');
    card.className = 'doc-card';

    const top = document.createElement('div');
    top.className = 'doc-card-top';

    const badge = document.createElement('span');
    badge.className = `badge ${BADGE_CLASS_MAP[item.subject] || 'badge-other'}`;
    badge.textContent = item.subject || 'Other';
    top.appendChild(badge);

    if (item.semester) {
      const sem = document.createElement('span');
      sem.className = 'tag-semester';
      sem.textContent = item.semester;
      top.appendChild(sem);
    }

    const title = document.createElement('h3');
    title.className = 'doc-title';
    title.textContent = item.title;

    const desc = document.createElement('p');
    desc.className = 'doc-desc';
    desc.textContent = item.description || 'No description added.';

    const meta = document.createElement('div');
    meta.className = 'doc-meta';
    meta.append(
      createMetaSpan(formatBytes(item.size)),
      createMetaSpan(`${item.downloads || 0} download${item.downloads === 1 ? '' : 's'}`),
      createMetaSpan(item.uploadedBy ? `By ${item.uploadedBy}` : 'By Student'),
      createMetaSpan(formatDate(item.uploadedAt)),
    );

    const actions = document.createElement('div');
    actions.className = 'doc-actions';

    const previewBtn = document.createElement('button');
    previewBtn.type = 'button';
    previewBtn.className = 'btn btn-secondary btn-sm';
    previewBtn.textContent = 'Preview';
    previewBtn.addEventListener('click', () => openPreview(item));

    const downloadLink = document.createElement('a');
    downloadLink.className = 'btn btn-primary btn-sm';
    downloadLink.href = `/api/pdfs/${encodeURIComponent(item.id)}/download`;
    downloadLink.textContent = 'Download';
    downloadLink.addEventListener('click', () => {
      setTimeout(() => loadDocuments(), 500);
    });

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn btn-danger-ghost btn-sm';
    deleteBtn.title = 'Delete PDF';
    deleteBtn.setAttribute('aria-label', `Delete ${item.title}`);
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', () => handleDelete(item));

    actions.append(previewBtn, downloadLink, deleteBtn);
    card.append(top, title, desc, meta, actions);
    elements.documentGrid.appendChild(card);
  });
}

function createMetaSpan(text) {
  const span = document.createElement('span');
  span.textContent = text;
  return span;
}

async function loadDocuments() {
  const params = new URLSearchParams();
  if (state.query) params.set('q', state.query);
  if (state.activeSubject !== 'All') params.set('subject', state.activeSubject);
  if (state.activeSemester !== 'all') params.set('semester', state.activeSemester);
  params.set('sort', state.sort);

  try {
    const res = await fetch(`/api/pdfs?${params.toString()}`);
    if (!res.ok) throw new Error('Unable to load documents.');
    const data = await res.json();
    state.items = data.items || [];

    elements.statTotal.textContent = String(data.stats?.totalCount ?? 0);
    elements.statSubjects.textContent = String(data.stats?.subjectCount ?? 0);
    elements.statDownloads.textContent = String(data.stats?.totalDownloads ?? 0);
    elements.statStorage.textContent = formatBytes(data.stats?.totalBytes ?? 0);

    syncSemesterOptions(data.filters?.semesters || []);
    renderCards(state.items);
  } catch (err) {
    showToast(err.message || 'Could not load study PDFs.', 'error');
  }
}

function openUploadModal() {
  elements.uploadForm.reset();
  state.selectedFile = null;
  elements.uploadError.classList.add('hidden');
  elements.progressWrap.classList.add('hidden');
  elements.progressFill.style.width = '0%';
  elements.dropzoneLabel.innerHTML = 'Drag &amp; drop a PDF here, or <span>browse</span>';
  elements.dropzoneHint.textContent = 'PDF documents only • Maximum size 25 MB';
  elements.submitUploadBtn.disabled = false;
  elements.uploadModal.classList.remove('hidden');
}

function closeUploadModal() {
  elements.uploadModal.classList.add('hidden');
}

function selectFile(file) {
  elements.uploadError.classList.add('hidden');
  if (!file) return;

  if (!file.name.toLowerCase().endsWith('.pdf')) {
    showUploadError('Please choose a valid .pdf file.');
    return;
  }
  if (file.size > 25 * 1024 * 1024) {
    showUploadError('That file is larger than 25 MB.');
    return;
  }

  state.selectedFile = file;
  elements.dropzoneLabel.textContent = file.name;
  elements.dropzoneHint.textContent = `Ready to upload • ${formatBytes(file.size)}`;

  if (!elements.titleInput.value.trim()) {
    elements.titleInput.value = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
  }
}

function showUploadError(message) {
  elements.uploadError.textContent = message;
  elements.uploadError.classList.remove('hidden');
}

function handleUploadSubmit(event) {
  event.preventDefault();
  elements.uploadError.classList.add('hidden');

  if (!state.selectedFile) {
    showUploadError('Please select a PDF file to upload.');
    return;
  }

  const formData = new FormData();
  formData.append('file', state.selectedFile);
  formData.append('title', elements.titleInput.value.trim());
  formData.append('subject', elements.subjectInput.value);
  formData.append('semester', elements.semesterInput.value.trim());
  formData.append('uploadedBy', elements.uploaderInput.value.trim());
  formData.append('description', elements.descriptionInput.value.trim());

  elements.submitUploadBtn.disabled = true;
  elements.progressWrap.classList.remove('hidden');
  elements.progressFill.style.width = '0%';
  elements.progressText.textContent = 'Uploading... 0%';

  const xhr = new XMLHttpRequest();
  xhr.open('POST', '/api/pdfs');

  xhr.upload.addEventListener('progress', (e) => {
    if (e.lengthComputable) {
      const pct = Math.round((e.loaded / e.total) * 100);
      elements.progressFill.style.width = `${pct}%`;
      elements.progressText.textContent = `Uploading... ${pct}%`;
    }
  });

  xhr.addEventListener('load', () => {
    elements.submitUploadBtn.disabled = false;
    let payload = {};
    try {
      payload = JSON.parse(xhr.responseText || '{}');
    } catch {
      payload = {};
    }

    if (xhr.status >= 200 && xhr.status < 300) {
      closeUploadModal();
      showToast(`Uploaded "${payload.title || 'PDF'}" successfully.`, 'success');
      loadDocuments();
    } else {
      elements.progressWrap.classList.add('hidden');
      showUploadError(payload.error || 'Upload failed. Please try again.');
    }
  });

  xhr.addEventListener('error', () => {
    elements.submitUploadBtn.disabled = false;
    elements.progressWrap.classList.add('hidden');
    showUploadError('Network error while uploading the PDF.');
  });

  xhr.send(formData);
}

function openPreview(item) {
  const fileUrl = `/api/pdfs/${encodeURIComponent(item.id)}/file`;
  const downloadUrl = `/api/pdfs/${encodeURIComponent(item.id)}/download`;
  elements.previewTitle.textContent = item.title;
  elements.previewMeta.textContent = [item.subject, item.semester, formatBytes(item.size)]
    .filter(Boolean)
    .join(' • ');
  elements.previewOpenLink.href = fileUrl;
  elements.previewDownloadLink.href = downloadUrl;
  elements.previewFrame.src = fileUrl;
  elements.previewModal.classList.remove('hidden');
}

function closePreview() {
  elements.previewModal.classList.add('hidden');
  elements.previewFrame.src = 'about:blank';
}

async function handleDelete(item) {
  const confirmed = window.confirm(`Delete "${item.title}" from Study Hub?`);
  if (!confirmed) return;

  try {
    const res = await fetch(`/api/pdfs/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new Error(payload.error || 'Delete failed.');
    }
    showToast(`Deleted "${item.title}".`);
    loadDocuments();
  } catch (err) {
    showToast(err.message || 'Could not delete document.', 'error');
  }
}

// Event bindings
let searchTimer;
elements.searchInput.addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.query = e.target.value.trim();
    loadDocuments();
  }, 200);
});

elements.semesterSelect.addEventListener('change', (e) => {
  state.activeSemester = e.target.value;
  loadDocuments();
});

elements.sortSelect.addEventListener('change', (e) => {
  state.sort = e.target.value;
  loadDocuments();
});

elements.openUploadBtn.addEventListener('click', openUploadModal);
elements.emptyUploadBtn.addEventListener('click', openUploadModal);
elements.closeUploadBtn.addEventListener('click', closeUploadModal);
elements.cancelUploadBtn.addEventListener('click', closeUploadModal);
elements.uploadForm.addEventListener('submit', handleUploadSubmit);
elements.closePreviewBtn.addEventListener('click', closePreview);

elements.dropzone.addEventListener('click', () => elements.fileInput.click());
elements.dropzone.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    elements.fileInput.click();
  }
});
elements.fileInput.addEventListener('change', (e) => selectFile(e.target.files?.[0]));

['dragenter', 'dragover'].forEach((evt) => {
  elements.dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    elements.dropzone.classList.add('dragover');
  });
});
['dragleave', 'drop'].forEach((evt) => {
  elements.dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    elements.dropzone.classList.remove('dragover');
  });
});
elements.dropzone.addEventListener('drop', (e) => {
  selectFile(e.dataTransfer?.files?.[0]);
});

elements.uploadModal.addEventListener('click', (e) => {
  if (e.target === elements.uploadModal) closeUploadModal();
});
elements.previewModal.addEventListener('click', (e) => {
  if (e.target === elements.previewModal) closePreview();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!elements.uploadModal.classList.contains('hidden')) closeUploadModal();
    if (!elements.previewModal.classList.contains('hidden')) closePreview();
  }
});

// Initialize
renderSubjectChips();
loadDocuments();
