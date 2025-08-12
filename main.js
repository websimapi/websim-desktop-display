import { Peer } from 'peerjs';
import 'qrcodejs';
import * as poseDetection from '@tensorflow-models/pose-detection';
import '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-webgl';

// --- View Switching Logic ---
const viewSelector = document.getElementById('view-selector');
const deviceStatus = document.getElementById('device-status');
const desktopView = document.getElementById('desktop-view');
const mobileView = document.getElementById('mobile-view');
const showDesktopBtn = document.getElementById('show-desktop-btn');
const showMobileBtn = document.getElementById('show-mobile-btn');

const isMobile = () => /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

async function loadView(viewType) {
    viewSelector.style.display = 'none';
    let targetView, htmlPath, initFunction;

    if (viewType === 'desktop') {
        targetView = desktopView;
        htmlPath = 'desktop.html';
        initFunction = initializeDesktop;
        mobileView.style.display = 'none';
        desktopView.style.display = 'block';
    } else {
        targetView = mobileView;
        htmlPath = 'mobile.html';
        initFunction = initializeMobile;
        desktopView.style.display = 'none';
        mobileView.style.display = 'block';
    }

    try {
        const response = await fetch(htmlPath);
        if (!response.ok) throw new Error(`Failed to load ${htmlPath}`);
        const html = await response.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        const content = doc.querySelector('body').innerHTML;
        targetView.innerHTML = content;

        if (typeof initFunction === 'function') {
            initFunction();
        } else {
            throw new Error(`Initialization function for ${viewType} not found.`);
        }

    } catch (error) {
        console.error(`Error loading view: ${error}`);
        targetView.innerHTML = `<p>Error loading content. Please refresh the page.</p>`;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (isMobile()) {
        deviceStatus.textContent = "Mobile device detected. Loading controller...";
        setTimeout(() => loadView('mobile'), 100);
    } else {
        deviceStatus.textContent = "Desktop device detected. Loading display...";
        setTimeout(() => loadView('desktop'), 100);
    }

    showDesktopBtn.addEventListener('click', () => loadView('desktop'));
    showMobileBtn.addEventListener('click', () => loadView('mobile'));
});


// --- Desktop Logic (from desktop.js) ---
function initializeDesktop() {
    const statusEl = document.getElementById('status');
    const qrContainer = document.getElementById('qr-container');
    const qrcodeEl = document.getElementById('qrcode');
    const canvas = document.getElementById('game-canvas');
    if (!canvas) {
        console.error("Desktop elements not found. Retrying...");
        setTimeout(initializeDesktop, 100);
        return;
    }
    const ctx = canvas.getContext('2d');

    let playerPoses = [];

    const peer = new Peer();

    peer.on('open', (id) => {
        statusEl.textContent = `Your Peer ID is: ${id}. Waiting for mobile connection...`;
        qrContainer.style.display = 'block';
        qrcodeEl.innerHTML = ''; // Clear previous QR code if any
        new QRCode(qrcodeEl, {
            text: id,
            width: 256,
            height: 256,
            colorDark : "#000000",
            colorLight : "#ffffff",
            correctLevel : QRCode.CorrectLevel.H
        });
    });

    peer.on('connection', (conn) => {
        statusEl.textContent = 'Mobile client connected!';
        qrContainer.style.display = 'none';
        canvas.style.display = 'block';
        resizeCanvas();

        conn.on('data', (data) => {
            if (Array.isArray(data)) {
                playerPoses = data;
            }
        });

        conn.on('close', () => {
            statusEl.textContent = 'Mobile client disconnected. Please refresh to start over.';
            playerPoses = [];
        });
    });

    peer.on('error', (err) => {
        console.error(err);
        statusEl.textContent = `Error: ${err.message}. Please refresh the page.`;
    });

    function resizeCanvas() {
        canvas.width = window.innerWidth * 0.9;
        canvas.height = window.innerHeight * 0.7;
    }

    function draw() {
        ctx.fillStyle = '#1e1e1e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        playerPoses.forEach(pose => {
            const nose = pose.keypoints.find(k => k.name === 'nose');
            if (nose && nose.score > 0.5) {
                const x = (1 - (nose.x / 640)) * canvas.width; // Mirror mobile view
                const y = (nose.y / 480) * canvas.height;
                
                ctx.fillStyle = 'cyan';
                ctx.beginPath();
                ctx.arc(x, y, 20, 0, 2 * Math.PI);
                ctx.fill();

                ctx.fillStyle = 'white';
                ctx.font = '12px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('Player', x, y + 35);
            }
        });

        requestAnimationFrame(draw);
    }

    window.addEventListener('resize', resizeCanvas);
    draw();
}


