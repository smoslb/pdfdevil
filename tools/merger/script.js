let selectedFiles = [];

const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const fileContainer = document.getElementById('fileContainer');
const fileList = document.getElementById('fileList');
const fileCount = document.getElementById('fileCount');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingText = document.getElementById('loadingText');

// Drag and drop event listeners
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
    const dt = e.dataTransfer;
    const files = dt.files;
    handleFiles(files);
});

fileInput.addEventListener('change', (e) => {
    handleFiles(e.target.files);
    fileInput.value = ''; // Reset input to allow choosing same files again if needed
});

function handleFiles(files) {
    for (let i = 0; i < files.length; i++) {
        if (files[i].type === 'application/pdf') {
            selectedFiles.push(files[i]);
        } else {
            alert(`File "${files[i].name}" is not a valid PDF and was skipped.`);
        }
    }
    updateFileListUI();
}

function updateFileListUI() {
    if (selectedFiles.length > 0) {
        fileContainer.style.display = 'block';
    } else {
        fileContainer.style.display = 'none';
    }

    fileCount.textContent = selectedFiles.length;
    fileList.innerHTML = '';

    selectedFiles.forEach((file, index) => {
        const li = document.createElement('li');
        li.className = 'file-item';

        li.innerHTML = `
                    <div class="file-info">
                        <i class="fa-solid fa-file-pdf"></i>
                        <div class="file-details">
                            <h4>${file.name}</h4>
                            <span>${formatBytes(file.size)}</span>
                        </div>
                    </div>
                    <div class="file-actions">
                        <button class="action-btn" ${index === 0 ? 'disabled style="opacity:0.3; cursor:not-allowed;"' : ''} onclick="moveFile(${index}, -1)" title="Move Up"><i class="fa-solid fa-arrow-up"></i></button>
                        <button class="action-btn" ${index === selectedFiles.length - 1 ? 'disabled style="opacity:0.3; cursor:not-allowed;"' : ''} onclick="moveFile(${index}, 1)" title="Move Down"><i class="fa-solid fa-arrow-down"></i></button>
                        <button class="action-btn delete" onclick="removeFile(${index})" title="Delete"><i class="fa-solid fa-trash-can"></i></button>
                    </div>
                `;
        fileList.appendChild(li);
    });
}

function removeFile(index) {
    selectedFiles.splice(index, 1);
    updateFileListUI();
}

function clearAllFiles() {
    selectedFiles = [];
    updateFileListUI();
}

function moveFile(index, direction) {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= selectedFiles.length) return;
    const temp = selectedFiles[index];
    selectedFiles[index] = selectedFiles[newIndex];
    selectedFiles[newIndex] = temp;
    updateFileListUI();
}

function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

// Core PDF Merge Logic using pdf-lib
async function mergePDFs() {
    if (selectedFiles.length < 2) {
        alert('Please select at least 2 PDF files to merge.');
        return;
    }

    loadingOverlay.classList.add('active');
    loadingText.textContent = "Merging your PDFs securely...";

    try {
        const mergedPdf = await PDFLib.PDFDocument.create();

        for (let i = 0; i < selectedFiles.length; i++) {
            loadingText.textContent = `Processing file ${i + 1} of ${selectedFiles.length}...`;
            const fileArrayBuffer = await selectedFiles[i].arrayBuffer();
            const pdf = await PDFLib.PDFDocument.load(fileArrayBuffer);
            const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
            copiedPages.forEach((page) => {
                mergedPdf.addPage(page);
            });
        }

        loadingText.textContent = "Finalizing merged document...";
        const mergedPdfFileBytes = await mergedPdf.save();

        // Trigger download
        const blob = new Blob([mergedPdfFileBytes], { type: 'application/pdf' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `merged_document_${Date.now()}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setTimeout(() => {
            loadingOverlay.classList.remove('active');
        }, 500);

    } catch (error) {
        console.error(error);
        alert('An error occurred while merging the PDF files. Please ensure the files are valid and not password-protected.');
        loadingOverlay.classList.remove('active');
    }
}