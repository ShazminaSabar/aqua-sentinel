/*
  Aqua Sentinel - Realistic Vector Submarine & Ocean Ecosystem Engine
  Single-wave tactical mission with Pause Menu, Account Settings, HTTP Cookies, and Dual External APIs.
*/

const FISH_GAME_API = 'https://marcconrad.com/uob/fish/api.php?out=json';
const MARINE_WEATHER_API = 'https://marine-api.open-meteo.com/v1/marine?latitude=6.9271&longitude=79.8612¤t=wave_height,wind_wave_direction';
const BACKEND_API_BASE = 'http://localhost:8081/api';

let canvas = null;
let ctx = null;

function readSessionCookie(name) {
    if (typeof getCookie === 'function') {
        const val = getCookie(name);
        if (val) return val;
    }
    const match = document.cookie.split('; ').find(row => row.startsWith(`${name}=`));
    return match ? decodeURIComponent(match.split('=')[1]) : '';
}

function writeSessionCookie(name, value, days = 1) {
    if (typeof setCookie === 'function') {
        setCookie(name, value, days);
    }
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

let activeCommander = readSessionCookie('aqua_user') || localStorage.getItem('aquaUser') || 'Commander';
const activeRole = readSessionCookie('aqua_role') || 'PLAYER';
let currentDifficulty = readSessionCookie('aquaDifficulty') || localStorage.getItem('aquaDifficulty') || 'Normal';
let soundEnabled = (readSessionCookie('aquaSound') || localStorage.getItem('aquaSound')) !== 'false';

let score = 0;
let baseHealth = 100;
let energy = 100;
let missionTime = 0;
let isPaused = false;
let isGameOver = false;
let isApiTriggering = false;
let currentFishSolution = null;
let lockedTarget = null;
let lastFireTime = 0;
let oceanDriftY = 0;
let overdriveTimer = 0;
let currentCombo = 1;
let bestCombo = 1;

const player = { x: 160, y: 300, radius: 50, speed: 6.5 };
const keys = {};
let torpedoes = [];
let particles = [];
let hostiles = [];
let powerUps = [];
let seaweeds = [];
let backgroundFish = [];

function clearInputState() {
    for (const code in keys) {
        keys[code] = false;
    }
}

let audioCtx = null;
function initAudio() {
    if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) audioCtx = new AudioContext();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function playSonarSound(type = 'ping') {
    if (!soundEnabled) return;
    try {
        initAudio();
        if (!audioCtx) return;

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        if (type === 'ping') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1200, audioCtx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(400, audioCtx.currentTime + 0.2);
            gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.2);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.2);
        } else if (type === 'explosion') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(150, audioCtx.currentTime);
            osc.frequency.linearRampToValueAtTime(40, audioCtx.currentTime + 0.3);
            gain.gain.setValueAtTime(0.4, audioCtx.currentTime);
            gain.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.3);
        } else if (type === 'pickup') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(520, audioCtx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(980, audioCtx.currentTime + 0.18);
            gain.gain.setValueAtTime(0.18, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.18);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.18);
        }

        osc.connect(gain);
        gain.connect(audioCtx.destination);
    } catch (e) {
        console.log('Audio error:', e);
    }
}

function resizeCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

async function fetchMarineTelemetry() {
    const telemetryElem = document.getElementById('marine-telemetry');
    try {
        const res = await fetch(MARINE_WEATHER_API);
        const data = await res.json();
        const waveHeight = data.current?.wave_height ?? 1.1;
        oceanDriftY = Math.min(1.5, Math.max(0.2, waveHeight * 0.35));
        if (telemetryElem) {
            telemetryElem.innerHTML = `<strong>🌐 LIVE MARINE API TELEMETRY</strong><br>Wave Height: <b>${waveHeight}m</b> | Drift: <b>${oceanDriftY.toFixed(2)} kn</b>`;
        }
    } catch (err) {
        oceanDriftY = 0.35;
        if (telemetryElem) {
            telemetryElem.innerHTML = `<strong>🌐 LIVE MARINE API TELEMETRY</strong><br>Standard Deep-Sea Current: <b>0.35 kn</b>`;
        }
    }
}