// --- Mobile Logic (from mobile.js) ---
function initializeMobile() {
    const statusEl = document.getElementById('status');
    const readerContainer = document.getElementById('reader-container');
    const videoContainer = document.getElementById('video-container');
    const video = document.getElementById('video');
    const overlayCanvas = document.getElementById('overlay-canvas');
    
    if (!overlayCanvas) {
        console.error("Mobile elements not found. Retrying...");
        setTimeout(initializeMobile, 100);
        return;
    }
    const ctx = overlayCanvas.getContext('2d');

    let detector;
    let peerConnection;
    let detectorRunning = false;

    const html5QrCode = new Html5Qrcode("reader");
    const qrConfig = { fps: 10, qrbox: { width: 250, height: 250 } };

    function onScanSuccess(decodedText, decodedResult) {
        statusEl.textContent = `QR Code scanned! Connecting to peer: ${decodedText}`;
        html5QrCode.stop().then(() => {
            readerContainer.style.display = 'none';
            connectToPeer(decodedText);
        }).catch(err => console.error("Failed to stop QR scanner", err));
    }

    function onScanFailure(error) {
        // This is called frequently, so logging is commented out.
        // console.warn(`QR code scan failed: ${error}`);
    }

    html5QrCode.start({ facingMode: "environment" }, qrConfig, onScanSuccess, onScanFailure)
      .catch(err => {
        statusEl.textContent = `QR Scanner Error: ${err}. Please allow camera access.`;
      });


    function connectToPeer(desktopId) {
        const peer = new Peer();
        peer.on('open', (id) => {
            statusEl.textContent = 'Connecting...';
            peerConnection = peer.connect(desktopId);
            peerConnection.on('open', () => {
                statusEl.textContent = 'Connected! Starting camera and pose detection.';
                videoContainer.style.display = 'block';
                startPoseDetection();
            });
            peerConnection.on('error', (err) => {
                statusEl.textContent = `Connection error: ${err}. Please refresh and try again.`;
                console.error('Peer connection error', err);
            });
        });
        peer.on('error', (err) => {
            statusEl.textContent = `PeerJS error: ${err}. Please refresh and try again.`;
            console.error('PeerJS error', err);
        });
    }

    async function createDetector() {
        const model = poseDetection.SupportedModels.MoveNet;
        const detectorConfig = {
            modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
            enableTracking: true,
            trackerType: poseDetection.TrackerType.BoundingBox,
        };
        return poseDetection.createDetector(model, detectorConfig);
    }

    async function startPoseDetection() {
        try {
            statusEl.textContent = 'Loading pose detection model...';
            detector = await createDetector();
            statusEl.textContent = 'Initializing camera...';

            const stream = await navigator.mediaDevices.getUserMedia({ 
                'video': {
                    width: 640,
                    height: 480,
                    facingMode: 'user'
                }, 
            });
            video.srcObject = stream;
            
            video.addEventListener('loadeddata', () => {
                detectorRunning = true;
                statusEl.textContent = 'Pose detection active!';
                renderLoop();
            });
        } catch (error) {
            console.error("Error starting pose detection:", error);
            statusEl.textContent = `Error: ${error.message}`;
        }
    }

    async function renderLoop() {
        if (detector && detectorRunning) {
            const poses = await detector.estimatePoses(video, {flipHorizontal: false});
            
            overlayCanvas.width = video.videoWidth;
            overlayCanvas.height = video.videoHeight;
            ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
            
            if (peerConnection && peerConnection.open && poses && poses.length > 0) {
                const simplifiedPoses = poses.map(pose => ({ keypoints: pose.keypoints }));
                peerConnection.send(simplifiedPoses);
            }

            drawResults(poses);
        }
        requestAnimationFrame(renderLoop);
    }

    function drawResults(poses) {
        for (const pose of poses) {
            drawKeypoints(pose.keypoints);
        }
    }

    function drawKeypoints(keypoints) {
        ctx.fillStyle = 'LawnGreen';
        ctx.strokeStyle = 'White';
        ctx.lineWidth = 2;

        for (const keypoint of keypoints) {
            if (keypoint.score > 0.5) {
                const x = overlayCanvas.width - keypoint.x;
                const y = keypoint.y;
                ctx.beginPath();
                ctx.arc(x, y, 5, 0, 2 * Math.PI);
                ctx.fill();
            }
        }
    }
}