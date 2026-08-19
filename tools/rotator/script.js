// Initialize Lucide Icons
lucide.createIcons();

let pdfDocBytes = null;
let pdfName = '';
let pageRotations = []; // Stores rotation angle for each page (0, 90, 180, 270)
let totalPages = 0;

const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const loader = document.getElementById('loader');
const loaderText = document.getElementById('loaderText');

// Drag and Drop Events
['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    }, false);
});

['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
    }, false);
});

dropZone.addEventListener('drop', (e) => {
    const files = e.dataTransfer.files;
    if (files.length > 0 && files[0].type === 'application/pdf') {
        handleFile(files[0]);
    } else {
        alert('Please upload a valid PDF file.');
    }
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFile(e.target.files[0]);
    }
});

async function handleFile(file) {
    showLoader('Loading PDF previews...');
    pdfName = file.name;

    try {
        const arrayBuffer = await file.arrayBuffer();
        pdfDocBytes = arrayBuffer;

        // Display file details
        document.getElementById('fileNameDisplay').textContent = file.name;
        document.getElementById('fileSizeDisplay').textContent = `(${(file.size / (1024 * 1024)).toFixed(2)} MB)`;

        // Load PDF with PDF.js for rendering previews
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
        const pdfPreviewDoc = await loadingTask.promise;
        totalPages = pdfPreviewDoc.numPages;

        pageRotations = new Array(totalPages).fill(0);

        await renderPreviews(pdfPreviewDoc);

        // Switch UI views
        document.getElementById('upload-section').style.display = 'none';
        document.getElementById('workspace').style.display = 'block';
        document.getElementById('newFileBtn').style.display = 'inline-flex';
    } catch (error) {
        console.error(error);
        alert('Failed to parse PDF file. It might be password protected or corrupted.');
    } finally {
        hideLoader();
    }
}

async function renderPreviews(pdfPreviewDoc) {
    const grid = document.getElementById('pagesGrid');
    grid.innerHTML = '';

    for (let i = 1; i <= totalPages; i++) {
        const pageCard = document.createElement('div');
        pageCard.className = 'page-card';
        pageCard.innerHTML = `
                    <div class="page-preview-wrapper" id="preview-wrapper-${i}">
                        <canvas id="canvas-${i}"></canvas>
                    </div>
                    <div class="page-footer">
                        <span class="page-number">Page ${i}</span>
                        <button class="rotate-btn" title="Rotate 90° Clockwise" onclick="rotatePage(${i - 1})">
                            <i data-lucide="rotate-cw" style="width: 18px; height: 18px;"></i>
                        </button>
                    </div>
                `;
        grid.appendChild(pageCard);

        // Render page thumbnail
        const page = await pdfPreviewDoc.getPage(i);
        const canvas = document.getElementById(`canvas-${i}`);
        const context = canvas.getContext('2d');
        const viewport = page.getViewport({ scale: 0.3 }); // Thumbnail scale

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        await page.render({
            canvasContext: context,
            viewport: viewport
        }).promise;
    }
    lucide.createIcons();
}

function rotatePage(pageIndex) {
    pageRotations[pageIndex] = (pageRotations[pageIndex] + 90) % 360;
    const canvas = document.getElementById(`canvas-${pageIndex + 1}`);
    canvas.style.transform = `rotate(${pageRotations[pageIndex]}deg)`;
}

function rotateAll(degrees) {
    for (let i = 0; i < totalPages; i++) {
        pageRotations[i] = (pageRotations[i] + degrees) % 360;
        const canvas = document.getElementById(`canvas-${i + 1}`);
        canvas.style.transform = `rotate(${pageRotations[i]}deg)`;
    }
}

async function downloadPdf() {
    showLoader('Generating rotated PDF...');
    try {
        const { PDFDocument } = PDFLib;
        const pdfDoc = await PDFDocument.load(pdfDocBytes);
        const pages = pdfDoc.getPages();

        pages.forEach((page, idx) => {
            const currentRotation = page.getRotation().angle;
            const additionalRotation = pageRotations[idx];
            page.setRotation(PDFLib.degrees(currentRotation + additionalRotation));
        });

        const modifiedPdfBytes = await pdfDoc.save();

        // Trigger download
        const blob = new Blob([modifiedPdfBytes], { type: 'application/pdf' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `rotated_${pdfName}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } catch (error) {
        console.error(error);
        alert('Error generating final PDF.');
    } finally {
        hideLoader();
    }
}

function resetApp() {
    pdfDocBytes = null;
    pdfName = '';
    pageRotations = [];
    totalPages = 0;
    fileInput.value = '';
    document.getElementById('workspace').style.display = 'none';
    document.getElementById('newFileBtn').style.display = 'none';
    document.getElementById('upload-section').style.display = 'block';
}

function showLoader(text) {
    loaderText.textContent = text;
    loader.style.display = 'flex';
}

function hideLoader() {
    loader.style.display = 'none';
}