function updateHUD() {
    const hpBar = document.getElementById('hp-bar');
    const energyBar = document.getElementById('energy-bar');
    const scoreElem = document.getElementById('hud-score');
    const targetsElem = document.getElementById('hud-targets');
    const comboElem = document.getElementById('hud-combo');

    const remaining = hostiles.filter(h => h.active).length;

    if (hpBar) hpBar.style.width = `${Math.max(0, baseHealth)}%`;
    if (energyBar) energyBar.style.width = `${Math.max(0, energy)}%`;
    if (scoreElem) scoreElem.innerText = score;
    if (targetsElem) targetsElem.innerText = `${remaining} / ${hostiles.length}`;
    if (comboElem) comboElem.innerText = `x${currentCombo}`;
}

function spawnHostile(isCruiser = false) {
    const fromRight = Math.random() > 0.35;
    let speedMultiplier = 1.0;
    if (currentDifficulty === 'Easy') speedMultiplier = 0.8;
    if (currentDifficulty === 'Hard') speedMultiplier = 1.35;

    const scale = isCruiser ? 1.15 : 1.0;
    const hBound = canvas ? canvas.height : 600;
    const wBound = canvas ? canvas.width : 1200;

    return {
        isCruiser: isCruiser,
        scale: scale,
        x: fromRight ? wBound - 140 : 220,
        y: Math.random() * Math.max(150, hBound - 260) + 90,
        vx: (fromRight ? -(Math.random() * 1.2 + 0.8) : (Math.random() * 1.2 + 0.8)) * speedMultiplier,
        vy: ((Math.random() - 0.5) * 0.9) * speedMultiplier,
        rx: 72 * scale,
        ry: 38 * scale,
        hp: 1,
        active: true
    };
}

function initHostiles() {
    hostiles = [];
    const wBound = canvas ? canvas.width : 1200;
    for (let i = 0; i < 3; i++) {
        const h = spawnHostile(i === 1);
        h.x = wBound * (0.38 + i * 0.24);
        hostiles.push(h);
    }
    updateHUD();
}

function initEnvironment() {
    const wBound = canvas ? canvas.width : window.innerWidth;
    const hBound = canvas ? canvas.height : window.innerHeight;

    seaweeds = [];
    for (let i = 0; i < 22; i++) {
        seaweeds.push({
            x: i * (wBound / 20) + Math.random() * 20,
            height: Math.random() * 130 + 70,
            segments: 5
        });
    }

    backgroundFish = [];
    for (let i = 0; i < 22; i++) {
        backgroundFish.push({
            x: Math.random() * wBound,
            y: Math.random() * Math.max(150, hBound - 220) + 50,
            speed: Math.random() * 0.7 + 0.3,
            size: Math.random() * 14 + 8
        });
    }
}

function fireTorpedo() {
    if (isPaused || isGameOver || isApiTriggering) return;
    const now = Date.now();
    if (now - lastFireTime < 150) return;
    if (energy < 8) return;
    lastFireTime = now;

    energy = Math.max(0, energy - 8);
    updateHUD();
    playSonarSound('ping');

    const speedMult = currentDifficulty === 'Easy' ? 0.85 : (currentDifficulty === 'Hard' ? 1.25 : 1.0);

    if (overdriveTimer > 0) {
        [-14, 0, 14].forEach(offset => {
            torpedoes.push({ x: player.x + 74, y: player.y + offset, vx: 12 * speedMult, vy: 0 });
        });
    } else {
        torpedoes.push({ x: player.x + 74, y: player.y, vx: 11 * speedMult, vy: 0 });
    }
}

function togglePause() {
    if (isGameOver || isApiTriggering) return;
    const pauseModal = document.getElementById('pause-modal');
    const accountModal = document.getElementById('account-settings-modal');

    if (accountModal && accountModal.classList.contains('active')) {
        accountModal.classList.remove('active');
    }

    clearInputState();
    isPaused = !isPaused;
    if (pauseModal) {
        if (isPaused) {
            pauseModal.classList.add('active');
        } else {
            pauseModal.classList.remove('active');
            requestAnimationFrame(gameLoop);
        }
    }
}

function openAccountSettings() {
    const pauseModal = document.getElementById('pause-modal');
    const accountModal = document.getElementById('account-settings-modal');
    const feedback = document.getElementById('account-feedback');
    if (feedback) feedback.innerText = '';
    if (pauseModal) pauseModal.classList.remove('active');
    if (accountModal) accountModal.classList.add('active');
}

