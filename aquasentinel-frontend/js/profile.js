const API_BASE_URL = 'http://localhost:8081/api';

function getActiveCommander() {
    if (typeof getCookie === 'function') {
        const cookieUser = getCookie('aqua_user');
        if (cookieUser) return cookieUser;
    }
    const match = document.cookie.split('; ').find(row => row.startsWith('aqua_user='));
    if (match) return decodeURIComponent(match.split('=')[1]);
    return localStorage.getItem('aquaUser') || '';
}

async function loadCommanderProfile() {
    const username = getActiveCommander();
    if (!username) {
        window.location.href = '../index.html';
        return;
    }

    document.getElementById('profile-username').innerText = username;

    try {
        const response = await fetch(`${API_BASE_URL}/users/${encodeURIComponent(username)}`, {
            method: 'GET',
            credentials: 'include'
        });

        if (response.ok) {
            const user = await response.json();
            document.getElementById('profile-username').innerText = user.username || username;
            document.getElementById('profile-highscore').innerText = user.highestScore ?? 0;
            document.getElementById('profile-games').innerText = user.gamesPlayed ?? 0;
            document.getElementById('profile-combo').innerText = `x${user.bestCombo ?? 0}`;

            // Highlight unlocked achievements based on live database stats
            const firstWinBadge = document.getElementById('badge-first-win');
            const threeGamesBadge = document.getElementById('badge-three-games');
            const comboBadge = document.getElementById('badge-combo');

            if (firstWinBadge && (user.highestScore ?? 0) > 0) {
                firstWinBadge.style.borderColor = '#00ffaa';
                firstWinBadge.innerText = '💎 First Win — UNLOCKED';
            }
            if (threeGamesBadge && (user.gamesPlayed ?? 0) >= 3) {
                threeGamesBadge.style.borderColor = '#00ffaa';
                threeGamesBadge.innerText = '💎 3 Games — UNLOCKED';
            }
            if (comboBadge && (user.bestCombo ?? 0) >= 5) {
                comboBadge.style.borderColor = '#00ffaa';
                comboBadge.innerText = '💎 Combo x5 — UNLOCKED';
            }
        }
    } catch (err) {
        console.error('Error fetching profile telemetry:', err);
    }
}

async function logout() {
    try {
        await fetch(`${API_BASE_URL}/auth/logout`, {
            method: 'POST',
            credentials: 'include'
        });
    } catch (e) {
        console.error('Logout error:', e);
    }

    if (typeof deleteCookie === 'function') {
        deleteCookie('aqua_user');
        deleteCookie('aqua_role');
    }
    document.cookie = 'aqua_user=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    document.cookie = 'aqua_role=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    localStorage.removeItem('aquaUser');

    window.location.href = '../index.html';
}

window.addEventListener('DOMContentLoaded', loadCommanderProfile);