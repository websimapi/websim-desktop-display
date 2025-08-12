import { Peer } from 'peerjs';
import * as poseDetection from '@tensorflow-models/pose-detection';
import '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-webgl';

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

    // --- Phase 1: QR Code Scanning ---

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
        // console.warn(`QR code scan failed: ${error}`);
    }

    html5QrCode.start({ facingMode: "environment" }, qrConfig, onScanSuccess, onScanFailure);

    // --- Phase 2: Peer Connection ---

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

    // --- Phase 3: Pose Detection ---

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
                    facingMode: 'user' // Use front camera for easier testing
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
            
            // Match canvas to video dimensions
            overlayCanvas.width = video.videoWidth;
            overlayCanvas.height = video.videoHeight;

            // Clear previous drawings
            ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
            
            // Send data to desktop
            if (peerConnection && peerConnection.open && poses && poses.length > 0) {
                const simplifiedPoses = poses.map(pose => ({ keypoints: pose.keypoints }));
                peerConnection.send(simplifiedPoses);
            }

            // Draw keypoints on mobile overlay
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
                const x = overlayCanvas.width - keypoint.x; // Flip for mirrored view
                const y = keypoint.y;
                ctx.beginPath();
                ctx.arc(x, y, 5, 0, 2 * Math.PI);
                ctx.fill();
            }
        }
    }
}

initializeMobile();