function closeAccountSettings() {
    const accountModal = document.getElementById('account-settings-modal');
    const pauseModal = document.getElementById('pause-modal');
    if (accountModal) accountModal.classList.remove('active');
    if (pauseModal) pauseModal.classList.add('active');
}

async function updateUsername() {
    const input = document.getElementById('new-username-input');
    const feedback = document.getElementById('account-feedback');
    const newUsername = input ? input.value.trim() : '';
    if (!newUsername) return;

    try {
        const res = await fetch(`${BACKEND_API_BASE}/players/profile?username=${encodeURIComponent(activeCommander)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ newUsername })
        });
        if (res.ok) {
            activeCommander = newUsername;
            writeSessionCookie('aqua_user', newUsername, 1);
            localStorage.setItem('aquaUser', newUsername);
            const hudUserElem = document.getElementById('hud-user');
            if (hudUserElem) hudUserElem.innerText = newUsername;
            if (input) input.value = '';
            if (feedback) feedback.innerText = '✔ Callsign updated in database!';
        } else {
            const errText = await res.text();
            if (feedback) feedback.innerText = `✖ ${errText}`;
        }
    } catch (e) {
        if (feedback) feedback.innerText = '✖ Network error updating callsign.';
    }
}

async function updatePassword() {
    const input = document.getElementById('new-password-input');
    const feedback = document.getElementById('account-feedback');
    const newPassword = input ? input.value : '';
    if (!newPassword) return;

    try {
        const res = await fetch(`${BACKEND_API_BASE}/players/profile?username=${encodeURIComponent(activeCommander)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ newPassword })
        });
        if (res.ok) {
            if (input) input.value = '';
            if (feedback) feedback.innerText = '✔ Security key updated!';
        } else {
            const errText = await res.text();
            if (feedback) feedback.innerText = `✖ ${errText}`;
        }
    } catch (e) {
        if (feedback) feedback.innerText = '✖ Network error updating security key.';
    }
}

function restartGame() {
    isGameOver = false;
    isPaused = false;
    isApiTriggering = false;
    lockedTarget = null;
    score = 0;
    currentCombo = 1;
    bestCombo = 1;
    baseHealth = 100;
    energy = 100;
    missionTime = 0;
    overdriveTimer = 0;
    torpedoes = [];
    particles = [];
    powerUps = [];
    clearInputState();
    player.x = 160;
    player.y = canvas ? canvas.height / 2 : 300;

    ['pause-modal', 'account-settings-modal', 'victory-modal', 'game-over-modal', 'success-modal', 'incorrect-modal', 'puzzleModal']
        .forEach(id => {
            const el = document.getElementById(id);
            if (el) el.classList.remove('active');
        });

    initHostiles();
    updateHUD();
    requestAnimationFrame(gameLoop);
}

function triggerSonarHack(targetSub = null) {
    if (isPaused || isGameOver || isApiTriggering) return;
    isPaused = true;
    isApiTriggering = true;
    torpedoes = [];
    clearInputState();
    lockedTarget = targetSub;
    playSonarSound('ping');

    const threatCard = document.getElementById('threat-alert-card');
    if (threatCard) threatCard.classList.add('active');

    setTimeout(async () => {
        if (threatCard) threatCard.classList.remove('active');

        const modal = document.getElementById('puzzleModal');
        const imgElem = document.getElementById('fish-puzzle-img');
        const btnGrid = document.getElementById('digit-buttons');

        if (!modal || !btnGrid) {
            isApiTriggering = false;
            isPaused = false;
            return;
        }

        btnGrid.innerHTML = '<p style="grid-column: span 5; color: #00e5ff;">Intercepting Fish API cipher...</p>';
        modal.classList.add('active');

        try {
            const res = await fetch(`${FISH_GAME_API}&_t=${Date.now()}`);
            const data = await res.json();
            currentFishSolution = parseInt(data.fish !== undefined ? data.fish : (data.solution ?? 0), 10);
            if (imgElem) imgElem.src = data.question;
        } catch (err) {
            currentFishSolution = 2;
        }

        btnGrid.innerHTML = '';
        for (let i = 0; i <= 9; i++) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'digit-btn';
            btn.innerText = i;
            btn.onclick = () => verifyFishAnswer(i);
            btnGrid.appendChild(btn);
        }
    }, 650);
}

