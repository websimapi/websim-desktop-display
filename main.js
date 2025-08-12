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
        htmlPath = 'desktop.html'; // Changed from index.html to avoid recursion
        scriptPath = 'desktop.js';
        mobileView.style.display = 'none';
        desktopView.style.display = 'block';
    } else {
        targetView = mobileView;
        htmlPath = 'mobile.html';
        scriptPath = 'mobile.js';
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
        
        // Remove the old dynamic script if it exists
        const oldScript = document.getElementById('dynamic-view-script');
        if (oldScript) {
            oldScript.remove();
        }

        // Create a new script tag to load the module
        const script = document.createElement('script');
        script.id = 'dynamic-view-script';
        script.type = 'module';
        script.src = `./${scriptPath}`;
        script.onerror = () => {
             console.error(`Error loading script: ${scriptPath}`);
             targetView.innerHTML = `<p>Error loading script. Please refresh the page.</p>`;
        };
        document.body.appendChild(script);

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