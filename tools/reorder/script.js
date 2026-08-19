let loadedPdfBytes = null;
let pdfDocProxy = null;
let totalPages = 0;
let sortableInstance = null;

const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('pdf-file-input');
const uploadSection = document.getElementById('upload-section');
const editorSection = document.getElementById('editor-section');
const actionButtons = document.getElementById('action-buttons');
const pagesGrid = document.getElementById('pages-grid');
const fileNameEl = document.getElementById('file-name');
const loader = document.getElementById('loader');

// Drag and drop visual cues
['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => { e.preventDefault(); dropZone.classList.add('border-indigo-500', 'bg-indigo-50/50'); }, false);
});
['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => { e.preventDefault(); dropZone.classList.remove('border-indigo-500', 'bg-indigo-50/50'); }, false);
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) handleFile(e.target.files[0]);
});

dropZone.addEventListener('drop', (e) => {
    if (e.dataTransfer.files.length > 0) handleFile(e.dataTransfer.files[0]);
});

async function handleFile(file) {
    if (file.type !== 'application/pdf') {
        alert('Please upload a valid PDF file.');
        return;
    }

    fileNameEl.textContent = file.name;
    uploadSection.classList.add('hidden');
    editorSection.classList.remove('hidden');
    actionButtons.classList.remove('hidden');
    loader.classList.remove('hidden');
    pagesGrid.innerHTML = '';

    try {
        loadedPdfBytes = await file.arrayBuffer();

        // Load with PDF.js for rendering
        const loadingTask = pdfjsLib.getDocument({ data: loadedPdfBytes.slice(0) });
        pdfDocProxy = await loadingTask.promise;
        totalPages = pdfDocProxy.numPages;

        await renderThumbnails();
    } catch (err) {
        console.error(err);
        alert('Error parsing PDF document.');
        resetApp();
    } finally {
        loader.classList.add('hidden');
    }
}

async function renderThumbnails() {
    pagesGrid.innerHTML = '';
    for (let i = 1; i <= totalPages; i++) {
        const pageContainer = document.createElement('div');
        pageContainer.className = 'page-card bg-white rounded-2xl border border-slate-200 p-3 shadow-sm flex flex-col items-center relative group cursor-grab active:cursor-grabbing hover:shadow-md transition';
        pageContainer.dataset.originalIndex = i - 1; // 0-indexed reference

        // Badge for page number
        const badge = document.createElement('div');
        badge.className = 'absolute top-3 left-3 bg-slate-900/70 text-white text-xs font-semibold px-2 py-0.5 rounded-lg z-10 backdrop-blur-sm page-number-badge';
        badge.textContent = `${i}`;
        pageContainer.appendChild(badge);

        // Action Controls overlay on hover
        const overlay = document.createElement('div');
        overlay.className = 'absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition flex items-center space-x-1 z-10 bg-white/90 backdrop-blur-sm p-1 rounded-xl shadow-sm border border-slate-100';
        overlay.innerHTML = `
                    <button type="button" onclick="rotatePageCard(this, -90)" title="Rotate Left" class="w-7 h-7 flex items-center justify-center text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition"><i class="fa-solid fa-rotate-left text-xs"></i></button>
                    <button type="button" onclick="rotatePageCard(this, 90)" title="Rotate Right" class="w-7 h-7 flex items-center justify-center text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition"><i class="fa-solid fa-rotate-right text-xs"></i></button>
                    <button type="button" onclick="deletePageCard(this)" title="Delete Page" class="w-7 h-7 flex items-center justify-center text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition"><i class="fa-solid fa-trash text-xs"></i></button>
                `;
        pageContainer.appendChild(overlay);

        // Canvas Container for Thumbnail
        const canvasWrapper = document.createElement('div');
        canvasWrapper.className = 'w-full aspect-[1/1.3] bg-slate-100 rounded-xl overflow-hidden flex items-center justify-center mb-3 border border-slate-100';

        const canvas = document.createElement('canvas');
        canvas.className = 'max-w-full max-h-full object-contain transition-transform duration-200';
        canvas.dataset.rotation = '0';
        canvasWrapper.appendChild(canvas);
        pageContainer.appendChild(canvasWrapper);

        // Footer drag handler hint
        const footer = document.createElement('div');
        footer.className = 'text-xs font-medium text-slate-400 flex items-center space-x-1';
        footer.innerHTML = `<i class="fa-solid fa-grip-vertical"></i> <span>Page ${i}</span>`;
        pageContainer.appendChild(footer);

        pagesGrid.appendChild(pageContainer);

        // Render page via PDF.js
        renderPageThumbnail(pdfDocProxy, i, canvas);
    }

    // Initialize SortableJS
    if (sortableInstance) sortableInstance.destroy();
    sortableInstance = Sortable.create(pagesGrid, {
        animation: 150,
        ghostClass: 'bg-indigo-50',
        onEnd: updatePageNumbers
    });
}