function verifyFishAnswer(selectedDigit) {
    const puzzleModal = document.getElementById('puzzleModal');
    if (puzzleModal) puzzleModal.classList.remove('active');

    torpedoes = [];
    clearInputState();

    if (selectedDigit === currentFishSolution) {
        playSonarSound('explosion');

        if (lockedTarget) {
            spawnExplosion(lockedTarget.x, lockedTarget.y);
            lockedTarget.active = false;
            lockedTarget = null;
        }

        const earned = 200 * currentCombo;
        currentCombo++;
        if (currentCombo > bestCombo) bestCombo = currentCombo;
        score += earned;

        energy = 100;
        baseHealth = Math.min(100, baseHealth + 25);
        overdriveTimer = 500;
        updateHUD();

        const rewardLine = document.getElementById('neutralized-reward');
        if (rewardLine) {
            rewardLine.innerText = `+${earned} PTS • ENERGY RESTORED • OVERDRIVE ACTIVE`;
        }
        const successModal = document.getElementById('success-modal');
        if (successModal) successModal.classList.add('active');
    } else {
        playSonarSound('explosion');

        if (lockedTarget) {
            lockedTarget.x = Math.min((canvas ? canvas.width : 1200) - 140, lockedTarget.x + 120);
            lockedTarget = null;
        }

        currentCombo = 1;
        baseHealth = Math.max(0, baseHealth - 20);
        updateHUD();

        if (baseHealth <= 0) {
            isApiTriggering = false;
            triggerGameOver();
        } else {
            const incorrectModal = document.getElementById('incorrect-modal');
            if (incorrectModal) incorrectModal.classList.add('active');
        }
    }
}

function closeSuccessModal() {
    const successModal = document.getElementById('success-modal');
    if (successModal) successModal.classList.remove('active');

    torpedoes = [];
    clearInputState();
    isApiTriggering = false;

    if (hostiles.every(h => !h.active)) {
        triggerVictory();
    } else {
        isPaused = false;
        requestAnimationFrame(gameLoop);
    }
}

function closeIncorrectModal() {
    const incorrectModal = document.getElementById('incorrect-modal');
    if (incorrectModal) incorrectModal.classList.remove('active');

    torpedoes = [];
    clearInputState();
    isApiTriggering = false;
    isPaused = false;
    requestAnimationFrame(gameLoop);
}

async function syncScoreToBackend() {
    try {
        await fetch(`${BACKEND_API_BASE}/game/result`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                username: activeCommander,
                score: score,
                combo: bestCombo
            })
        });
    } catch (err) {
        console.error('Network error while syncing game stats:', err);
    }
}

async function triggerVictory() {
    isGameOver = true;
    isPaused = true;
    isApiTriggering = false;
    torpedoes = [];
    clearInputState();
    await syncScoreToBackend();

    const victoryScore = document.getElementById('victory-score');
    const victoryCombo = document.getElementById('victory-combo');
    if (victoryScore) victoryScore.innerText = score;
    if (victoryCombo) victoryCombo.innerText = `x${bestCombo}`;

    const victoryModal = document.getElementById('victory-modal');
    if (victoryModal) victoryModal.classList.add('active');
}

async function triggerGameOver() {
    isGameOver = true;
    isPaused = true;
    isApiTriggering = false;
    torpedoes = [];
    clearInputState();
    await syncScoreToBackend();

    const finalScoreElem = document.getElementById('final-score');
    if (finalScoreElem) finalScoreElem.innerText = score;

    const gameOverModal = document.getElementById('game-over-modal');
    if (gameOverModal) gameOverModal.classList.add('active');
}

function spawnExplosion(x, y) {
    for (let p = 0; p < 28; p++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 11,
            vy: (Math.random() - 0.5) * 11,
            life: 45
        });
    }
}

