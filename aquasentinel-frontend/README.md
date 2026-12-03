# Aqua Sentinel

**Module:** CIS045-3 Distributed Service Architectures  
**Institution:** University of Bedfordshire  
**GitHub Repository:** https://github.com/ShazminaSabar/aqua-sentinel.git
**Project Type:** Full-Stack Event-Driven Tactical Web Game

## Overview
Aqua Sentinel is a browser-based 2D submarine defense game built on a distributed client-server architecture. Players pilot a tactical submersible, fire torpedoes to intercept incoming hostile submarines, decrypt incoming sonar ciphers via an external puzzle web service, adapt to live marine ocean drift telemetry, and persist scores, combos, and commander profiles in a relational database.

---

* **Development & AI Acknowledgement:** The core system architecture, gameplay mechanics, Java Spring Boot backend, PostgreSQL integration, external API connections, and event handling were designed and implemented by me. Generative AI tools were used primarily for UI styling, CSS layout alignment, and visual animations (such as ocean light rays, ambient bubbles, and HUD transitions).


## System Architecture & Tech Stack

* **Frontend (`aquasentinel-frontend`):**
    * **Markup:** Semantic HTML5 (`index.html`, `html/game.html`, `html/leaderboard.html`, `html/profile.html`, `html/settings.html`).
    * **Modular Styling:** Page-specific CSS3 stylesheets (`css/style.css`, `css/game.css`, `css/leaderboard.css`, `css/profile.css`, `css/settings.css`) featuring glassmorphic HUD overlays, volumetric light rays, and CRT scanlines.
    * **Modular Client Logic:** Vanilla JavaScript (`js/app.js`, `js/cookies.js`, `js/game.js`, `js/leaderboard.js`, `js/profile.js`, `js/settings.js`), HTML5 `<canvas>` 2D rendering, and Web Audio API procedural sonar/explosion synthesis.
* **Backend (`aquasentinel-backend`):**
    * **Build & Framework:** Java Spring Boot REST API built with Gradle (`http://localhost:8081/api`).
    * **Security & Persistence:** Spring Security (BCrypt password hashing) and Spring Data JPA.
* **Database:**
    * **PostgreSQL (`aquasentinel`):** Stores user credentials, role assignments (`PLAYER` / `ADMIN`), highest scores, games played, and best combos.
* **External Web Services:**
    * **Marc Conrad Fish Game API:** Generates dynamic visual cipher challenges on torpedo impact.
    * **Open-Meteo Marine API:** Streams real-time wave height telemetry to drive vertical ocean current drift physics.

---

## Core Architectural Themes

### 1. Software Design Principles (Low Coupling & High Cohesion)
* **Frontend Modularity:** Every screen is decoupled into its own dedicated HTML, CSS, and JavaScript module (`index.html` + `style.css` + `app.js`; `game.html` + `game.css` + `game.js`; `leaderboard.html` + `leaderboard.css` + `leaderboard.js`; `profile.html` + `profile.css` + `profile.js`; `settings.html` + `settings.css` + `settings.js`), supported by a shared `cookies.js` utility module.
* **Backend Layering:** REST controllers, service/business logic, domain entities (`User`), and JPA repositories isolate HTTP request handling from database persistence.

### 2. Event-Driven Programming
* **User & Hardware Events:** Non-blocking `keydown`, `keyup`, `click`, and `change` listeners drive submarine movement (`W/A/S/D` or Arrow keys), torpedo firing (`Space`), pause states (`Esc` / `P`), and audio calibration.
* **Asynchronous Lifecycle & Game Loop:** `requestAnimationFrame` drives smooth rendering while pausing cleanly when asynchronous `fetch()` callbacks trigger the Fish API modal or outcome overlays, clearing in-flight torpedoes and active key states to prevent unintended triggers upon resume.

### 3. Interoperability
* **Cross-Platform REST/JSON Integration:** The JavaScript client interoperates with three independent services over HTTP using JSON payloads:
    1. `GET https://marcconrad.com/uob/fish/api.php?out=json` — Fetches cipher imagery and numeric solutions for target neutralization.
    2. `GET https://marine-api.open-meteo.com/v1/marine` — Retrieves live wave height data for environmental drift simulation, with graceful fallback defaults if offline.
    3. `POST /api/game/result`, `GET /api/users/{username}`, and `PUT /api/players/profile` — Synchronizes match telemetry and profile updates with the Spring Boot + PostgreSQL backend.

### 4. Virtual Identity
* **Authentication & Credential Security:** User registration and login endpoints validate credentials against BCrypt-hashed passwords stored in PostgreSQL.
* **Cookie-Based Session & Role Persistence:** Upon authentication, `aqua_user` and `aqua_role` (`PLAYER` or `ADMIN` for accounts prefixed with `admin_`) are stored in HTTP cookies (`Path=/`) via `cookies.js` and transmitted with `credentials: 'include'`, maintaining identity across all views and clearing session state on logout.

---

## Repository Structure

```text
Aqua Sentinel New/
├── aquasentinel-backend/
│   ├── gradlew
│   ├── gradlew.bat
│   ├── settings.gradle
│   ├── HELP.md
│   └── src/main/
│       ├── java/com/aquasentinel/backend/
│       │   ├── config/          # CORS & security configuration
│       │   ├── controller/      # Auth, player profile, and game result REST endpoints
│       │   ├── model/           # JPA entities (User)
│       │   ├── repository/      # Spring Data JPA repositories
│       │   └── service/         # Authentication & game progression logic
│       └── resources/
│           └── application.properties
└── aquasentinel-frontend/
    ├── css/
    │   ├── game.css             # Tactical HUD, scanlines & modal styles
    │   ├── leaderboard.css      # Fleet Leaderboard rankings styles
    │   ├── profile.css          # Commander Dossier & achievement styles
    │   ├── settings.css         # System Calibration styles
    │   └── style.css            # Global theme, login & Command Hub styles
    ├── html/
    │   ├── game.html            # Tactical submarine canvas & HUD
    │   ├── leaderboard.html     # Fleet Leaderboard rankings view
    │   ├── profile.html         # Commander Dossier view
    │   └── settings.html        # System Calibration view
    ├── js/
    │   ├── app.js               # Login/registration, ambient bubbles & menu logic
    │   ├── cookies.js           # HTTP cookie read/write/delete utilities
    │   ├── game.js              # Canvas engine, collision detection & external APIs
    │   ├── leaderboard.js       # Leaderboard data fetching & rendering
    │   ├── profile.js           # Dossier stats & achievement rendering
    │   └── settings.js          # Audio & difficulty persistence
    ├── index.html               # Authentication terminal & Command Hub main menu
    └── README.md                # Project documentation