async function renderPageThumbnail(pdfDoc, pageNum, canvas) {
    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 0.4 });
    const context = canvas.getContext('2d');
    canvas.height = viewport.height;
    canvas.width = viewport.width;
    await page.render({ canvasContext: context, viewport: viewport }).promise;
}

function updatePageNumbers() {
    const cards = pagesGrid.querySelectorAll('.page-card');
    cards.forEach((card, index) => {
        card.querySelector('.page-number-badge').textContent = index + 1;
        card.querySelector('span:last-child').textContent = `Page ${index + 1}`;
    });
}

function rotatePageCard(btn, angleDelta) {
    const card = btn.closest('.page-card');
    const canvas = card.querySelector('canvas');
    let currentRotation = parseInt(canvas.dataset.rotation || '0', 10);
    currentRotation = (currentRotation + angleDelta + 360) % 360;
    canvas.dataset.rotation = currentRotation;
    canvas.style.transform = `rotate(${currentRotation}deg)`;
}

function deletePageCard(btn) {
    const card = btn.closest('.page-card');
    if (pagesGrid.querySelectorAll('.page-card').length <= 1) {
        alert("Cannot delete all pages from the document.");
        return;
    }
    card.remove();
    updatePageNumbers();
}

function reversePages() {
    const cards = Array.from(pagesGrid.querySelectorAll('.page-card'));
    cards.reverse().forEach(card => pagesGrid.appendChild(card));
    updatePageNumbers();
}

async function downloadPDF() {
    try {
        const downloadBtn = document.getElementById('download-btn');
        downloadBtn.disabled = true;
        downloadBtn.innerHTML = `<i class="fa-solid fa-spinner animate-spin"></i><span>Processing...</span>`;

        const cards = pagesGrid.querySelectorAll('.page-card');
        const originalPdfDoc = await PDFLib.PDFDocument.load(loadedPdfBytes);
        const newPdfDoc = await PDFLib.PDFDocument.create();

        const indicesToCopy = [];
        const rotations = [];

        cards.forEach(card => {
            indicesToCopy.push(parseInt(card.dataset.originalIndex, 10));
            const canvas = card.querySelector('canvas');
            rotations.push(parseInt(canvas.dataset.rotation || '0', 10));
        });

        const copiedPages = await newPdfDoc.copyPages(originalPdfDoc, indicesToCopy);

        copiedPages.forEach((page, idx) => {
            const currentRot = page.getRotation().angle;
            page.setRotation(PDFLib.degrees(currentRot + rotations[idx]));
            newPdfDoc.addPage(page);
        });

        const pdfBytes = await newPdfDoc.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'reordered-document.pdf';
        link.click();

        downloadBtn.disabled = false;
        downloadBtn.innerHTML = `<i class="fa-solid fa-download"></i><span>Download Reordered PDF</span>`;
    } catch (err) {
        console.error(err);
        alert('An error occurred while generating the reordered PDF.');
        document.getElementById('download-btn').disabled = false;
        document.getElementById('download-btn').innerHTML = `<i class="fa-solid fa-download"></i><span>Download Reordered PDF</span>`;
    }
}

function resetApp() {
    loadedPdfBytes = null;
    pdfDocProxy = null;
    totalPages = 0;
    fileInput.value = '';
    uploadSection.classList.remove('hidden');
    editorSection.classList.add('hidden');
    actionButtons.classList.add('hidden');
    pagesGrid.innerHTML = '';
}