function update() {
    if (!canvas || isPaused || isGameOver || isApiTriggering) return;

    if ((keys['ArrowUp'] || keys['KeyW']) && player.y > 70) player.y -= player.speed;
    if ((keys['ArrowDown'] || keys['KeyS']) && player.y < canvas.height - 130) player.y += player.speed;
    if ((keys['ArrowLeft'] || keys['KeyA']) && player.x > 90) player.x -= player.speed;
    if ((keys['ArrowRight'] || keys['KeyD']) && player.x < canvas.width - 90) player.x += player.speed;

    player.y = Math.min(canvas.height - 130, Math.max(70, player.y + oceanDriftY * 0.25));

    if (overdriveTimer > 0) overdriveTimer--;

    backgroundFish.forEach(fish => {
        fish.x += fish.speed;
        if (fish.x > canvas.width + 60) {
            fish.x = -60;
            fish.y = Math.random() * Math.max(150, canvas.height - 220) + 50;
        }
    });

    for (let i = torpedoes.length - 1; i >= 0; i--) {
        torpedoes[i].x += torpedoes[i].vx;
        torpedoes[i].y += torpedoes[i].vy;
        if (torpedoes[i].y < -20 || torpedoes[i].x > canvas.width + 20) {
            torpedoes.splice(i, 1);
        }
    }

    for (let i = powerUps.length - 1; i >= 0; i--) {
        const p = powerUps[i];
        p.y += p.vy;
        if (Math.hypot(player.x - p.x, player.y - p.y) < player.radius + p.radius) {
            playSonarSound('pickup');
            if (p.kind === 'ENERGY') {
                energy = Math.min(100, energy + 35);
            } else {
                baseHealth = Math.min(100, baseHealth + 25);
            }
            score += 50;
            updateHUD();
            powerUps.splice(i, 1);
            continue;
        }
        if (p.y > canvas.height - 100) {
            powerUps.splice(i, 1);
        }
    }

    for (let i = hostiles.length - 1; i >= 0; i--) {
        const h = hostiles[i];
        if (!h.active) continue;

        h.x += h.vx;
        h.y += h.vy;

        if (h.x < 120 || h.x > canvas.width - 120) h.vx *= -1;
        if (h.y < 80 || h.y > canvas.height - 160) h.vy *= -1;

        for (let tIdx = torpedoes.length - 1; tIdx >= 0; tIdx--) {
            const t = torpedoes[tIdx];
            const torpedoTipX = t.x + 12;
            const hitX = Math.abs(torpedoTipX - h.x) <= h.rx + 12;
            const hitY = Math.abs(t.y - h.y) <= h.ry + 8;

            if (hitX && hitY) {
                torpedoes.splice(tIdx, 1);
                spawnExplosion(torpedoTipX, t.y);
                triggerSonarHack(h);
                return;
            }
        }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life--;
        if (pt.life <= 0) particles.splice(i, 1);
    }
}

function drawRealisticSubmarine(x, y, isHostile, scale = 1.0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    const mainColor = isHostile ? '#78281f' : (overdriveTimer > 0 ? '#0d5c46' : '#1f4e79');
    const highlightColor = isHostile ? '#ff4d6d' : (overdriveTimer > 0 ? '#00ffaa' : '#00ffff');
    const portholeColor = isHostile ? '#ff99a8' : '#a8f5ff';

    ctx.fillStyle = mainColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, 72, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = highlightColor;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = isHostile ? '#511b15' : '#153852';
    ctx.fillRect(-20, -50, 40, 28);
    ctx.strokeStyle = highlightColor;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-20, -50, 40, 28);

    ctx.strokeStyle = highlightColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -50);
    ctx.lineTo(0, -66);
    ctx.lineTo(10, -66);
    ctx.stroke();

    ctx.fillStyle = portholeColor;
    ctx.shadowBlur = 8;
    ctx.shadowColor = highlightColor;
    [-24, 0, 24].forEach(px => {
        ctx.beginPath();
        ctx.arc(px, 2, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#010b18';
        ctx.lineWidth = 1.5;
        ctx.stroke();
    });
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(isHostile ? 70 : -84, -14, 14, 28);

    ctx.restore();
}

