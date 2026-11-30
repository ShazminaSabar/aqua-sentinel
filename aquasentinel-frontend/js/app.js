/*
  Aqua Sentinel - App Logic & Auth Handling
  Base fetch structure and tab switching built with AI help.
*/

const API_BASE_URL = 'http://localhost:8081/api';

function initOceanAmbience() {
    const bubblesContainer = document.getElementById('bubbles-container');
    const blipsContainer = document.getElementById('blips-container');

    if (!document.getElementById('ambient-ocean-keyframes')) {
        const style = document.createElement('style');
        style.id = 'ambient-ocean-keyframes';
        style.textContent = `
            @keyframes floatBubbleUp {
                0% { transform: translateY(0) scale(0.85); opacity: 0; }
                15% { opacity: 0.85; }
                85% { opacity: 0.7; }
                100% { transform: translateY(-110vh) scale(1.15); opacity: 0; }
            }
            @keyframes pulseSonarBlip {
                0%, 100% { transform: scale(0.7); opacity: 0.2; }
                50% { transform: scale(1.4); opacity: 0.9; }
            }
        `;
        document.head.appendChild(style);
    }

    if (bubblesContainer) {
        bubblesContainer.style.position = 'fixed';
        bubblesContainer.style.inset = '0';
        bubblesContainer.style.width = '100vw';
        bubblesContainer.style.height = '100vh';
        bubblesContainer.style.pointerEvents = 'none';
        bubblesContainer.style.overflow = 'hidden';
        bubblesContainer.style.zIndex = '2';
        bubblesContainer.innerHTML = '';

        for (let i = 0; i < 30; i++) {
            const bubble = document.createElement('span');
            bubble.className = 'bubble';

            const size = Math.random() * 14 + 6;
            const left = Math.random() * 100;
            const duration = Math.random() * 9 + 8;
            const delay = Math.random() * 12;

            bubble.style.position = 'absolute';
            bubble.style.bottom = '-25px';
            bubble.style.left = `${left}%`;
            bubble.style.width = `${size}px`;
            bubble.style.height = `${size}px`;
            bubble.style.borderRadius = '50%';
            bubble.style.pointerEvents = 'none';
            bubble.style.background = 'radial-gradient(circle at 30% 30%, rgba(255, 255, 255, 0.9), rgba(0, 229, 255, 0.3) 60%, rgba(0, 150, 199, 0.1))';
            bubble.style.boxShadow = '0 0 12px rgba(0, 229, 255, 0.45), inset 0 0 4px rgba(255, 255, 255, 0.7)';
            bubble.style.animation = `floatBubbleUp ${duration}s ease-in infinite`;
            bubble.style.animationDelay = `-${delay}s`;

            bubblesContainer.appendChild(bubble);
        }
    }

    if (blipsContainer) {
        blipsContainer.style.position = 'fixed';
        blipsContainer.style.inset = '0';
        blipsContainer.style.pointerEvents = 'none';
        blipsContainer.style.zIndex = '2';
        blipsContainer.innerHTML = '';

        for (let i = 0; i < 10; i++) {
            const blip = document.createElement('span');
            blip.className = 'blip';

            const size = Math.random() * 4 + 3;
            blip.style.position = 'absolute';
            blip.style.left = `${Math.random() * 90 + 5}%`;
            blip.style.top = `${Math.random() * 85 + 5}%`;
            blip.style.width = `${size}px`;
            blip.style.height = `${size}px`;
            blip.style.borderRadius = '50%';
            blip.style.background = '#00ffaa';
            blip.style.boxShadow = '0 0 8px #00ffaa';
            blip.style.pointerEvents = 'none';
            blip.style.animation = `pulseSonarBlip ${Math.random() * 3 + 2.5}s ease-in-out infinite`;
            blip.style.animationDelay = `${Math.random() * 3}s`;

            blipsContainer.appendChild(blip);
        }
    }
}

function switchAuthTab(tab) {
    const loginBtn = document.getElementById('tab-login-btn');
    const registerBtn = document.getElementById('tab-register-btn');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const errorElem = document.getElementById('auth-error');

    if (errorElem) errorElem.innerText = '';

    if (tab === 'login') {
        loginBtn.classList.add('active');
        registerBtn.classList.remove('active');
        loginForm.classList.add('active');
        registerForm.classList.remove('active');
    } else {
        registerBtn.classList.add('active');
        loginBtn.classList.remove('active');
        registerForm.classList.add('active');
        loginForm.classList.remove('active');
    }
}

async function handleLogin(event) {
    event.preventDefault();
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;
    const errorElem = document.getElementById('auth-error');

    try {
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ username, password })
        });

        if (response.ok) {
            const user = await response.json();
            const role = user.role || (user.username.toLowerCase().startsWith('admin_') ? 'ADMIN' : 'PLAYER');

            if (typeof setCookie === 'function') {
                setCookie('aqua_user', user.username, 1);
                setCookie('aqua_role', role, 1);
            }
            localStorage.setItem('aquaUser', user.username);
            showMainMenu(user.username);
        } else {
            const errData = await response.json().catch(() => null);
            errorElem.innerText = (errData && errData.error) ? errData.error : 'Invalid username or password';
        }
    } catch (error) {
        console.error('Connection error:', error);
        errorElem.innerText = 'Unable to connect to backend server.';
    }
}

async function handleRegister(event) {
    event.preventDefault();
    const username = document.getElementById('reg-username').value;
    const password = document.getElementById('reg-password').value;
    const errorElem = document.getElementById('auth-error');

    try {
        const response = await fetch(`${API_BASE_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ username, password })
        });

        if (response.ok) {
            switchAuthTab('login');
            document.getElementById('login-username').value = username;
            document.getElementById('login-password').focus();
        } else {
            const errData = await response.json().catch(() => null);
            errorElem.innerText = (errData && errData.error) ? errData.error : 'Registration failed';
        }
    } catch (error) {
        console.error('Connection error:', error);
        errorElem.innerText = 'Unable to connect to backend server.';
    }
}

function showMainMenu(username) {
    document.getElementById('auth-screen').classList.remove('active');
    document.getElementById('menu-screen').classList.add('active');
    document.getElementById('display-username').innerText = username;
}

async function handleLogout() {
    try {
        await fetch(`${API_BASE_URL}/auth/logout`, {
            method: 'POST',
            credentials: 'include'
        });
    } catch (e) {
        console.error('Logout request error:', e);
    }

    if (typeof deleteCookie === 'function') {
        deleteCookie('aqua_user');
        deleteCookie('aqua_role');
    }
    localStorage.removeItem('aquaUser');

    document.getElementById('menu-screen').classList.remove('active');
    document.getElementById('auth-screen').classList.add('active');
}

window.addEventListener('DOMContentLoaded', () => {
    initOceanAmbience();

    const savedUser = (typeof getCookie === 'function') ? getCookie('aqua_user') : '';
    if (savedUser) {
        showMainMenu(savedUser);
    } else {
        localStorage.removeItem('aquaUser');
        switchAuthTab('login');
    }
});