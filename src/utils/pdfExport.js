import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

export function detectIOS() {
    if (typeof navigator === 'undefined') return false;
    if (/iPad|iPhone|iPod/.test(navigator.userAgent)) return true;
    return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

async function waitForImages(root) {
    const images = Array.from(root.querySelectorAll('img'));
    if (images.length === 0) return;

    await Promise.all(
        images.map(
            (img) =>
                new Promise((resolve) => {
                    if (img.complete && img.naturalWidth > 0) return resolve();
                    const done = () => resolve();
                    img.addEventListener('load', done, { once: true });
                    img.addEventListener('error', done, { once: true });
                })
        )
    );
}

export async function createPdfBlobFromElement(element, {
    filename = 'document.pdf',
    scale = 2,
    backgroundColor = '#ffffff'
} = {}) {
    if (!element) throw new Error('No content element provided');

    // Clone into an offscreen container so we can enforce A4 sizing.
    const container = document.createElement('div');
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    container.style.top = '0';
    container.style.width = '210mm';
    container.style.background = backgroundColor;
    container.style.padding = '20px';
    container.style.fontFamily = 'Arial, sans-serif';

    const clone = element.cloneNode(true);
    container.appendChild(clone);
    document.body.appendChild(container);

    try {
        await waitForImages(container);

        const canvas = await html2canvas(container, {
            scale,
            useCORS: true,
            logging: false,
            backgroundColor,
            imageTimeout: 15_000
        });

        const imgWidth = 210; // A4 width in mm
        const pageHeight = 297; // A4 height in mm
        const imgHeight = (canvas.height * imgWidth) / canvas.width;

        const pdf = new jsPDF('p', 'mm', 'a4');

        let heightLeft = imgHeight;
        let position = 0;

        const imgData = canvas.toDataURL('image/png');

        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;

        while (heightLeft > 0) {
            position = heightLeft - imgHeight;
            pdf.addPage();
            pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
            heightLeft -= pageHeight;
        }

        const blob = pdf.output('blob');
        return { blob, filename, pdf };
    } finally {
        try {
            document.body.removeChild(container);
        } catch {
            // ignore
        }
    }
}

export async function openPdfFromElement(element, options = {}) {
    const { blob } = await createPdfBlobFromElement(element, options);
    openPdfBlob(blob);
}

export async function downloadPdfFromElement(element, options = {}) {
    const { pdf, filename } = await createPdfBlobFromElement(element, options);
    // This matches the shared working pattern: jsPDF handles the download.
    pdf.save(filename);
}

export function openPdfBlob(blob) {
    const url = URL.createObjectURL(blob);

    // iOS Safari is happiest when navigating the current tab.
    if (detectIOS()) {
        window.location.href = url;
        // Revoke later to avoid breaking Safari's native viewer.
        setTimeout(() => {
            try {
                URL.revokeObjectURL(url);
            } catch {
                // ignore
            }
        }, 60_000);
        return;
    }

    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => {
        try {
            URL.revokeObjectURL(url);
        } catch {
            // ignore
        }
    }, 60_000);
}

export function downloadPdfBlob(blob, filename) {
    const url = URL.createObjectURL(blob);

    // iOS Safari can't reliably "download" blob URLs; use native viewer share.
    if (detectIOS()) {
        window.location.href = url;
        setTimeout(() => {
            try {
                URL.revokeObjectURL(url);
            } catch {
                // ignore
            }
        }, 60_000);
        return;
    }

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();

    // Do not remove the element or revoke the URL immediately to avoid 0-byte corrupt downloads in Chrome/Firefox.
    setTimeout(() => {
        try {
            document.body.removeChild(link);
        } catch (err) {
            // ignore
        }
    }, 100);

    setTimeout(() => {
        try {
            URL.revokeObjectURL(url);
        } catch {
            // ignore
        }
    }, 60_000);
}
