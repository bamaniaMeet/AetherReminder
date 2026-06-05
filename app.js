/* ==========================================================================
   AetherReminder JS Core Engine — Logic, Audio Synthesizer & Dashboard
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
    // ----------------------------------------------------------------------
    // 1. Initial State Definition
    // ----------------------------------------------------------------------
    let currentUser = null;
    let reminders = [];
    let categories = [];
    
    const defaultCategories = [
        { id: "work", name: "Work", emoji: "💼", hue: 266 },
        { id: "personal", name: "Personal", emoji: "🧘", hue: 174 },
        { id: "shopping", name: "Shopping", emoji: "🛒", hue: 38 },
        { id: "health", name: "Health", emoji: "🍎", hue: 352 },
        { id: "fitness", name: "Fitness", emoji: "⚡", hue: 152 }
    ];

    // Audio context state
    let audioCtx = null;
    let alarmSoundInterval = null;
    let activeAlarmReminder = null;

    // Pomodoro Timer State
    let pomodoroTimer = null;
    let pomodoroSecondsLeft = 25 * 60;
    let pomodoroDuration = 25 * 60;
    let pomodoroMode = 'focus'; // 'focus', 'short-break', 'long-break'
    let pomodoroRunning = false;
    let selectedFocusTaskId = null;

    // Filters state
    let activeTab = "timeline";
    let searchQuery = "";
    let filterPriority = "all";
    let filterCategory = "all";

    // ----------------------------------------------------------------------
    // 2. DOM Elements Selection
    // ----------------------------------------------------------------------
    // Header & Info
    const clockEl = document.getElementById("current-time");
    const dateEl = document.getElementById("current-date");
    const notifyBtn = document.getElementById("notify-toggle-btn");
    const notifyIcon = document.getElementById("notify-icon");
    const themeBtn = document.getElementById("theme-toggle-btn");
    const themeIconLight = document.getElementById("theme-icon-light");
    const themeIconDark = document.getElementById("theme-icon-dark");
    const logoutBtn = document.getElementById("logout-btn");
    const userProfileBadge = document.getElementById("user-profile-badge");
    const userEmojiEl = document.getElementById("user-emoji");
    const userNameEl = document.getElementById("user-name");

    // Stats
    const statCompletionPctEl = document.getElementById("stat-completion-pct");
    const statProgressBarEl = document.getElementById("stat-progress-bar");
    const statTodayCountEl = document.getElementById("stat-today-count");
    const statTodaySubEl = document.getElementById("stat-today-sub");
    const statOverdueCountEl = document.getElementById("stat-overdue-count");
    const statOverdueSubEl = document.getElementById("stat-overdue-sub");
    const focusCountdownEl = document.getElementById("focus-countdown");
    const focusTaskNameEl = document.getElementById("focus-task-name");

    // Forms
    const reminderForm = document.getElementById("reminder-form");
    const inputTitle = document.getElementById("task-title");
    const inputDesc = document.getElementById("task-desc");
    const inputDate = document.getElementById("task-date");
    const inputTime = document.getElementById("task-time");
    const selectPriority = document.getElementById("task-priority");
    const selectCategory = document.getElementById("task-category");
    const selectRecurrence = document.getElementById("task-recurrence");
    const selectSound = document.getElementById("task-sound");

    // Search and Filters
    const searchInput = document.getElementById("search-input");
    const selectFilterPriority = document.getElementById("filter-priority");
    const selectFilterCategory = document.getElementById("filter-category");

    // Tabs & Timeline Display
    const tabBtns = document.querySelectorAll(".tab-btn");
    const tabTimeline = document.getElementById("tab-timeline");
    const tabGrid = document.getElementById("tab-grid");
    const timelineList = document.getElementById("timeline-list");

    // Matrix Grid Columns
    const listOverdue = document.getElementById("list-overdue");
    const listToday = document.getElementById("list-today");
    const listFuture = document.getElementById("list-future");
    const listCompleted = document.getElementById("list-completed");
    const countOverdue = document.getElementById("count-overdue");
    const countToday = document.getElementById("count-today");
    const countFuture = document.getElementById("count-future");
    const countCompleted = document.getElementById("count-completed");

    // Category Manager Modal
    const categoryModal = document.getElementById("category-modal");
    const addCatTrigger = document.getElementById("add-category-trigger");
    const closeCatModal = document.getElementById("close-category-modal");
    const createCategoryForm = document.getElementById("create-category-form");
    const inputCatName = document.getElementById("new-cat-name");
    const inputCatEmoji = document.getElementById("new-cat-emoji");
    const inputCatColor = document.getElementById("new-cat-color");
    const colorPreview = document.getElementById("color-preview");
    const modalCategoryList = document.getElementById("modal-category-list");

    // Alarm Modal
    const alarmOverlay = document.getElementById("alarm-overlay");
    const alarmCategoryTag = document.getElementById("alarm-category-tag");
    const alarmTaskTitle = document.getElementById("alarm-task-title");
    const alarmTaskDesc = document.getElementById("alarm-task-desc");
    const alarmTimeTag = document.getElementById("alarm-time-tag");
    const alarmSnoozeBtn = document.getElementById("alarm-snooze-btn");
    const alarmCompleteBtn = document.getElementById("alarm-complete-btn");
    const alarmDismissBtn = document.getElementById("alarm-dismiss-btn");

    // Pomodoro Display Elements
    const timerDisplay = document.getElementById("timer-display");
    const timerStatusLabel = document.getElementById("timer-status-label");
    const timerProgressCircle = document.getElementById("timer-progress-circle");
    const focusPlayBtn = document.getElementById("focus-play-btn");
    const focusPlayIcon = document.getElementById("focus-play-icon");
    const focusPrevBtn = document.getElementById("focus-prev-btn");
    const focusNextBtn = document.getElementById("focus-next-btn");
    const focusPresetBtns = document.querySelectorAll(".focus-preset-btn");

    // Auth Gateway Elements
    const authGateway = document.getElementById("auth-gateway");
    const tabLoginBtn = document.getElementById("tab-login-btn");
    const tabRegisterBtn = document.getElementById("tab-register-btn");
    const loginForm = document.getElementById("login-form");
    const registerForm = document.getElementById("register-form");
    const loginUsernameInput = document.getElementById("login-username");
    const loginPasswordInput = document.getElementById("login-password");
    const regUsernameInput = document.getElementById("reg-username");
    const regPasswordInput = document.getElementById("reg-password");
    const regConfirmPasswordInput = document.getElementById("reg-confirm-password");

    // ----------------------------------------------------------------------
    // 3. Crypto & Authentication Logic
    // ----------------------------------------------------------------------
    async function hashPassword(password) {
        // Fallback for non-secure contexts (like file:// protocol) where crypto.subtle is undefined
        if (!window.crypto || !window.crypto.subtle) {
            let hash = 5381;
            for (let i = 0; i < password.length; i++) {
                hash = (hash * 33) ^ password.charCodeAt(i);
            }
            return (hash >>> 0).toString(16);
        }
        
        try {
            const msgBuffer = new TextEncoder().encode(password);
            const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        } catch (err) {
            // Backup fallback hash function
            let hash = 5381;
            for (let i = 0; i < password.length; i++) {
                hash = (hash * 33) ^ password.charCodeAt(i);
            }
            return (hash >>> 0).toString(16);
        }
    }

    // Toggle Gateway Tabs
    tabLoginBtn.addEventListener("click", () => {
        tabLoginBtn.classList.add("active");
        tabRegisterBtn.classList.remove("active");
        loginForm.classList.remove("hidden");
        registerForm.classList.add("hidden");
    });

    tabRegisterBtn.addEventListener("click", () => {
        tabRegisterBtn.classList.add("active");
        tabLoginBtn.classList.remove("active");
        registerForm.classList.remove("hidden");
        loginForm.classList.add("hidden");
    });

    // Handle User Registration
    registerForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
            const username = regUsernameInput.value.trim().toLowerCase();
            const password = regPasswordInput.value;
            const confirmPassword = regConfirmPasswordInput.value;
            
            // Validation
            const usernameRegex = /^[a-z0-9_]{3,15}$/;
            if (!usernameRegex.test(username)) {
                showToast("Username must be 3-15 characters, alphanumeric/underscore only.");
                return;
            }

            if (password.length < 6) {
                showToast("Password must be at least 6 characters.");
                return;
            }

            if (password !== confirmPassword) {
                showToast("Passwords do not match.");
                return;
            }

            const users = JSON.parse(localStorage.getItem("aether_users")) || [];
            if (users.some(u => u.username === username)) {
                showToast("Username already exists.");
                return;
            }

            const emoji = document.querySelector('input[name="profile-emoji"]:checked').value;
            const passwordHash = await hashPassword(password);

            // Save User
            users.push({ username, passwordHash, emoji });
            localStorage.setItem("aether_users", JSON.stringify(users));

            // Start Session
            const sessionData = { username, emoji };
            sessionStorage.setItem("aether_session", JSON.stringify(sessionData));

            showToast("Registration successful!");
            loginUser(username, emoji);

            // Clear Form
            regUsernameInput.value = "";
            regPasswordInput.value = "";
            regConfirmPasswordInput.value = "";
        } catch (err) {
            console.error("Registration error: ", err);
            showToast("Error during registration: " + err.message);
        }
    });

    // Handle User Login
    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
            const username = loginUsernameInput.value.trim().toLowerCase();
            const password = loginPasswordInput.value;

            const users = JSON.parse(localStorage.getItem("aether_users")) || [];
            const user = users.find(u => u.username === username);

            if (!user) {
                showToast("Username not found. Register an account.");
                return;
            }

            const enteredHash = await hashPassword(password);
            if (enteredHash !== user.passwordHash) {
                showToast("Incorrect password. Please try again.");
                return;
            }

            // Start Session
            const sessionData = { username, emoji: user.emoji };
            sessionStorage.setItem("aether_session", JSON.stringify(sessionData));

            showToast(`Welcome back, ${user.username}!`);
            loginUser(username, user.emoji);

            // Clear Form
            loginUsernameInput.value = "";
            loginPasswordInput.value = "";
        } catch (err) {
            console.error("Login error: ", err);
            showToast("Error during login: " + err.message);
        }
    });

    // Logout Trigger
    logoutBtn.addEventListener("click", () => {
        logoutUser();
    });

    function loginUser(username, emoji) {
        currentUser = username;
        
        // Show Workspace & Hide Gateway
        authGateway.classList.remove("active");
        userEmojiEl.textContent = emoji;
        userNameEl.textContent = username;
        userProfileBadge.classList.remove("hidden");
        logoutBtn.classList.remove("hidden");

        // Load user-specific configurations and data
        reminders = JSON.parse(localStorage.getItem(`aether_reminders_${username}`)) || [
            {
                id: "welcome-1",
                title: `Welcome to AetherReminder, ${username}!`,
                desc: "This is your new local schedule workspace. Create some tasks using the form on the left.",
                date: getTodayString(),
                time: getShortOffsetTime(2),
                priority: "high",
                category: "personal",
                recurrence: "none",
                sound: "chime",
                status: "pending"
            }
        ];
        categories = JSON.parse(localStorage.getItem(`aether_categories_${username}`)) || defaultCategories;

        // Apply saved theme or default to dark
        const savedTheme = localStorage.getItem(`aether_theme_${username}`) || "dark";
        document.documentElement.setAttribute("data-theme", savedTheme);
        syncThemeUI(savedTheme);

        // Render Layout components
        renderCategories();
        renderReminders();
        updateStats();
        updateFocusTimerUI();
    }

    function logoutUser() {
        // Clear active sounds and session
        stopAlarmAudioLoop();
        pausePomodoro();
        
        currentUser = null;
        reminders = [];
        categories = [];
        sessionStorage.removeItem("aether_session");

        // Hide Profile, Show Gateway
        userProfileBadge.classList.add("hidden");
        logoutBtn.classList.add("hidden");
        authGateway.classList.add("active");
        
        showToast("Logged out of session.");
    }

    // ----------------------------------------------------------------------
    // 4. Core Engine Initialization
    // ----------------------------------------------------------------------
    function init() {
        // Default form date configuration
        const now = new Date();
        inputDate.value = getTodayString();
        const plusOneHour = new Date(now.getTime() + 60 * 60 * 1000);
        inputDate.min = getTodayString();
        inputTime.value = String(plusOneHour.getHours()).padStart(2, "0") + ":" + String(plusOneHour.getMinutes()).padStart(2, "0");

        // Sync notifications permissions UI
        updateNotificationIcon();

        // Check if session is already running
        const session = JSON.parse(sessionStorage.getItem("aether_session"));
        if (session) {
            loginUser(session.username, session.emoji);
        } else {
            // Keep Gateway open
            authGateway.classList.add("active");
        }

        // Initialize clock loop
        updateClock();
        setInterval(updateClock, 1000);

        // Initialize high-precision scheduling checking loop (every 1 second)
        setInterval(checkSchedulerAlarms, 1000);

        // Initialized Lucide Icons
        lucide.createIcons();
    }

    // Initialize audio context lazily on user clicks
    document.addEventListener("click", initAudio, { once: false });

    function initAudio() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume();
        }
    }

    // ----------------------------------------------------------------------
    // 5. DateTime Utilities & Clock Logic
    // ----------------------------------------------------------------------
    function getTodayString() {
        const d = new Date();
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    function getShortOffsetTime(minutesOffset) {
        const d = new Date(Date.now() + minutesOffset * 60 * 1000);
        return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    }

    function formatFullDate(dateStr) {
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        const parsed = new Date(dateStr + "T00:00:00");
        return parsed.toLocaleDateString('en-US', options);
    }

    function updateClock() {
        const now = new Date();
        const hours = String(now.getHours()).padStart(2, "0");
        const minutes = String(now.getMinutes()).padStart(2, "0");
        const seconds = String(now.getSeconds()).padStart(2, "0");
        clockEl.textContent = `${hours}:${minutes}:${seconds}`;

        const options = { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' };
        dateEl.textContent = now.toLocaleDateString("en-US", options);
    }

    // ----------------------------------------------------------------------
    // 6. Audio Synthesizer Engine (Web Audio API)
    // ----------------------------------------------------------------------
    function playSynthesizedSound(type) {
        if (!audioCtx) return;
        initAudio();
        
        const now = audioCtx.currentTime;

        if (type === "zen") {
            const osc1 = audioCtx.createOscillator();
            const osc2 = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();

            osc1.type = "sine";
            osc1.frequency.setValueAtTime(880, now);
            osc1.frequency.exponentialRampToValueAtTime(875, now + 3);

            osc2.type = "sine";
            osc2.frequency.setValueAtTime(1320, now);
            osc2.frequency.exponentialRampToValueAtTime(1318, now + 2);

            gainNode.gain.setValueAtTime(0.001, now);
            gainNode.gain.exponentialRampToValueAtTime(0.2, now + 0.05);
            gainNode.gain.exponentialRampToValueAtTime(0.001, now + 3.0);

            osc1.connect(gainNode);
            osc2.connect(gainNode);
            gainNode.connect(audioCtx.destination);

            osc1.start(now);
            osc2.start(now);
            osc1.stop(now + 3.1);
            osc2.stop(now + 3.1);
        }
        else if (type === "digital") {
            const playChirp = (delay, freq) => {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                
                osc.type = "triangle";
                osc.frequency.setValueAtTime(freq, now + delay);
                osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + delay + 0.12);

                gain.gain.setValueAtTime(0.001, now + delay);
                gain.gain.exponentialRampToValueAtTime(0.15, now + delay + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.12);

                osc.connect(gain);
                gain.connect(audioCtx.destination);
                
                osc.start(now + delay);
                osc.stop(now + delay + 0.15);
            };

            playChirp(0, 520);
            playChirp(0.15, 660);
        }
        else if (type === "chime") {
            const notes = [523.25, 659.25, 783.99, 1046.50];
            notes.forEach((freq, index) => {
                const noteDelay = index * 0.15;
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();

                osc.type = "sine";
                osc.frequency.setValueAtTime(freq, now + noteDelay);

                gain.gain.setValueAtTime(0.001, now + noteDelay);
                gain.gain.exponentialRampToValueAtTime(0.12, now + noteDelay + 0.04);
                gain.gain.exponentialRampToValueAtTime(0.001, now + noteDelay + 1.2);

                osc.connect(gain);
                gain.connect(audioCtx.destination);

                osc.start(now + noteDelay);
                osc.stop(now + noteDelay + 1.25);
            });
        }
    }

    function triggerAlarmAudioLoop(soundType) {
        stopAlarmAudioLoop();
        if (soundType === "none") return;

        playSynthesizedSound(soundType);

        alarmSoundInterval = setInterval(() => {
            playSynthesizedSound(soundType);
        }, 4000);
    }

    function stopAlarmAudioLoop() {
        if (alarmSoundInterval) {
            clearInterval(alarmSoundInterval);
            alarmSoundInterval = null;
        }
    }

    // ----------------------------------------------------------------------
    // 7. Native Browser Notifications Logic
    // ----------------------------------------------------------------------
    function updateNotificationIcon() {
        if (!("Notification" in window)) {
            notifyBtn.style.display = "none";
            return;
        }
        
        if (Notification.permission === "granted") {
            notifyIcon.setAttribute("data-lucide", "bell");
            notifyBtn.classList.add("accented-border");
            notifyBtn.querySelector(".btn-text").textContent = "Alerts Enabled";
        } else if (Notification.permission === "denied") {
            notifyIcon.setAttribute("data-lucide", "bell-off");
            notifyBtn.querySelector(".btn-text").textContent = "Alerts Blocked";
            notifyBtn.style.opacity = "0.5";
        } else {
            notifyIcon.setAttribute("data-lucide", "bell-off");
            notifyBtn.querySelector(".btn-text").textContent = "Enable Alerts";
        }
        lucide.createIcons();
    }

    notifyBtn.addEventListener("click", () => {
        if (!("Notification" in window)) {
            showToast("System Notifications not supported on this browser.");
            return;
        }
        
        Notification.requestPermission().then((permission) => {
            updateNotificationIcon();
            if (permission === "granted") {
                showToast("System Notifications successfully activated!");
                playSynthesizedSound("chime");
            } else if (permission === "denied") {
                showToast("Notifications were blocked. Enable them in browser settings.");
            }
        });
    });

    function showNativeNotification(reminder) {
        if (Notification.permission === "granted") {
            const category = categories.find(c => c.id === reminder.category);
            const emoji = category ? category.emoji : "🎯";
            
            const notification = new Notification(`${emoji} Reminder: ${reminder.title}`, {
                body: reminder.desc || "Scheduled reminder alert is due now.",
                icon: "favicon.ico"
            });

            notification.onclick = () => {
                window.focus();
                triggerAlarmOverlay(reminder);
            };
        }
    }

    // ----------------------------------------------------------------------
    // 8. Scheduler Checking Loop & Actions
    // ----------------------------------------------------------------------
    function checkSchedulerAlarms() {
        if (!currentUser) return; // Only trigger alarms if user session is active
        if (activeAlarmReminder) return;

        const now = new Date();
        const todayStr = getTodayString();
        const currentHoursMinutes = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");

        const dueReminders = reminders.filter(r => {
            if (r.status !== "pending") return false;
            if (r.date > todayStr) return false;
            if (r.date < todayStr) return true;
            return r.time <= currentHoursMinutes;
        });

        if (dueReminders.length > 0) {
            dueReminders.sort((a, b) => {
                const priorityWeight = { high: 3, medium: 2, low: 1 };
                if (priorityWeight[b.priority] !== priorityWeight[a.priority]) {
                    return priorityWeight[b.priority] - priorityWeight[a.priority];
                }
                return a.time.localeCompare(b.time);
            });

            triggerAlarmOverlay(dueReminders[0]);
        }
    }

    function triggerAlarmOverlay(reminder) {
        activeAlarmReminder = reminder;
        
        const category = categories.find(c => c.id === reminder.category);
        alarmCategoryTag.textContent = `${category ? category.emoji : "🎯"} ${category ? category.name : "Schedule"}`;
        
        const themeColor = category ? `hsl(${category.hue}, 80%, 45%)` : "var(--accent)";
        alarmCategoryTag.style.color = themeColor;
        
        alarmTaskTitle.textContent = reminder.title;
        alarmTaskDesc.textContent = reminder.desc || "No description provided.";
        alarmTimeTag.textContent = `Scheduled at: ${reminder.time} on ${reminder.date}`;

        alarmOverlay.classList.add("active");
        triggerAlarmAudioLoop(reminder.sound);
        showNativeNotification(reminder);
    }

    alarmCompleteBtn.addEventListener("click", () => {
        if (!activeAlarmReminder) return;
        completeReminder(activeAlarmReminder.id);
        closeAlarmOverlay();
    });

    alarmSnoozeBtn.addEventListener("click", () => {
        if (!activeAlarmReminder) return;
        snoozeReminder(activeAlarmReminder.id);
        closeAlarmOverlay();
    });

    alarmDismissBtn.addEventListener("click", () => {
        if (!activeAlarmReminder) return;
        dismissReminder(activeAlarmReminder.id);
        closeAlarmOverlay();
    });

    function closeAlarmOverlay() {
        stopAlarmAudioLoop();
        alarmOverlay.classList.remove("active");
        activeAlarmReminder = null;
        renderReminders();
        updateStats();
    }

    function completeReminder(id) {
        const idx = reminders.findIndex(r => r.id === id);
        if (idx === -1) return;

        const rem = reminders[idx];
        rem.status = "done";

        if (rem.recurrence && rem.recurrence !== "none") {
            generateNextRecurrence(rem);
        }

        saveData();
        showToast(`"${rem.title}" marked as complete!`);
    }

    function snoozeReminder(id) {
        const idx = reminders.findIndex(r => r.id === id);
        if (idx === -1) return;

        const rem = reminders[idx];
        const now = new Date();
        const snoozedTime = new Date(now.getTime() + 5 * 60 * 1000);
        
        rem.date = snoozedTime.getFullYear() + "-" + 
                   String(snoozedTime.getMonth() + 1).padStart(2, "0") + "-" + 
                   String(snoozedTime.getDate()).padStart(2, "0");
        
        rem.time = String(snoozedTime.getHours()).padStart(2, "0") + ":" + 
                   String(snoozedTime.getMinutes()).padStart(2, "0");
        
        rem.status = "pending";

        saveData();
        showToast(`"${rem.title}" snoozed for 5 minutes.`);
    }

    function dismissReminder(id) {
        const idx = reminders.findIndex(r => r.id === id);
        if (idx === -1) return;

        const rem = reminders[idx];
        rem.status = "overdue";
        
        saveData();
        showToast(`Alarm dismissed. Task is marked as Overdue.`);
    }

    function generateNextRecurrence(completedRem) {
        const nextRem = { ...completedRem, id: generateUniqueId(), status: "pending" };
        const dateObj = new Date(completedRem.date + "T00:00:00");
        
        if (completedRem.recurrence === "daily") {
            dateObj.setDate(dateObj.getDate() + 1);
        } else if (completedRem.recurrence === "weekly") {
            dateObj.setDate(dateObj.getDate() + 7);
        } else if (completedRem.recurrence === "monthly") {
            dateObj.setMonth(dateObj.getMonth() + 1);
        }

        const year = dateObj.getFullYear();
        const month = String(dateObj.getMonth() + 1).padStart(2, "0");
        const day = String(dateObj.getDate()).padStart(2, "0");
        
        nextRem.date = `${year}-${month}-${day}`;
        reminders.push(nextRem);
    }

    // ----------------------------------------------------------------------
    // 9. Categories Operations & Rendering
    // ----------------------------------------------------------------------
    function renderCategories() {
        selectCategory.innerHTML = "";
        selectFilterCategory.innerHTML = '<option value="all">All Categories</option>';

        categories.forEach(cat => {
            const opt = document.createElement("option");
            opt.value = cat.id;
            opt.textContent = `${cat.emoji} ${cat.name}`;
            selectCategory.appendChild(opt);

            const filterOpt = document.createElement("option");
            filterOpt.value = cat.id;
            filterOpt.textContent = `${cat.emoji} ${cat.name}`;
            selectFilterCategory.appendChild(filterOpt);
        });

        modalCategoryList.innerHTML = "";
        categories.forEach(cat => {
            const count = reminders.filter(r => r.category === cat.id && r.status !== 'done').length;
            const li = document.createElement("li");
            li.className = "modal-category-item";
            li.innerHTML = `
                <div class="cat-item-left">
                    <span class="cat-color-dot" style="background-color: hsl(${cat.hue}, 80%, 50%)"></span>
                    <span class="cat-item-emoji">${cat.emoji}</span>
                    <span class="cat-item-name">${cat.name}</span>
                </div>
                <div class="cat-item-right">
                    <span class="cat-item-count">${count} active</span>
                    <button class="node-btn delete delete-cat-btn" data-cat-id="${cat.id}" title="Remove category">
                        <i data-lucide="trash-2"></i>
                    </button>
                </div>
            `;
            modalCategoryList.appendChild(li);
        });

        document.querySelectorAll(".delete-cat-btn").forEach(btn => {
            btn.addEventListener("click", (e) => {
                const catId = e.currentTarget.getAttribute("data-cat-id");
                if (catId === "work" || catId === "personal") {
                    showToast("Cannot delete core system categories.");
                    return;
                }

                categories = categories.filter(c => c.id !== catId);
                reminders.forEach(r => {
                    if (r.category === catId) r.category = "personal";
                });

                saveData();
                renderCategories();
                renderReminders();
                updateStats();
            });
        });
        
        lucide.createIcons();
    }

    addCatTrigger.addEventListener("click", () => {
        categoryModal.classList.add("active");
    });

    closeCatModal.addEventListener("click", () => {
        categoryModal.classList.remove("active");
    });

    inputCatColor.addEventListener("input", (e) => {
        colorPreview.style.backgroundColor = `hsl(${e.target.value}, 80%, 50%)`;
    });

    createCategoryForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = inputCatName.value.trim();
        const emoji = inputCatEmoji.value.trim();
        const hue = parseInt(inputCatColor.value);

        if (!name || !emoji) return;
        const id = name.toLowerCase().replace(/\s+/g, "-");
        
        if (categories.some(c => c.id === id)) {
            showToast("Category title already exists!");
            return;
        }

        categories.push({ id, name, emoji, hue });
        saveData();
        renderCategories();
        
        inputCatName.value = "";
        inputCatEmoji.value = "🎯";
        inputCatColor.value = "180";
        colorPreview.style.backgroundColor = "hsl(180, 80%, 50%)";
        showToast(`Category "${name}" created!`);
    });

    // ----------------------------------------------------------------------
    // 10. Reminders Processing & Rendering
    // ----------------------------------------------------------------------
    function renderReminders() {
        timelineList.innerHTML = "";
        listOverdue.innerHTML = "";
        listToday.innerHTML = "";
        listFuture.innerHTML = "";
        listCompleted.innerHTML = "";

        const sortedReminders = [...reminders].sort((a, b) => {
            const dateCompare = a.date.localeCompare(b.date);
            if (dateCompare !== 0) return dateCompare;
            return a.time.localeCompare(b.time);
        });

        const todayStr = getTodayString();
        let itemsRenderedInTimeline = 0;

        let overdueCount = 0;
        let todayCount = 0;
        let futureCount = 0;
        let completedCount = 0;

        sortedReminders.forEach(rem => {
            const categoryMatch = (filterCategory === "all" || rem.category === filterCategory);
            const priorityMatch = (filterPriority === "all" || rem.priority === filterPriority);
            const textMatch = (searchQuery === "" || 
                               rem.title.toLowerCase().includes(searchQuery) || 
                               (rem.desc && rem.desc.toLowerCase().includes(searchQuery)));

            if (!categoryMatch || !priorityMatch || !textMatch) return;

            const isCompleted = rem.status === "done";
            let displayStatus = rem.status;

            const isToday = rem.date === todayStr;
            const isPast = rem.date < todayStr;
            const now = new Date();
            const currentHoursMinutes = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
            const isTimePastToday = isToday && rem.time <= currentHoursMinutes;

            if (!isCompleted) {
                if (isPast || isTimePastToday) {
                    displayStatus = "overdue";
                } else {
                    displayStatus = "pending";
                }
            }

            const cat = categories.find(c => c.id === rem.category) || { emoji: "🎯", name: "General", hue: 174 };

            const node = document.createElement("div");
            node.className = `timeline-node status-${displayStatus}`;
            node.setAttribute("data-id", rem.id);
            node.innerHTML = `
                <div class="timeline-indicator"></div>
                <div class="node-left">
                    <div class="node-checkbox-wrapper">
                        <button class="node-checkbox" title="Toggle Completion status">
                            <i data-lucide="check"></i>
                        </button>
                    </div>
                    <div class="node-main-info">
                        <div class="node-title-row">
                            <span class="node-title">${escapeHtml(rem.title)}</span>
                            <span class="node-badge badge-priority-${rem.priority}">${rem.priority}</span>
                            <span class="node-badge" style="background-color: hsl(${cat.hue}, 90%, 96%); color: hsl(${cat.hue}, 90%, 35%); border: 1px solid hsl(${cat.hue}, 90%, 85%)">
                                ${cat.emoji} ${cat.name}
                            </span>
                        </div>
                        ${rem.desc ? `<p class="node-desc">${escapeHtml(rem.desc)}</p>` : ''}
                        <div class="node-footer">
                            <span class="node-footer-item">
                                <i data-lucide="calendar"></i>
                                <span>${isToday ? 'Today' : formatFullDate(rem.date)}</span>
                            </span>
                            <span class="node-footer-item">
                                <i data-lucide="clock"></i>
                                <span>${rem.time}</span>
                            </span>
                            ${rem.recurrence !== 'none' ? `
                            <span class="node-footer-item">
                                <i data-lucide="repeat"></i>
                                <span>${rem.recurrence}</span>
                            </span>` : ''}
                        </div>
                    </div>
                </div>
                <div class="node-actions">
                    ${!isCompleted ? `
                    <button class="node-btn focus focus-session-btn" title="Focus on this task">
                        <i data-lucide="hourglass"></i>
                    </button>
                    ` : ''}
                    <button class="node-btn delete delete-reminder-btn" title="Delete Schedule">
                        <i data-lucide="trash-2"></i>
                    </button>
                </div>
            `;
            
            timelineList.appendChild(node);
            itemsRenderedInTimeline++;

            const columnNode = node.cloneNode(true);
            if (isCompleted) {
                listCompleted.appendChild(columnNode);
                completedCount++;
            } else if (displayStatus === "overdue") {
                listOverdue.appendChild(columnNode);
                overdueCount++;
            } else if (isToday) {
                listToday.appendChild(columnNode);
                todayCount++;
            } else {
                listFuture.appendChild(columnNode);
                futureCount++;
            }
        });

        countOverdue.textContent = overdueCount;
        countToday.textContent = todayCount;
        countFuture.textContent = futureCount;
        countCompleted.textContent = completedCount;

        if (itemsRenderedInTimeline === 0) {
            timelineList.innerHTML = `
                <div class="empty-state">
                    <i data-lucide="sparkles" class="empty-icon animate-pulse"></i>
                    <p>No reminders match active filters. Set a new task or adjust filters.</p>
                </div>
            `;
        }

        attachReminderNodeEvents();
        lucide.createIcons();
    }

    function attachReminderNodeEvents() {
        document.querySelectorAll(".node-checkbox").forEach(btn => {
            btn.addEventListener("click", (e) => {
                const node = e.currentTarget.closest(".timeline-node");
                const id = node.getAttribute("data-id");
                const idx = reminders.findIndex(r => r.id === id);
                if (idx === -1) return;

                const rem = reminders[idx];
                if (rem.status === "done") {
                    rem.status = "pending";
                    showToast(`"${rem.title}" re-opened.`);
                } else {
                    completeReminder(id);
                }
                saveData();
                renderReminders();
                updateStats();
            });
        });

        document.querySelectorAll(".focus-session-btn").forEach(btn => {
            btn.addEventListener("click", (e) => {
                const node = e.currentTarget.closest(".timeline-node");
                const id = node.getAttribute("data-id");
                const rem = reminders.find(r => r.id === id);
                if (!rem) return;

                selectedFocusTaskId = rem.id;
                focusTaskNameEl.textContent = rem.title;
                showToast(`Focus target locked on: "${rem.title}"`);
                setPomodoroMode('focus', 25 * 60);

                document.querySelector(".focus-card").scrollIntoView({ behavior: 'smooth' });
            });
        });

        document.querySelectorAll(".delete-reminder-btn").forEach(btn => {
            btn.addEventListener("click", (e) => {
                const node = e.currentTarget.closest(".timeline-node");
                const id = node.getAttribute("data-id");
                
                reminders = reminders.filter(r => r.id !== id);
                saveData();
                renderReminders();
                updateStats();
                showToast("Schedule reminder deleted.");
            });
        });
    }

    reminderForm.addEventListener("submit", (e) => {
        e.preventDefault();
        
        const title = inputTitle.value.trim();
        const desc = inputDesc.value.trim();
        const date = inputDate.value;
        const time = inputTime.value;
        const priority = selectPriority.value;
        const category = selectCategory.value;
        const recurrence = selectRecurrence.value;
        const sound = selectSound.value;

        if (!title || !date || !time) return;

        const newReminder = {
            id: generateUniqueId(),
            title,
            desc,
            date,
            time,
            priority,
            category,
            recurrence,
            sound,
            status: "pending"
        };

        reminders.push(newReminder);
        saveData();
        renderReminders();
        updateStats();

        inputTitle.value = "";
        inputDesc.value = "";
        showToast("New reminder successfully injected!");
    });

    // ----------------------------------------------------------------------
    // 11. Dashboard Statistics Operations
    // ----------------------------------------------------------------------
    function updateStats() {
        const todayStr = getTodayString();
        const total = reminders.length;
        const completed = reminders.filter(r => r.status === "done").length;
        const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
        
        statCompletionPctEl.textContent = `${percent}%`;
        statProgressBarEl.style.width = `${percent}%`;

        const todayList = reminders.filter(r => r.date === todayStr && r.status !== "done");
        statTodayCountEl.textContent = todayList.length;
        statTodaySubEl.textContent = `${todayList.length} active scheduled today`;

        const now = new Date();
        const currentHoursMinutes = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
        
        const overdueList = reminders.filter(r => {
            if (r.status === "done") return false;
            if (r.date < todayStr) return true;
            return r.date === todayStr && r.time <= currentHoursMinutes;
        });

        statOverdueCountEl.textContent = overdueList.length;
        if (overdueList.length > 0) {
            statOverdueSubEl.textContent = `${overdueList.length} items need attention!`;
            statOverdueSubEl.className = "stat-subtext text-danger";
        } else {
            statOverdueSubEl.textContent = "All caught up!";
            statOverdueSubEl.className = "stat-subtext text-success";
        }
    }

    // ----------------------------------------------------------------------
    // 12. Pomodoro Focus Timer Engine
    // ----------------------------------------------------------------------
    function updateFocusTimerUI() {
        const minutes = Math.floor(pomodoroSecondsLeft / 60);
        const seconds = pomodoroSecondsLeft % 60;
        const text = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
        
        timerDisplay.textContent = text;
        focusCountdownEl.textContent = text;

        const progressPct = (pomodoroDuration - pomodoroSecondsLeft) / pomodoroDuration;
        const offset = 283 * (1 - progressPct);
        timerProgressCircle.style.strokeDashoffset = offset;

        if (pomodoroRunning) {
            focusPlayIcon.setAttribute("data-lucide", "pause");
        } else {
            focusPlayIcon.setAttribute("data-lucide", "play");
        }
        lucide.createIcons();
    }

    function startPomodoro() {
        if (pomodoroRunning) return;
        pomodoroRunning = true;
        initAudio();

        pomodoroTimer = setInterval(() => {
            if (pomodoroSecondsLeft > 0) {
                pomodoroSecondsLeft--;
                updateFocusTimerUI();
            } else {
                clearInterval(pomodoroTimer);
                pomodoroRunning = false;
                
                playSynthesizedSound("chime");
                showToast(`Timer alert: "${pomodoroMode === 'focus' ? 'Focus session' : 'Rest period'}" has ended!`);
                
                if (pomodoroMode === 'focus') {
                    if (selectedFocusTaskId) {
                        completeReminder(selectedFocusTaskId);
                        selectedFocusTaskId = null;
                        focusTaskNameEl.textContent = "No active task";
                    }
                    setPomodoroMode('short-break', 5 * 60);
                } else {
                    setPomodoroMode('focus', 25 * 60);
                }
                
                updateStats();
                renderReminders();
            }
        }, 1000);

        updateFocusTimerUI();
    }

    function pausePomodoro() {
        if (!pomodoroRunning) return;
        clearInterval(pomodoroTimer);
        pomodoroRunning = false;
        updateFocusTimerUI();
    }

    function setPomodoroMode(mode, durationSeconds) {
        pausePomodoro();
        pomodoroMode = mode;
        pomodoroDuration = durationSeconds;
        pomodoroSecondsLeft = durationSeconds;
        
        if (mode === 'focus') {
            timerStatusLabel.textContent = "Focus Flow";
            timerStatusLabel.style.color = "var(--secondary)";
            timerProgressCircle.style.stroke = "var(--secondary)";
        } else {
            timerStatusLabel.textContent = "Take Rest";
            timerStatusLabel.style.color = "var(--accent)";
            timerProgressCircle.style.stroke = "var(--accent)";
        }

        focusPresetBtns.forEach(btn => {
            const btnMode = btn.getAttribute("data-mode");
            const btnDur = parseInt(btn.getAttribute("data-duration")) * 60;
            if (btnMode === mode && btnDur === durationSeconds) {
                btn.classList.add("active");
            } else {
                btn.classList.remove("active");
            }
        });

        updateFocusTimerUI();
    }

    focusPlayBtn.addEventListener("click", () => {
        if (pomodoroRunning) {
            pausePomodoro();
        } else {
            startPomodoro();
        }
    });

    focusPrevBtn.addEventListener("click", () => {
        pausePomodoro();
        pomodoroSecondsLeft = pomodoroDuration;
        updateFocusTimerUI();
        showToast("Focus timer reset.");
    });

    focusNextBtn.addEventListener("click", () => {
        pausePomodoro();
        if (pomodoroMode === 'focus') {
            setPomodoroMode('short-break', 5 * 60);
        } else {
            setPomodoroMode('focus', 25 * 60);
        }
        showToast("Session skipped.");
    });

    focusPresetBtns.forEach(btn => {
        btn.addEventListener("click", (e) => {
            const mode = e.target.getAttribute("data-mode");
            const mins = parseInt(e.target.getAttribute("data-duration"));
            setPomodoroMode(mode, mins * 60);
        });
    });

    // ----------------------------------------------------------------------
    // 13. Filtering & Search UI Controllers
    // ----------------------------------------------------------------------
    searchInput.addEventListener("input", (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        renderReminders();
    });

    selectFilterPriority.addEventListener("change", (e) => {
        filterPriority = e.target.value;
        renderReminders();
    });

    selectFilterCategory.addEventListener("change", (e) => {
        filterCategory = e.target.value;
        renderReminders();
    });

    tabBtns.forEach(btn => {
        btn.addEventListener("click", (e) => {
            const tabName = e.currentTarget.getAttribute("data-tab");
            tabBtns.forEach(b => b.classList.remove("active"));
            e.currentTarget.classList.add("active");

            activeTab = tabName;
            if (tabName === "timeline") {
                tabTimeline.classList.add("active");
                tabGrid.classList.remove("active");
            } else {
                tabTimeline.classList.remove("active");
                tabGrid.classList.add("active");
            }
            renderReminders();
        });
    });

    // ----------------------------------------------------------------------
    // 14. System Themes & Toggle
    // ----------------------------------------------------------------------
    themeBtn.addEventListener("click", () => {
        if (!currentUser) return;
        const currentTheme = document.documentElement.getAttribute("data-theme");
        const nextTheme = currentTheme === "dark" ? "light" : "dark";
        
        document.documentElement.setAttribute("data-theme", nextTheme);
        localStorage.setItem(`aether_theme_${currentUser}`, nextTheme);
        syncThemeUI(nextTheme);
        showToast(`Switched theme to ${nextTheme === 'dark' ? 'Dark Mode' : 'Light Mode'}`);
    });

    function syncThemeUI(theme) {
        if (theme === "dark") {
            themeIconLight.classList.add("hidden");
            themeIconDark.classList.remove("hidden");
        } else {
            themeIconLight.classList.remove("hidden");
            themeIconDark.classList.add("hidden");
        }
    }

    // ----------------------------------------------------------------------
    // 15. Data Helpers, Storage & Notifications
    // ----------------------------------------------------------------------
    function saveData() {
        if (!currentUser) return;
        localStorage.setItem(`aether_reminders_${currentUser}`, JSON.stringify(reminders));
        localStorage.setItem(`aether_categories_${currentUser}`, JSON.stringify(categories));
    }

    function generateUniqueId() {
        return Math.random().toString(36).substring(2, 9) + Date.now().toString(36).substring(4);
    }

    function escapeHtml(string) {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#x27;',
            "/": '&#x2F;'
        };
        const reg = /[&<>"'/]/ig;
        return string.replace(reg, (match) => map[match]);
    }

    function showToast(message, duration = 3000) {
        const oldToast = document.querySelector(".toast-alert");
        if (oldToast) oldToast.remove();

        const toast = document.createElement("div");
        toast.className = "toast-alert glass animate-slide-up";
        toast.innerHTML = `
            <i data-lucide="sparkles" style="color: var(--accent); width:16px; height:16px;"></i>
            <span>${message}</span>
        `;
        
        Object.assign(toast.style, {
            position: "fixed",
            bottom: "24px",
            right: "24px",
            padding: "12px 20px",
            borderRadius: "var(--border-radius-sm)",
            fontSize: "0.85rem",
            fontWeight: "600",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            zIndex: "9999",
            pointerEvents: "none",
            boxShadow: "var(--shadow-premium)",
            border: "1px solid var(--accent)",
            backgroundColor: "var(--bg-modal)",
            color: "var(--text-primary)"
        });

        document.body.appendChild(toast);
        lucide.createIcons();

        setTimeout(() => {
            toast.style.opacity = "0";
            toast.style.transform = "translateY(10px)";
            toast.style.transition = "all 0.4s ease";
            setTimeout(() => toast.remove(), 400);
        }, duration);
    }

    document.getElementById("play-sound-test").addEventListener("click", () => {
        playSynthesizedSound("zen");
    });

    // Run Engine
    init();
});
