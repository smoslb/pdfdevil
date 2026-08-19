let currentFile = null;
let pdfDocProxy = null;
let totalPages = 0;
let splitMode = 'range'; // 'range' or 'every'

const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const workspaceCard = document.getElementById('workspaceCard');
const fileNameEl = document.getElementById('fileName');
const filePageInfo = document.getElementById('filePageInfo');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingText = document.getElementById('loadingText');
const rangeConfigGroup = document.getElementById('rangeConfigGroup');

// Drag and drop listeners
['dragenter', 'dragover'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
    }, false);
});

['dragleave', 'drop'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
    }, false);
});

dropzone.addEventListener('drop', (e) => {
    const files = e.dataTransfer.files;
    if (files.length > 0) handleFile(files[0]);
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) handleFile(e.target.files[0]);
    fileInput.value = '';
});

async function handleFile(file) {
    if (file.type !== 'application/pdf') {
        alert('Please select a valid PDF file.');
        return;
    }

    loadingOverlay.classList.add('active');
    loadingText.textContent = "Loading PDF metadata...";

    try {
        currentFile = file;
        const arrayBuffer = await file.arrayBuffer();
        pdfDocProxy = await PDFLib.PDFDocument.load(arrayBuffer);
        totalPages = pdfDocProxy.getPageCount();

        fileNameEl.textContent = file.name;
        filePageInfo.textContent = `${totalPages} pages • ${formatBytes(file.size)}`;

        dropzone.style.display = 'none';
        workspaceCard.style.display = 'block';
    } catch (error) {
        console.error(error);
        alert('Could not parse the PDF file. It may be corrupted or password protected.');
    } finally {
        loadingOverlay.classList.remove('active');
    }
}

function resetWorkspace() {
    currentFile = null;
    pdfDocProxy = null;
    totalPages = 0;
    workspaceCard.style.display = 'none';
    dropzone.style.display = 'block';
}

function setSplitMode(mode) {
    splitMode = mode;
    document.getElementById('optRange').classList.toggle('active', mode === 'range');
    document.getElementById('optEvery').classList.toggle('active', mode === 'every');

    if (mode === 'range') {
        rangeConfigGroup.style.display = 'flex';
    } else {
        rangeConfigGroup.style.display = 'none';
    }
}

function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

// Parse range syntax like "1-3, 5, 7-9" into a 0-indexed array of page indices
function parsePageRanges(str, maxPages) {
    let indices = new Set();
    let parts = str.split(',');

    for (let part of parts) {
        part = part.trim();
        if (!part) continue;
        if (part.includes('-')) {
            let range = part.split('-');
            if (range.length === 2) {
                let start = parseInt(range[0].trim());
                let end = parseInt(range[1].trim());
                if (!isNaN(start) && !isNaN(end)) {
                    for (let p = Math.min(start, end); p <= Math.max(start, end); p++) {
                        if (p >= 1 && p <= maxPages) indices.add(p - 1);
                    }
                }
            }
        } else {
            let p = parseInt(part);
            if (!isNaN(p) && p >= 1 && p <= maxPages) {
                indices.add(p - 1);
            }
        }
    }
    return Array.from(indices).sort((a, b) => a - b);
}

async function splitPDF() {
    if (!pdfDocProxy) return;

    loadingOverlay.classList.add('active');

    try {
        if (splitMode === 'range') {
            const rangeStr = document.getElementById('pageRangeInput').value;
            const pageIndices = parsePageRanges(rangeStr, totalPages);

            if (pageIndices.length === 0) {
                alert('Please enter a valid page range (e.g. 1-3, 5).');
                loadingOverlay.classList.remove('active');
                return;
            }

            loadingText.textContent = "Extracting selected pages...";
            const newPdf = await PDFLib.PDFDocument.create();
            const copiedPages = await newPdf.copyPages(pdfDocProxy, pageIndices);
            copiedPages.forEach(page => newPdf.addPage(page));

            const pdfBytes = await newPdf.save();
            downloadBlob(new Blob([pdfBytes], { type: 'application/pdf' }), `split_extracted_${Date.now()}.pdf`);

        } else {
            // Split every single page into separate downloads (or simulate multi-file action)
            for (let i = 0; i < totalPages; i++) {
                loadingText.textContent = `Processing page ${i + 1} of ${totalPages}...`;
                const newPdf = await PDFLib.PDFDocument.create();
                const [copiedPage] = await newPdf.copyPages(pdfDocProxy, [i]);
                newPdf.addPage(copiedPage);

                const pdfBytes = await newPdf.save();
                downloadBlob(new Blob([pdfBytes], { type: 'application/pdf' }), `page_${i + 1}_${Date.now()}.pdf`);
                // Short delay to allow multiple downloads smoothly
                await new Promise(r => setTimeout(r, 200));
            }
        }
    } catch (error) {
        console.error(error);
        alert('An error occurred during splitting.');
    } finally {
        loadingOverlay.classList.remove('active');
    }
}

function downloadBlob(blob, filename) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}