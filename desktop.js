import { Peer } from 'peerjs';

// Elements are now loaded dynamically, so we must query for them after the view is loaded.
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

    // Initialize PeerJS
    const peer = new Peer();

    peer.on('open', (id) => {
        statusEl.textContent = `Your Peer ID is: ${id}. Waiting for mobile connection...`;
        qrContainer.style.display = 'block';
        // Generate QR code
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
            // We expect data to be an array of poses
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
        // Clear canvas
        ctx.fillStyle = '#1e1e1e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw each player
        playerPoses.forEach(pose => {
            // Find the 'nose' keypoint to represent the player's general position
            const nose = pose.keypoints.find(k => k.name === 'nose');
            if (nose && nose.score > 0.5) {
                // Invert x-axis to create a mirror effect
                const x = (1 - (nose.x / 640)) * canvas.width; // Assuming mobile camera is 640px wide
                const y = (nose.y / 480) * canvas.height; // Assuming mobile camera is 480px high
                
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

// Since this script is dynamically imported, we run the initialization function directly.
initializeDesktop();