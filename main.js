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
        htmlPath = 'index.html';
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
        
        // Dynamically import the script for the view
        import(`./${scriptPath}`);

    } catch (error) {
        console.error(`Error loading view: ${error}`);
        targetView.innerHTML = `<p>Error loading content. Please refresh the page.</p>`;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (isMobile()) {
        deviceStatus.textContent = "Mobile device detected. Loading controller...";
        loadView('mobile');
    } else {
        deviceStatus.textContent = "Desktop device detected. Loading display...";
        loadView('desktop');
    }

    showDesktopBtn.addEventListener('click', () => loadView('desktop'));
    showMobileBtn.addEventListener('click', () => loadView('mobile'));
});