function draw() {
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#01050a';
    ctx.fillRect(0, canvas.height - 90, canvas.width, 90);

    const time = Date.now() / 800;
    seaweeds.forEach((sw, idx) => {
        ctx.strokeStyle = '#083324';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(sw.x, canvas.height - 90);
        let currX = sw.x;
        let currY = canvas.height - 90;
        const segLen = sw.height / sw.segments;
        for (let s = 1; s <= sw.segments; s++) {
            currY -= segLen;
            currX += Math.sin(time + idx + s) * 8;
            ctx.lineTo(currX, currY);
        }
        ctx.stroke();
    });

    ctx.fillStyle = 'rgba(0, 229, 255, 0.15)';
    backgroundFish.forEach(fish => {
        ctx.beginPath();
        ctx.ellipse(fish.x, fish.y, fish.size, fish.size / 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(fish.x - fish.size, fish.y);
        ctx.lineTo(fish.x - fish.size - 8, fish.y - 6);
        ctx.lineTo(fish.x - fish.size - 8, fish.y + 6);
        ctx.closePath();
        ctx.fill();
    });

    ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
    ctx.lineWidth = 2.5;
    for (let r = 1; r <= 3; r++) {
        ctx.beginPath();
        ctx.arc(player.x, player.y, 70 + r * 50 + (Date.now() / 20) % 50, 0, Math.PI * 2);
        ctx.stroke();
    }

    drawRealisticSubmarine(player.x, player.y, false, 1.0);

    powerUps.forEach(p => {
        ctx.save();
        ctx.fillStyle = p.kind === 'ENERGY' ? '#00e5ff' : '#00ffaa';
        ctx.shadowBlur = 12;
        ctx.shadowColor = ctx.fillStyle;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#020b18';
        ctx.font = 'bold 13px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.kind === 'ENERGY' ? '⚡' : '+', p.x, p.y + 4);
        ctx.restore();
    });

    ctx.fillStyle = '#00ffaa';
    ctx.shadowBlur = 16;
    ctx.shadowColor = '#00ffaa';
    torpedoes.forEach(t => {
        ctx.fillRect(t.x, t.y - 3, 24, 6);
    });
    ctx.shadowBlur = 0;

    hostiles.forEach(h => {
        if (!h.active) return;
        drawRealisticSubmarine(h.x, h.y, true, h.scale);

        ctx.fillStyle = '#ff0033';
        ctx.shadowBlur = 16;
        ctx.shadowColor = '#ff0033';
        ctx.beginPath();
        ctx.arc(h.x + (h.vx > 0 ? 25 : -25), h.y - 4, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    });

    particles.forEach(pt => {
        ctx.fillStyle = '#00ffaa';
        ctx.globalAlpha = pt.life / 45;
        ctx.fillRect(pt.x, pt.y, 7, 7);
    });
    ctx.globalAlpha = 1;
}

function gameLoop() {
    if (!isPaused && !isGameOver && !isApiTriggering) {
        update();
        draw();
        requestAnimationFrame(gameLoop);
    }
}

window.addEventListener('DOMContentLoaded', () => {
    canvas = document.getElementById('gameCanvas');
    if (canvas) {
        ctx = canvas.getContext('2d');
        resizeCanvas();
        canvas.addEventListener('click', () => initAudio());
    }

    const hudUserElem = document.getElementById('hud-user');
    const hudRoleElem = document.getElementById('hud-role');
    if (hudUserElem) hudUserElem.innerText = activeCommander;
    if (hudRoleElem) hudRoleElem.innerText = activeRole;

    player.y = canvas ? canvas.height / 2 : 300;
    initEnvironment();
    initHostiles();
    fetchMarineTelemetry();
    updateHUD();

    window.addEventListener('resize', () => {
        resizeCanvas();
        player.x = Math.min(player.x, canvas.width - 90);
        player.y = Math.min(player.y, canvas.height - 140);
    });

    window.addEventListener('keydown', (e) => {
        initAudio();
        if (e.repeat || isApiTriggering) return;
        keys[e.code] = true;

        if ((e.code === 'Escape' || e.code === 'KeyP') && !isGameOver) {
            e.preventDefault();
            togglePause();
        }
        if (e.code === 'Space' && !isPaused && !isGameOver) {
            e.preventDefault();
            fireTorpedo();
        }
        if (e.code === 'KeyE' && !isPaused && !isGameOver) {
            e.preventDefault();
            triggerSonarHack();
        }
    });

    window.addEventListener('keyup', (e) => {
        keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
        clearInputState();
    });

    setInterval(() => {
        if (!isPaused && !isGameOver && !isApiTriggering) {
            missionTime++;
            if (energy < 100 && missionTime % 2 === 0) energy = Math.min(100, energy + 6);
            updateHUD();
        }
    }, 1000);

    setInterval(() => {
        if (!isPaused && !isGameOver && !isApiTriggering && powerUps.length < 3 && canvas) {
            powerUps.push({
                kind: Math.random() > 0.5 ? 'ENERGY' : 'REPAIR',
                x: Math.random() * (canvas.width - 240) + 120,
                y: -25,
                vy: 1.4,
                radius: 16
            });
        }
    }, 5500);

    requestAnimationFrame(gameLoop);
});