// New file to handle view switching
const viewSelector = document.getElementById('view-selector');
const deviceStatus = document.getElementById('device-status');
const desktopView = document.getElementById('desktop-view');
const mobileView = document.getElementById('mobile-view');
const showDesktopBtn = document.getElementById('show-desktop-btn');
const showMobileBtn = document.getElementById('show-mobile-btn');

const isMobile = () => /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

async function loadView(viewType) {
    viewSelector.style.display = 'none';
    let targetView, htmlPath, scriptPath;

    if (viewType === 'desktop') {
        targetView = desktopView;
        htmlPath = 'desktop.html';
        scriptPath = './desktop.js'; // Use relative path for import
        mobileView.style.display = 'none';
        desktopView.style.display = 'block';
    } else {
        targetView = mobileView;
        htmlPath = 'mobile.html';
        scriptPath = './mobile.js'; // Use relative path for import
        desktopView.style.display = 'none';
        mobileView.style.display = 'block';
    }

    try {
        const response = await fetch(htmlPath);
        if (!response.ok) throw new Error(`Failed to load ${htmlPath}`);
        const html = await response.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        const content = doc.querySelector('body').innerHTML; // Get only body content
        targetView.innerHTML = content;
        
        // Dynamically import the module. This ensures the HTML is in the DOM first.
        const viewModule = await import(scriptPath);
        if (viewModule && typeof viewModule.default === 'function') {
            viewModule.default(); // Run the initialization function
        } else {
            throw new Error(`Module ${scriptPath} does not have a default export function.`);
        }

    } catch (error) {
        console.error(`Error loading view: ${error}`);
        targetView.innerHTML = `<p>Error loading content. Please refresh the page.</p>`;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (isMobile()) {
        deviceStatus.textContent = "Mobile device detected. Loading controller...";
        // Delay loading to ensure view is ready
        setTimeout(() => loadView('mobile'), 100);
    } else {
        deviceStatus.textContent = "Desktop device detected. Loading display...";
        // Delay loading to ensure view is ready
        setTimeout(() => loadView('desktop'), 100);
    }

    showDesktopBtn.addEventListener('click', () => loadView('desktop'));
    showMobileBtn.addEventListener('click', () => loadView('mobile'));
});