let currentSelectedDifficulty = 'Normal';

function readSetting(name, fallback) {
    if (typeof getCookie === 'function') {
        const cookieVal = getCookie(name);
        if (cookieVal) return cookieVal;
    }
    return localStorage.getItem(name) || fallback;
}

function writeSetting(name, value) {
    if (typeof setCookie === 'function') {
        setCookie(name, value, 7);
    }
    localStorage.setItem(name, value);
}

window.addEventListener('DOMContentLoaded', () => {
    currentSelectedDifficulty = readSetting('aquaDifficulty', 'Normal');
    const savedSound = readSetting('aquaSound', 'true');

    const soundToggle = document.getElementById('global-sound-toggle');
    if (soundToggle) {
        soundToggle.checked = (savedSound === 'true');
    }

    document.querySelectorAll('.btn-diff').forEach(btn => {
        if (btn.innerText.trim().toLowerCase() === currentSelectedDifficulty.toLowerCase()) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
});

function selectDifficulty(level, btnElement) {
    document.querySelectorAll('.btn-diff').forEach(b => b.classList.remove('active'));
    btnElement.classList.add('active');
    currentSelectedDifficulty = level;
}

function playTestSonarSound() {
    const soundToggle = document.getElementById('global-sound-toggle');
    if (!soundToggle || !soundToggle.checked) return;

    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.3);

        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start();
        osc.stop(ctx.currentTime + 0.3);
    } catch (e) {
        console.log('AudioContext blocked or unsupported.');
    }
}

function saveGlobalSettings() {
    const soundToggle = document.getElementById('global-sound-toggle');
    const soundEnabled = soundToggle ? soundToggle.checked : true;

    writeSetting('aquaDifficulty', currentSelectedDifficulty);
    writeSetting('aquaSound', String(soundEnabled));

    playTestSonarSound();

    const msg = document.getElementById('save-status');
    if (msg) msg.innerText = '✔ CALIBRATION SAVED';

    setTimeout(() => {
        goBackToMenu();
    }, 550);
}

function goBackToMenu() {
    const referrer = document.referrer;
    if (referrer && referrer.includes('game.html')) {
        window.location.href = 'game.html';
    } else {
        window.location.href = '../index.html';
    }
}