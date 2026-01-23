// Main Application Logic

const DEFAULT_RATE_LIMIT_INTERVAL = getDefaultRateLimitInterval();
const THEME_STORAGE_KEY = 'rtlt_theme';
const DEFAULT_AVATAR = '🙂';
const AVAILABLE_AVATARS = ['🙂', '😎', '🤠', '😺', '🐼', '🚀', '🌟', '🧭', '🎪'];
const POI_PREDICTION_MIN_CHARS = 3;
const POI_PREDICTION_DEBOUNCE = 250;
const MAX_POI_RESULTS = 5;

// Theme Management
function initializeTheme() {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    
    if (savedTheme) {
        document.documentElement.setAttribute('data-theme', savedTheme);
    }
    
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', handleSystemThemeChange);
}

function handleSystemThemeChange(event) {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    if (!savedTheme) {
        // CSS will handle this automatically
    }
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    
    let newTheme;
    if (currentTheme === 'dark') {
        newTheme = 'light';
    } else if (currentTheme === 'light') {
        newTheme = 'dark';
    } else {
        newTheme = prefersDark ? 'light' : 'dark';
    }
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem(THEME_STORAGE_KEY, newTheme);
}

function setupThemeToggle() {
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', toggleTheme);
    }
}

// Initialize theme immediately to prevent flash
initializeTheme();

// Application State
const AppState = {
    isTracking: false,
    currentUser: null,  // { username, isAdmin, avatar }
    currentUserId: null, // For Firebase operations (anonymous UID)
    currentLocation: null,
    otherUsers: new Map(),
    distances: new Map(),
    lastLocationUpdate: 0,
    rateLimitInterval: DEFAULT_RATE_LIMIT_INTERVAL,
    gpsPreset: null,
    isReady: false,
    hasLocationEntry: false,
    pendingReadySync: false,
    unsubscribeFunctions: [],
    sessionPois: new Map(),
    ownPoiIds: new Set(),
    poiListenersReady: false,
    poiSelectedPlace: null,
    poiSearchTimeout: null,
    poiServices: {
        autocomplete: null,
        places: null,
        sessionToken: null
    },
    currentPoiSearchTarget: null, // Target container for POI search results (for custom location form)
    previewPoiMarker: null,
    // Game visibility state - controls which players are shown on map
    gameVisibility: {
        inGame: false,          // Is player currently in a game?
        gameId: null,           // Current game ID
        status: null,           // 'lobby' | 'in_progress' | 'finished' | null
        myTeam: null,           // Current player's team ('hiders' | 'seekers' | null)
        gamePlayers: new Map()  // Map of username -> { odeid, team, ... } for players in current game
    }
};

const PoiUI = {
    form: null,
    nameInput: null,
    latInput: null,
    lngInput: null,
    searchInput: null,
    resultsContainer: null,
    listContainer: null,
    useCurrentBtn: null
};

// ==================== AUTH MODAL HANDLING ====================

function initializeAuthModal() {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const authTabs = document.querySelectorAll('.auth-tab');
    
    // Tab switching
    authTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const targetTab = tab.dataset.tab;
            switchAuthTab(targetTab);
        });
    });
    
    // Login form submission
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    // Register form submission
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);
    }
}

function switchAuthTab(tabName) {
    const authTabs = document.querySelectorAll('.auth-tab');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const modalTitle = document.getElementById('authModalTitle');
    const modalSubtitle = document.getElementById('authModalSubtitle');
    
    authTabs.forEach(tab => {
        tab.classList.toggle('active', tab.dataset.tab === tabName);
    });
    
    if (tabName === 'login') {
        loginForm.style.display = 'block';
        registerForm.style.display = 'none';
        modalTitle.textContent = 'Welcome Back!';
        modalSubtitle.textContent = 'Sign in to continue';
    } else {
        loginForm.style.display = 'none';
        registerForm.style.display = 'block';
        modalTitle.textContent = 'Create Account';
        modalSubtitle.textContent = 'Join to start tracking';
    }
    
    // Clear errors
    document.getElementById('loginError').style.display = 'none';
    document.getElementById('registerError').style.display = 'none';
}

async function handleLogin(event) {
    event.preventDefault();
    
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    const errorEl = document.getElementById('loginError');
    const submitBtn = document.getElementById('loginSubmit');
    
    submitBtn.disabled = true;
    submitBtn.textContent = 'Logging in...';
    errorEl.style.display = 'none';
    
    try {
        const result = await window.UserAuth.login(username, password);
        
        if (result.success) {
            AppState.currentUser = result.user;
            hideAuthModal();
            onAuthSuccess();
        } else {
            errorEl.textContent = result.error;
            errorEl.style.display = 'block';
        }
    } catch (error) {
        errorEl.textContent = 'Login failed. Please try again.';
        errorEl.style.display = 'block';
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Login';
    }
}

async function handleRegister(event) {
    event.preventDefault();
    
    const username = document.getElementById('registerUsername').value.trim();
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('registerConfirmPassword').value;
    const errorEl = document.getElementById('registerError');
    const submitBtn = document.getElementById('registerSubmit');
    
    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating account...';
    errorEl.style.display = 'none';
    
    try {
        const result = await window.UserAuth.register(username, password, confirmPassword);
        
        if (result.success) {
            AppState.currentUser = result.user;
            hideAuthModal();
            onAuthSuccess();
        } else {
            errorEl.textContent = result.error;
            errorEl.style.display = 'block';
        }
    } catch (error) {
        errorEl.textContent = 'Registration failed. Please try again.';
        errorEl.style.display = 'block';
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Account';
    }
}

function showAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) {
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
        switchAuthTab('login');
        
        setTimeout(() => {
            const usernameInput = document.getElementById('loginUsername');
            if (usernameInput) usernameInput.focus();
        }, 100);
    }
}

function hideAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) {
        // Blur any active element inside the modal to prevent ARIA errors
        if (modal.contains(document.activeElement)) {
            document.activeElement.blur();
        }
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
    }
}

function onAuthSuccess() {
    // Update profile UI
    updateProfileUI();
    
    // Enable controls
    setControlsEnabled(true);
    
    // Show/hide admin section
    updateAdminVisibility();
    
    // Clean up old location entries (old sessions and stale data)
    // This prevents duplicate markers and keeps database clean
    if (AppState.currentUser && AppState.currentUserId) {
        window.Database.cleanupOldLocationEntries(
            AppState.currentUser.username,
            AppState.currentUserId
        ).catch(error => {
            // Log but don't block login process
            console.warn('[CLEANUP] Error during login cleanup:', error);
        });
        
        // Set up periodic cleanup every 30 minutes
        // Clear any existing interval first
        if (AppState.cleanupInterval) {
            clearInterval(AppState.cleanupInterval);
        }
        
        AppState.cleanupInterval = setInterval(() => {
            if (AppState.currentUser && AppState.currentUserId) {
                window.Database.cleanupOldLocationEntries(
                    AppState.currentUser.username,
                    AppState.currentUserId
                ).catch(error => {
                    console.warn('[CLEANUP] Error during periodic cleanup:', error);
                });
            }
        }, 30 * 60 * 1000); // 30 minutes
    }
    
    // Setup database listeners and continue app initialization
    setupDatabaseListeners();
    setupPoiRealtimeListeners();
    
    // Initialize map if not already done
    initializeMapIfNeeded();
    
    updateStatus('ready', 'Ready to track');
    
    // Show game choice modal after login
    showGameChoiceModal();
}

// ==================== GAME CHOICE MODAL ====================

function showGameChoiceModal() {
    const modal = document.getElementById('gameChoiceModal');
    if (modal) {
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
    }
}

function hideGameChoiceModal() {
    const modal = document.getElementById('gameChoiceModal');
    if (modal) {
        // Blur any active element inside the modal to prevent ARIA errors
        if (modal.contains(document.activeElement)) {
            document.activeElement.blur();
        }
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
    }
}

function initializeGameChoiceModal() {
    const createBtn = document.getElementById('gameChoiceCreate');
    const joinBtn = document.getElementById('gameChoiceJoin');
    const skipBtn = document.getElementById('gameChoiceSkip');
    
    if (createBtn) {
        createBtn.addEventListener('click', () => {
            // Hide the choice modal first
            hideGameChoiceModal();
            
            // Try multiple approaches to create game
            // Approach 1: Call GameSession directly (if available)
            if (window.GameSession && typeof window.GameSession.createGame === 'function') {
                window.GameSession.createGame();
                return;
            }
            
            // Approach 2: Trigger sidebar button click
            const sidebarCreateBtn = document.getElementById('createGameBtn');
            if (sidebarCreateBtn) {
                sidebarCreateBtn.click();
                return;
            }
            
            // Fallback: Show error
            showError('Game system not ready. Please refresh the page.');
        });
    }
    
    if (joinBtn) {
        joinBtn.addEventListener('click', () => {
            // Hide the choice modal first
            hideGameChoiceModal();
            
            // Try multiple approaches to join game
            // Approach 1: Call GameSession directly (if available)
            if (window.GameSession && typeof window.GameSession.showJoinModal === 'function') {
                window.GameSession.showJoinModal();
                return;
            }
            
            // Approach 2: Trigger sidebar button click
            const sidebarJoinBtn = document.getElementById('joinGameBtn');
            if (sidebarJoinBtn) {
                sidebarJoinBtn.click();
                return;
            }
            
            // Fallback: Show error
            showError('Game system not ready. Please refresh the page.');
        });
    }
    
    if (skipBtn) {
        skipBtn.addEventListener('click', () => {
            hideGameChoiceModal();
        });
    }
}

function handleLogout() {
    // Stop tracking if active
    if (AppState.isTracking) {
        stopTracking();
    }
    
    // Clear periodic cleanup interval
    if (AppState.cleanupInterval) {
        clearInterval(AppState.cleanupInterval);
        AppState.cleanupInterval = null;
    }
    
    // Clear user state
    window.UserAuth.logout();
    AppState.currentUser = null;
    
    // Reset UI
    setControlsEnabled(false);
    updateAdminVisibility();
    
    // Show auth modal
    showAuthModal();
    
    updateStatus('ready', 'Logged out');
}

// ==================== PROFILE & UI ====================

function updateProfileUI() {
    const nameDisplay = document.getElementById('profileNameDisplay');
    const avatarDisplay = document.getElementById('profileAvatarDisplay');
    const hintText = document.getElementById('profileHintText');
    
    if (!AppState.currentUser) {
        if (nameDisplay) nameDisplay.textContent = 'Not logged in';
        if (avatarDisplay) avatarDisplay.textContent = DEFAULT_AVATAR;
        if (hintText) hintText.textContent = 'Please login to continue';
        return;
    }
    
    const { username, avatar, isAdmin } = AppState.currentUser;
    if (nameDisplay) nameDisplay.textContent = username;
    if (avatarDisplay) avatarDisplay.textContent = avatar || DEFAULT_AVATAR;
    if (hintText) {
        hintText.textContent = isAdmin ? '🔐 Admin Account' : 'Logged in';
    }
}

function setControlsEnabled(enabled) {
    const toggleBtn = document.getElementById('toggleTracking');
    const readyBtn = document.getElementById('readyToggle');
    const poiForm = document.getElementById('poiForm');
    
    if (toggleBtn) toggleBtn.disabled = !enabled;
    if (readyBtn) readyBtn.disabled = !enabled;
    if (poiForm) {
        const inputs = poiForm.querySelectorAll('input, button');
        inputs.forEach(input => input.disabled = !enabled);
    }
}

function updateAdminVisibility() {
    const adminSection = document.getElementById('adminSection');
    
    if (adminSection) {
        const isAdmin = AppState.currentUser && AppState.currentUser.isAdmin;
        adminSection.style.display = isAdmin ? 'block' : 'none';
        
        if (isAdmin) {
            loadAdminPoiList();
        }
    }
    
    // Show/hide debug button based on admin status
    const isAdmin = AppState.currentUser && AppState.currentUser.isAdmin;
    if (window.DEBUG_MARKERS !== false) {
        if (isAdmin) {
            // Create debug button if it doesn't exist
            if (!document.getElementById('debugToggleBtn')) {
                createDebugToggleButton();
            }
            // Show the button
            const debugBtn = document.getElementById('debugToggleBtn');
            if (debugBtn) {
                debugBtn.style.display = 'block';
            }
        } else {
            // Hide or remove the debug button for non-admins
            const debugBtn = document.getElementById('debugToggleBtn');
            if (debugBtn) {
                debugBtn.style.display = 'none';
            }
        }
    }
}

// ==================== ADMIN PANEL ====================

async function loadAdminPoiList() {
    const container = document.getElementById('adminPoiList');
    if (!container) return;
    
    container.innerHTML = '<p class="empty-state">Loading POIs...</p>';
    
    try {
        const pois = await window.UserAuth.getAllPois();
        
        if (pois.length === 0) {
            container.innerHTML = '<p class="empty-state">No POIs to manage</p>';
            return;
        }
        
        const fragment = document.createDocumentFragment();
        
        pois.forEach(poi => {
            const item = document.createElement('div');
            item.className = 'admin-poi-item';
            item.innerHTML = `
                <div class="admin-poi-info">
                    <div class="admin-poi-name">${escapeHtml(poi.name || 'Unnamed')}</div>
                    <div class="admin-poi-creator">By: ${escapeHtml(poi.creatorName || poi.creatorId || 'Unknown')}</div>
                </div>
                <button type="button" class="btn btn-danger btn-sm" data-admin-delete="${poi.id}">Delete</button>
            `;
            fragment.appendChild(item);
        });
        
        container.innerHTML = '';
        container.appendChild(fragment);
        
        // Add click handlers for delete buttons
        container.addEventListener('click', handleAdminPoiDelete);
        
    } catch (error) {
        container.innerHTML = '<p class="empty-state">Error loading POIs</p>';
    }
}

async function handleAdminPoiDelete(event) {
    const deleteBtn = event.target.closest('[data-admin-delete]');
    if (!deleteBtn) return;
    
    const poiId = deleteBtn.dataset.adminDelete;
    
    if (!confirm('Are you sure you want to delete this POI?')) {
        return;
    }
    
    try {
        await window.UserAuth.adminDeletePoi(poiId);
        
        // Remove from local state
        AppState.sessionPois.delete(poiId);
        AppState.ownPoiIds.delete(poiId);
        if (window.Maps) {
            window.Maps.removePoiMarker(poiId);
        }
        
        // Refresh lists
        renderPoiList();
        loadAdminPoiList();
        
    } catch (error) {
        showError('Failed to delete POI');
    }
}

async function handleAdminDeleteAll() {
    if (!confirm('Are you sure you want to delete ALL POIs? This cannot be undone!')) {
        return;
    }
    
    try {
        await window.UserAuth.adminDeleteAllPois();
        
        // Clear local state
        AppState.sessionPois.clear();
        AppState.ownPoiIds.clear();
        if (window.Maps) {
            window.Maps.clearAllMarkers();
        }
        
        // Refresh lists
        renderPoiList();
        loadAdminPoiList();
        
        showError('All POIs deleted successfully', 'success');
        
    } catch (error) {
        showError('Failed to delete all POIs');
    }
}

// ==================== APP INITIALIZATION ====================

function getDefaultRateLimitInterval() {
    if (typeof CONFIG !== 'undefined' && CONFIG.rateLimit && CONFIG.rateLimit.presets) {
        const presetKey = CONFIG.rateLimit.defaultPreset;
        const preset = presetKey ? CONFIG.rateLimit.presets[presetKey] : null;
        if (preset && preset.minUpdateInterval) {
            return preset.minUpdateInterval;
        }
    }
    return 2000;
}

async function initApp() {
    try {
        updateStatus('initializing', 'Initializing...');
        
        // Initialize auth modal
        initializeAuthModal();
        
        // Wait for Firebase to be ready
        let attempts = 0;
        while (!window.firebaseDb && attempts < 100) {
            await new Promise(resolve => setTimeout(resolve, 100));
            attempts++;
        }
        
        if (!window.firebaseDb) {
            throw new Error('Firebase Database not initialized.');
        }
        
        // We still need anonymous Firebase auth for database access
        if (window.firebaseAuth) {
            try {
                const authModule = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js');
                const userCredential = await authModule.signInAnonymously(window.firebaseAuth);
                AppState.currentUserId = userCredential.user.uid;
                
                // Small delay to ensure auth state propagates
                await new Promise(resolve => setTimeout(resolve, 500));
            } catch (authError) {
                // Auth failed silently
            }
        }
        
        // Check geolocation support
        if (!window.Geolocation.isGeolocationSupported()) {
            throw new Error('Geolocation is not supported by this browser');
        }
        
        // Seed super admin accounts (soft-fail - app continues if this fails)
        await window.UserAuth.seedSuperAdmins();
        
        // Check for existing session
        const sessionCheck = window.UserAuth.checkSession();
        
        if (sessionCheck.valid) {
            AppState.currentUser = sessionCheck.user;
            hideAuthModal();
            onAuthSuccess();
        } else {
            showAuthModal();
            setControlsEnabled(false);
            updateStatus('ready', 'Please login');
        }
        
        // Setup UI event listeners
        setupEventListeners();
        
    } catch (error) {
        updateStatus('error', 'Initialization failed');
        showError('Failed to initialize app: ' + error.message);
    }
}

async function initializeMapIfNeeded() {
    try {
        if (typeof CONFIG === 'undefined' || !CONFIG.googleMaps || !CONFIG.googleMaps.apiKey) {
            throw new Error('Google Maps API key not configured');
        }
        
        // Get initial location
        try {
            const location = await new Promise((resolve, reject) => {
                window.Geolocation.getCurrentPosition(
                    (loc) => resolve(loc),
                    (error, message) => {
                        resolve(null);
                    }
                );
            });
            
            if (location) {
                await window.Maps.initMap(location.lat, location.lng, CONFIG.googleMaps.apiKey);
                updateCurrentUserMarker(location.lat, location.lng);
            } else {
                // Default location (Sofia, Bulgaria)
                await window.Maps.initMap(42.6977, 23.3219, CONFIG.googleMaps.apiKey);
            }
        } catch (error) {
            // Default location
            await window.Maps.initMap(42.6977, 23.3219, CONFIG.googleMaps.apiKey);
        }
        
        // Recreate POI markers after map init
        setTimeout(() => {
            AppState.sessionPois.forEach((poi) => {
                window.Maps.upsertPoiMarker(poi);
            });
        }, 500);
        
    } catch (error) {
        showError('Failed to load map: ' + error.message);
    }
}

// ==================== PLAYER VISIBILITY ====================

/**
 * Determine if a player marker should be shown based on current game state
 * Three states:
 * 1. Not in game: Show all ready players
 * 2. In lobby: Show only players in the same game
 * 3. Game in progress: Show only teammates (or everyone if unassigned)
 * 
 * @param {string} odeid - The Firebase UID of the player
 * @param {object} userData - Location data including username, ready status
 * @returns {boolean} Whether to show this player's marker
 */
function shouldShowPlayerMarker(odeid, userData) {
    const visibility = AppState.gameVisibility;
    const currentUser = AppState.currentUser;
    const currentUsername = currentUser?.username;
    
    // Always hide yourself (your marker is handled separately)
    if (odeid === AppState.currentUserId) {
        return false;
    }
    
    // CRITICAL FIX: Also hide if username matches current user (admin duplicate issue)
    // This prevents duplicate markers when admin user has location under multiple UIDs
    if (userData.username && currentUsername && userData.username === currentUsername) {
        return false;
    }
    
    // State 1: Not in a game - show all ready players
    if (!visibility.inGame) {
        return userData.ready === true;
    }
    
    // State 2 & 3: In a game - check if player is in the same game
    const username = userData.username;
    if (!username || !visibility.gamePlayers.has(username)) {
        // Player not in our game - hide them
        return false;
    }
    
    // State 2: In lobby - show all players in the game
    if (visibility.status === 'lobby') {
        return true;
    }
    
    // State 3: Game in progress - show only teammates
    if (visibility.status === 'in_progress') {
        const playerData = visibility.gamePlayers.get(username);
        const playerTeam = playerData?.team;
        const myTeam = visibility.myTeam;
        
        // If I have no team (unassigned), show everyone in the game
        if (!myTeam) {
            return true;
        }
        
        // If player has no team, show them (for fairness during transition)
        if (!playerTeam) {
            return true;
        }
        
        // Only show players on my team
        return playerTeam === myTeam;
    }
    
    // Game finished or unknown state - show game players
    return true;
}

/**
 * Update game visibility state when joining/creating a game
 * @param {string} gameId - The game ID
 * @param {object} gameData - Full game data from Firebase
 */
function updateGameVisibilityState(gameId, gameData) {
    const visibility = AppState.gameVisibility;
    const currentUser = AppState.currentUser;
    
    visibility.inGame = true;
    visibility.gameId = gameId;
    visibility.status = gameData?.status || 'lobby';
    
    // Update players map
    visibility.gamePlayers.clear();
    if (gameData?.players) {
        Object.entries(gameData.players).forEach(([username, playerData]) => {
            visibility.gamePlayers.set(username, {
                odeid: playerData.odeid,
                team: playerData.team || null,
                ready: playerData.ready || false
            });
        });
    }
    
    // Update my team
    if (currentUser && gameData?.players?.[currentUser.username]) {
        visibility.myTeam = gameData.players[currentUser.username].team || null;
    } else {
        visibility.myTeam = null;
    }
    
    // Clean up: Remove current user from otherUsers if present (prevents duplicate markers)
    if (AppState.currentUserId && AppState.otherUsers.has(AppState.currentUserId)) {
        AppState.otherUsers.delete(AppState.currentUserId);
        window.Maps?.removeUserMarker(AppState.currentUserId);
    }
    
    // Refresh markers with new visibility
    refreshPlayerMarkers();
    
    // Refresh POI markers visibility when game state changes
    refreshPoiMarkersVisibility();
    
    // Update game session buttons visibility
    updateGameSessionButtons();
}

/**
 * Clear game visibility state when leaving a game
 */
function clearGameVisibilityState() {
    const visibility = AppState.gameVisibility;
    
    visibility.inGame = false;
    visibility.gameId = null;
    visibility.status = null;
    visibility.myTeam = null;
    visibility.gamePlayers.clear();
    
    // Clean up: Remove current user from otherUsers if present (prevents duplicate markers)
    if (AppState.currentUserId && AppState.otherUsers.has(AppState.currentUserId)) {
        AppState.otherUsers.delete(AppState.currentUserId);
        window.Maps?.removeUserMarker(AppState.currentUserId);
    }
    
    // Refresh markers with new visibility
    refreshPlayerMarkers();
    
    // Refresh POI markers - show all when not in game
    refreshPoiMarkersVisibility();
    
    // Update game session buttons visibility
    updateGameSessionButtons();
}

/**
 * Refresh all player markers based on current visibility state
 * Removes markers that should be hidden, adds markers that should be shown
 */
function refreshPlayerMarkers() {
    if (!window.Maps) return;
    
    // Go through all known users and update their visibility
    const currentUser = AppState.currentUser;
    const currentUsername = currentUser?.username;
    
    AppState.otherUsers.forEach((userData, odeid) => {
        // Skip own user - own marker is handled separately by updateCurrentUserMarker
        if (odeid === AppState.currentUserId) {
            // Clean up if somehow in otherUsers map
            window.Maps.removeUserMarker(odeid);
            return;
        }
        
        // CRITICAL FIX: Also skip if username matches current user (admin duplicate issue)
        if (userData.username && currentUsername && userData.username === currentUsername) {
            // Clean up duplicate marker
            window.Maps.removeUserMarker(odeid);
            AppState.otherUsers.delete(odeid);
            return;
        }
        
        if (shouldShowPlayerMarker(odeid, userData)) {
            // Show marker
            updateUserMarker(odeid, userData.lat, userData.lng);
        } else {
            // Hide marker
            window.Maps.removeUserMarker(odeid);
        }
    });
}

// ==================== DATABASE LISTENERS ====================

async function setupDatabaseListeners() {
    if (!AppState.currentUser) return;
    
    try {
        await window.Database.listenToAllUsers(
            // onUserAdded
            (visitorId, data) => {
                // Skip own user data - own marker is handled by updateCurrentUserMarker
                if (visitorId === AppState.currentUserId) {
                    return;
                }
                
                if (data) {
                    const currentUser = AppState.currentUser;
                    const currentUsername = currentUser?.username;
                    
                    // CRITICAL FIX: Also skip if username matches current user (admin duplicate issue)
                    // This prevents duplicate markers when admin user has location under multiple UIDs
                    if (data.username && currentUsername && data.username === currentUsername) {
                        if (window.DEBUG_MARKERS !== false) {
                            console.warn(`[DEBUG] Skipping duplicate location entry: UID ${visitorId} has same username "${currentUsername}" as current user`);
                        }
                        return;
                    }
                    
                    const userData = {
                        lat: data.lat,
                        lng: data.lng,
                        timestamp: data.timestamp || Date.now(),
                        ready: !!data.ready,
                        username: data.username || null,
                        avatar: data.avatar || null
                    };
                    AppState.otherUsers.set(visitorId, userData);
                    
                    // Only show marker if visibility rules allow
                    if (shouldShowPlayerMarker(visitorId, userData)) {
                        updateUserMarker(visitorId, data.lat, data.lng);
                    }
                    updateUsersList();
                    calculateDistances();
                }
            },
            // onUserChanged
            (visitorId, data) => {
                // Skip own user data - own marker is handled by updateCurrentUserMarker
                if (visitorId === AppState.currentUserId) {
                    return;
                }
                
                if (data) {
                    const currentUser = AppState.currentUser;
                    const currentUsername = currentUser?.username;
                    
                    // CRITICAL FIX: Also skip if username matches current user (admin duplicate issue)
                    // This prevents duplicate markers when admin user has location under multiple UIDs
                    if (data.username && currentUsername && data.username === currentUsername) {
                        if (window.DEBUG_MARKERS !== false) {
                            console.warn(`[DEBUG] Skipping duplicate location update: UID ${visitorId} has same username "${currentUsername}" as current user`);
                        }
                        // Remove from otherUsers if it was added before
                        if (AppState.otherUsers.has(visitorId)) {
                            AppState.otherUsers.delete(visitorId);
                            window.Maps.removeUserMarker(visitorId);
                            updateUsersList();
                            updateDistancesList();
                        }
                        return;
                    }
                    
                    const userData = {
                        lat: data.lat,
                        lng: data.lng,
                        timestamp: data.timestamp || Date.now(),
                        ready: !!data.ready,
                        username: data.username || null,
                        avatar: data.avatar || null
                    };
                    AppState.otherUsers.set(visitorId, userData);
                    
                    // Only show/update marker if visibility rules allow
                    if (shouldShowPlayerMarker(visitorId, userData)) {
                        updateUserMarker(visitorId, data.lat, data.lng);
                    } else {
                        // Hide marker if visibility changed (e.g., ready status changed)
                        window.Maps.removeUserMarker(visitorId);
                    }
                    updateUsersList();
                    calculateDistances();
                }
            },
            // onUserRemoved
            (visitorId) => {
                // Skip own user data
                if (visitorId === AppState.currentUserId) {
                    return;
                }
                
                AppState.otherUsers.delete(visitorId);
                AppState.distances.delete(visitorId);
                window.Maps.removeUserMarker(visitorId);
                updateUsersList();
                updateDistancesList();
            }
        );
    } catch (error) {
        // Error setting up database listeners
    }
}

async function setupPoiRealtimeListeners() {
    if (AppState.poiListenersReady || !window.Database || typeof window.Database.listenToSessionPois !== 'function') {
        return;
    }

    try {
        const unsubscribes = await window.Database.listenToSessionPois(
            (poiId, poiData) => handlePoiSnapshot(poiId, poiData),
            (poiId, poiData) => handlePoiSnapshot(poiId, poiData),
            (poiId) => handlePoiRemoval(poiId)
        );

        if (Array.isArray(unsubscribes)) {
            AppState.unsubscribeFunctions.push(...unsubscribes);
        }
        AppState.poiListenersReady = true;
    } catch (error) {
        // Error setting up POI listeners
    }
}

/**
 * Update game session buttons visibility based on game state
 */
function updateGameSessionButtons() {
    const createBtn = document.getElementById('createGameBtn');
    const joinBtn = document.getElementById('joinGameBtn');
    const leaveBtn = document.getElementById('leaveGameSidebarBtn');
    
    const isInGame = AppState.gameVisibility?.inGame || false;
    
    // Show/hide buttons based on game state
    if (createBtn) {
        createBtn.style.display = isInGame ? 'none' : '';
    }
    if (joinBtn) {
        joinBtn.style.display = isInGame ? 'none' : '';
    }
    if (leaveBtn) {
        leaveBtn.style.display = isInGame ? '' : 'none';
    }
}

// ==================== EVENT LISTENERS ====================

function setupEventListeners() {
    const toggleBtn = document.getElementById('toggleTracking');
    if (toggleBtn) {
        toggleBtn.addEventListener('click', toggleTracking);
    }
    
    const sidebarToggle = document.getElementById('sidebarToggle');
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', toggleSidebar);
    }
    
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
    
    const adminDeleteAllBtn = document.getElementById('adminDeleteAllPois');
    if (adminDeleteAllBtn) {
        adminDeleteAllBtn.addEventListener('click', handleAdminDeleteAll);
    }
    
    // Theme toggle
    setupThemeToggle();
    
    // Close sidebar when clicking outside on mobile
    document.addEventListener('click', (e) => {
        const sidebar = document.getElementById('sidebar');
        const toggle = document.getElementById('sidebarToggle');
        
        if (window.innerWidth <= 768 && 
            sidebar && sidebar.classList.contains('open') &&
            !sidebar.contains(e.target) && 
            !toggle.contains(e.target)) {
            sidebar.classList.remove('open');
            toggle.classList.remove('active');
        }
    });
    
    initializeRateLimitControls();
    initializeReadyControls();
    initializePoiControls();
    initializeGameChoiceModal();
    
    // Initialize game session module
    if (window.GameSession && typeof window.GameSession.init === 'function') {
        window.GameSession.init();
    }
    
    // Setup leave game button listener
    const leaveGameBtn = document.getElementById('leaveGameSidebarBtn');
    if (leaveGameBtn) {
        leaveGameBtn.addEventListener('click', async () => {
            const gameId = AppState.gameVisibility?.gameId || AppState.activeGameId;
            const currentUser = AppState.currentUser;
            
            if (!gameId || !currentUser) {
                showError('Not in a game');
                return;
            }
            
            try {
                // Disable button during operation
                leaveGameBtn.disabled = true;
                leaveGameBtn.textContent = 'Leaving...';
                
                // Use GameManager to leave
                // Stop and cleanup timer
                if (AppState.gameTimer) {
                    AppState.gameTimer.stop();
                    AppState.gameTimer.destroy();
                    AppState.gameTimer = null;
                }
                const timerDisplay = document.getElementById('gameTimerDisplay');
                if (timerDisplay) {
                    timerDisplay.style.display = 'none';
                }
                
                const result = await window.GameManager.leaveGame(gameId, currentUser.username);
                
                if (result.success) {
                    // Clear game state
                    clearGameVisibilityState();
                    AppState.activeGameId = null;
                    AppState.activeGameData = null;
                    
                    // Dispatch gameLeft event
                    window.dispatchEvent(new CustomEvent('gameLeft'));
                    
                    // Show success message
                    if (result.gameDeleted) {
                        showError('Left game - game session closed', 'success');
                    } else {
                        showError('Left game successfully', 'success');
                    }
                } else {
                    showError(result.error || 'Failed to leave game');
                }
            } catch (error) {
                showError('Error leaving game: ' + error.message);
            } finally {
                // Re-enable button
                if (leaveGameBtn) {
                    leaveGameBtn.disabled = false;
                    leaveGameBtn.innerHTML = '<span class="game-btn-icon">🚪</span> Leave Game';
                }
            }
        });
    }
    
    // Initialize button visibility
    updateGameSessionButtons();
}

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const toggle = document.getElementById('sidebarToggle');
    
    if (sidebar && toggle) {
        sidebar.classList.toggle('open');
        toggle.classList.toggle('active');
    }
}

// ==================== TRACKING ====================

function toggleTracking() {
    if (AppState.isTracking) {
        stopTracking();
    } else {
        startTracking();
    }
}

function startTracking() {
    if (!AppState.currentUser) {
        showError('Please login first.');
        return;
    }
    
    AppState.isTracking = true;
    const btn = document.getElementById('toggleTracking');
    if (btn) {
        btn.textContent = 'Stop Tracking';
        btn.classList.add('stop');
        btn.disabled = false;
    }
    
    updateStatus('tracking', 'Tracking location...');
    
    const watchId = window.Geolocation.watchPosition(
        (location) => {
            handleLocationUpdate(location);
        },
        (error, message) => {
            updateStatus('error', 'Location error');
            showError(message || 'Failed to get location');
        }
    );
    
    if (!watchId) {
        AppState.isTracking = false;
        if (btn) {
            btn.textContent = 'Start Tracking';
            btn.classList.remove('stop');
        }
        showError('Failed to start location tracking');
    }
}

function stopTracking() {
    AppState.isTracking = false;
    const btn = document.getElementById('toggleTracking');
    if (btn) {
        btn.textContent = 'Start Tracking';
        btn.classList.remove('stop');
    }
    
    window.Geolocation.clearWatch();
    updateStatus('ready', 'Tracking stopped');
    
    AppState.hasLocationEntry = false;
    AppState.pendingReadySync = AppState.isReady;
    
    // Remove user's location from database
    if (AppState.currentUserId) {
        window.Database.removeUserLocation(AppState.currentUserId).catch(error => {
            // Error removing location
        });
    }
}

function handleLocationUpdate(location) {
    if (!location || !AppState.isTracking) {
        return;
    }
    
    AppState.currentLocation = {
        lat: location.lat,
        lng: location.lng,
        accuracy: location.accuracy
    };
    applyCurrentLocationToPoiForm();
    
    // Update UI
    document.getElementById('currentLat').textContent = location.lat.toFixed(6);
    document.getElementById('currentLng').textContent = location.lng.toFixed(6);
    
    // Update map marker
    updateCurrentUserMarker(location.lat, location.lng);
    
    // Rate limit Firebase writes
    const now = Date.now();
    if (now - AppState.lastLocationUpdate >= AppState.rateLimitInterval) {
        AppState.lastLocationUpdate = now;
        
        // Write to Firebase using anonymous UID for the path, but store username for display
        if (AppState.currentUserId && AppState.currentUser) {
            window.Database.writeLocation(
                AppState.currentUserId,
                location.lat,
                location.lng,
                { 
                    ready: AppState.isReady,
                    username: AppState.currentUser.username,
                    avatar: AppState.currentUser.avatar
                }
            ).then(() => {
                // Check for location visits (if in location list mode)
                checkLocationVisits(location.lat, location.lng);
                
                if (!AppState.hasLocationEntry) {
                    AppState.hasLocationEntry = true;
                    if (AppState.pendingReadySync) {
                        syncReadyStatus();
                    }
                }
            }).catch(error => {
                // Error writing location to Firebase
            });
        }
    }
    
    // Update distances
    calculateDistances();
    
    // Extend session on activity
    window.UserAuth.extendSession();
}

// ==================== RATE LIMIT CONTROLS ====================

function initializeRateLimitControls() {
    const presetInputs = document.querySelectorAll('input[name="gpsPreset"]');
    if (!presetInputs.length) return;
    
    presetInputs.forEach((input) => {
        input.addEventListener('change', (event) => {
            const value = event.target.value;
            applyRateLimitPreset(value);
        });
    });
    
    const defaultPreset = (CONFIG && CONFIG.rateLimit && CONFIG.rateLimit.defaultPreset) || presetInputs[0].value;
    applyRateLimitPreset(defaultPreset);
}

function applyRateLimitPreset(presetKey, options = {}) {
    const preset = getRateLimitPreset(presetKey);
    if (!preset) return;
    
    AppState.rateLimitInterval = preset.minUpdateInterval;
    AppState.gpsPreset = presetKey;
    if (window.Geolocation && typeof window.Geolocation.setMinUpdateInterval === 'function') {
        window.Geolocation.setMinUpdateInterval(preset.minUpdateInterval);
    }
    
    if (options.updateUI === false) return;
    syncPresetControls(presetKey);
}

function getRateLimitPreset(presetKey) {
    if (!presetKey || typeof CONFIG === 'undefined' || !CONFIG.rateLimit || !CONFIG.rateLimit.presets) {
        return null;
    }
    return CONFIG.rateLimit.presets[presetKey] || null;
}

function syncPresetControls(selectedKey) {
    const presetInputs = document.querySelectorAll('input[name="gpsPreset"]');
    presetInputs.forEach((input) => {
        const option = input.closest('.preset-option');
        const isSelected = input.value === selectedKey;
        input.checked = isSelected;
        if (option) {
            option.classList.toggle('active', isSelected);
        }
    });
}

// ==================== READY CONTROLS ====================

function initializeReadyControls() {
    const readyBtn = document.getElementById('readyToggle');
    if (!readyBtn) return;
    
    readyBtn.addEventListener('click', () => {
        setReadyState(!AppState.isReady);
    });
    
    updateReadyUI();
}

function setReadyState(isReady) {
    if (AppState.isReady === isReady) return;
    
    AppState.isReady = isReady;
    updateReadyUI();
    syncReadyStatus();
}

function updateReadyUI() {
    const readyBtn = document.getElementById('readyToggle');
    const statusText = document.getElementById('readyStatusText');
    
    if (readyBtn) {
        readyBtn.classList.toggle('ready', AppState.isReady);
        readyBtn.textContent = AppState.isReady ? 'Ready' : "I'm Ready";
    }
    
    if (statusText) {
        statusText.textContent = AppState.isReady ? 'Status: Ready' : 'Status: Not Ready';
    }
}

function syncReadyStatus() {
    if (!AppState.currentUserId) return;
    
    if (!AppState.hasLocationEntry) {
        AppState.pendingReadySync = true;
        return;
    }
    
    AppState.pendingReadySync = false;
    if (window.Database && typeof window.Database.updateUserReadyStatus === 'function') {
        window.Database.updateUserReadyStatus(AppState.currentUserId, AppState.isReady)
            .catch(error => {
                // Error updating ready status
            });
    }
}

// ==================== POI CONTROLS ====================

function initializePoiControls() {
    const form = document.getElementById('poiForm');
    const list = document.getElementById('poiList');
    const results = document.getElementById('poiSearchResults');
    const useCurrentBtn = document.getElementById('poiUseCurrent');

    if (!form || !list) return;

    PoiUI.form = form;
    PoiUI.nameInput = form.querySelector('#poiName');
    PoiUI.latInput = form.querySelector('#poiLat');
    PoiUI.lngInput = form.querySelector('#poiLng');
    PoiUI.searchInput = form.querySelector('#poiSearch');
    PoiUI.resultsContainer = results;
    PoiUI.listContainer = list;
    PoiUI.useCurrentBtn = useCurrentBtn;

    form.addEventListener('submit', handlePoiFormSubmit);

    if (PoiUI.useCurrentBtn) {
        PoiUI.useCurrentBtn.addEventListener('click', (event) => {
            event.preventDefault();
            applyCurrentLocationToPoiForm();
        });
    }

    if (PoiUI.searchInput) {
        PoiUI.searchInput.addEventListener('input', handlePoiSearchInput);
        
        PoiUI.searchInput.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                return false;
            }
        });
    }

    if (PoiUI.resultsContainer) {
        PoiUI.resultsContainer.addEventListener('click', (event) => {
            const option = event.target.closest('[data-poi-prediction]');
            if (!option) return;
            event.preventDefault();
            const { placeId, description } = option.dataset;
            if (placeId) {
                fetchPoiDetails(placeId, description || option.textContent);
            }
        });
    }
    
    // Setup inline confirmation listeners
    const confirmBtn = document.getElementById('confirmPoiBtn');
    const cancelBtn = document.getElementById('cancelPoiBtn');
    
    if (confirmBtn && cancelBtn) {
        confirmBtn.addEventListener('click', () => {
            handlePoiFormSubmit(new Event('submit'));
            hidePoiConfirmActions();
        });
        
        cancelBtn.addEventListener('click', () => {
            AppState.poiSelectedPlace = null;
            PoiUI.form.reset();
            applyCurrentLocationToPoiForm();
            if (AppState.previewPoiMarker) {
                AppState.previewPoiMarker.setMap(null);
                AppState.previewPoiMarker = null;
            }
            hidePoiConfirmActions();
        });
    }

    PoiUI.listContainer.addEventListener('click', handlePoiListClick);
    renderPoiList();
}

function showPoiConfirmActions(placeName) {
    const container = document.getElementById('poiConfirmActions');
    const nameEl = document.getElementById('selectedPoiName');
    const defaultButtons = document.querySelectorAll('#poiForm > button:not(.poi-action-buttons button)');
    
    if (container && nameEl) {
        nameEl.textContent = placeName;
        container.style.display = 'flex';
        defaultButtons.forEach(btn => btn.style.display = 'none');
    }
}

function hidePoiConfirmActions() {
    const container = document.getElementById('poiConfirmActions');
    const defaultButtons = document.querySelectorAll('#poiForm > button:not(.poi-action-buttons button)');
    
    if (container) {
        container.style.display = 'none';
        defaultButtons.forEach(btn => btn.style.display = '');
    }
}

function populatePoiSelection({ name, lat, lng, address = '', placeId = null }) {
    if (typeof lat !== 'number' || typeof lng !== 'number') {
        return;
    }

    const resolvedName = name || 'Selected Location';
    const resolvedAddress = address || '';

    AppState.poiSelectedPlace = {
        placeId: placeId || null,
        lat,
        lng,
        name: resolvedName,
        address: resolvedAddress
    };

    if (PoiUI.nameInput) PoiUI.nameInput.value = resolvedName;
    if (PoiUI.latInput) PoiUI.latInput.value = lat.toFixed(6);
    if (PoiUI.lngInput) PoiUI.lngInput.value = lng.toFixed(6);

    if (window.Maps && typeof window.Maps.centerMapOnLocation === 'function') {
        window.Maps.centerMapOnLocation(lat, lng, 18);
    }

    const mapInstance = window.Maps ? window.Maps.getMapInstance() : null;
    if (mapInstance && google && google.maps) {
        if (AppState.previewPoiMarker) {
            AppState.previewPoiMarker.setMap(null);
        }

        setTimeout(() => {
            const nextMapInstance = window.Maps ? window.Maps.getMapInstance() : null;
            if (nextMapInstance && google && google.maps) {
                AppState.previewPoiMarker = new google.maps.Marker({
                    map: nextMapInstance,
                    position: { lat, lng },
                    title: resolvedName,
                    animation: google.maps.Animation.BOUNCE,
                    optimized: false,
                    zIndex: 999999999
                });
            }
        }, 100);
    }

    showPoiConfirmActions(resolvedName);
}

function handlePoiSnapshot(poiId, poiData) {
    if (!poiId || !poiData) return;

    const lat = parseFloat(poiData.lat);
    const lng = parseFloat(poiData.lng);

    if (Number.isNaN(lat) || Number.isNaN(lng)) return;

    const normalized = {
        ...poiData,
        id: poiId,
        lat: lat,
        lng: lng
    };

    AppState.sessionPois.set(poiId, normalized);
    
    // Ownership check based on USERNAME (not UID)
    if (AppState.currentUser && normalized.creatorId === AppState.currentUser.username) {
        AppState.ownPoiIds.add(poiId);
    }

    // Check visibility before adding marker
    if (shouldShowPoiMarker(poiId, normalized)) {
        if (window.Maps) {
            window.Maps.upsertPoiMarker(normalized);
        }
    } else {
        // Remove marker if it shouldn't be visible
        if (window.Maps) {
            window.Maps.removePoiMarker(poiId);
        }
    }
    
    renderPoiList();
    
    // Refresh admin panel if visible
    if (AppState.currentUser && AppState.currentUser.isAdmin) {
        loadAdminPoiList();
    }
}

function handlePoiRemoval(poiId) {
    AppState.sessionPois.delete(poiId);
    AppState.ownPoiIds.delete(poiId);
    if (window.Maps) {
        window.Maps.removePoiMarker(poiId);
    }
    renderPoiList();
}

/**
 * Check if a POI marker should be visible based on team and game state
 * @param {string} poiId - POI ID
 * @param {object} poiData - POI data
 * @returns {boolean} - Whether the POI should be visible
 */
function shouldShowPoiMarker(poiId, poiData) {
    // If not in a game, show all POIs
    const gameVisibility = AppState.gameVisibility;
    if (!gameVisibility || !gameVisibility.inGame || !gameVisibility.gameId) {
        return true;
    }

    const gameStatus = gameVisibility.status;
    const currentUser = AppState.currentUser;
    
    // If game hasn't started (lobby), show all POIs
    if (gameStatus !== 'in_progress') {
        return true;
    }

    // Game is in progress - apply visibility rules
    if (!currentUser) {
        return false;
    }

    const player = gameVisibility.gamePlayers?.get(currentUser.username);
    if (!player) {
        return false;
    }

    const team = player.team;
    
    // Red team (seekers): Cannot see any locations
    if (team === 'seekers') {
        return false;
    }

    // Blue team (hiders): Can only see locations in the locationList
    if (team === 'hiders') {
        // Get game data to check locationList
        const gameData = AppState.activeGameData;
        if (!gameData || !gameData.locationList) {
            return false;
        }

        // Check if this POI is in the locationList
        // LocationList uses location IDs, which might match POI IDs or be stored differently
        const locationList = gameData.locationList;
        
        // Check if poiId is in locationList
        if (locationList[poiId]) {
            return true;
        }

        // Also check if the POI matches any location in the list by coordinates or name
        // This handles cases where POIs might be converted to locations
        for (const locationId in locationList) {
            const location = locationList[locationId];
            // Match by ID, coordinates, or name
            if (location.id === poiId || 
                (location.lat === poiData.lat && location.lng === poiData.lng) ||
                (location.name === poiData.name && location.lat === poiData.lat && location.lng === poiData.lng)) {
                return true;
            }
        }

        return false;
    }

    // Unknown team or not assigned - don't show
    return false;
}

/**
 * Refresh all POI markers based on current visibility rules
 * Called when game state changes
 */
function refreshPoiMarkersVisibility() {
    if (!window.Maps) return;

    // Go through all known POIs and show/hide them based on visibility
    AppState.sessionPois.forEach((poiData, poiId) => {
        if (shouldShowPoiMarker(poiId, poiData)) {
            window.Maps.upsertPoiMarker(poiData);
        } else {
            window.Maps.removePoiMarker(poiId);
        }
    });
}

function handlePoiListClick(event) {
    const actionBtn = event.target.closest('[data-poi-action]');
    if (!actionBtn) return;

    const poiId = actionBtn.dataset.poiId;
    if (!poiId) return;

    const action = actionBtn.dataset.poiAction;
    
    if (action === 'focus') {
        focusPoiOnMap(poiId);
    } else if (action === 'remove') {
        removePoiById(poiId);
    } else if (action === 'distance') {
        handlePoiDistanceClick(actionBtn);
    }
}

/**
 * Handle click on POI distance button - toggles distance on/off
 * @param {HTMLElement} btn - The button element
 */
function handlePoiDistanceClick(btn) {
    const poiId = btn.dataset.poiId;
    const poiLat = parseFloat(btn.dataset.lat);
    const poiLng = parseFloat(btn.dataset.lng);
    
    const displayEl = document.getElementById(`poi-distance-${poiId}`);
    if (!displayEl) return;
    
    // Toggle off if already showing
    if (displayEl.classList.contains('show')) {
        displayEl.classList.remove('show');
        setTimeout(() => {
            displayEl.style.display = 'none';
        }, 300);
        return;
    }
    
    // Check if we have current location
    if (!AppState.currentLocation) {
        // Try to get current location
        if (window.Geolocation && window.Geolocation.getCurrentPosition) {
            window.Geolocation.getCurrentPosition(
                (location) => {
                    AppState.currentLocation = { lat: location.lat, lng: location.lng };
                    fitMapToBothPoints(AppState.currentLocation.lat, AppState.currentLocation.lng, poiLat, poiLng);
                    calculateAndShowPoiDistance(poiLat, poiLng, displayEl);
                },
                () => {
                    // No location - just center on POI
                    if (window.Maps && window.Maps.centerMapOnLocation) {
                        window.Maps.centerMapOnLocation(poiLat, poiLng, 16);
                    }
                    showPoiDistanceError(displayEl, 'Location unavailable');
                }
            );
        } else {
            if (window.Maps && window.Maps.centerMapOnLocation) {
                window.Maps.centerMapOnLocation(poiLat, poiLng, 16);
            }
            showPoiDistanceError(displayEl, 'Enable tracking first');
        }
        return;
    }
    
    // Fit map to show both player and POI
    fitMapToBothPoints(AppState.currentLocation.lat, AppState.currentLocation.lng, poiLat, poiLng);
    calculateAndShowPoiDistance(poiLat, poiLng, displayEl);
}

/**
 * Calculate and display distance to POI
 */
function calculateAndShowPoiDistance(poiLat, poiLng, displayEl) {
    if (!AppState.currentLocation) {
        showPoiDistanceError(displayEl, 'Location unavailable');
        return;
    }
    
    const distance = window.DistanceCalculator.haversineDistance(
        AppState.currentLocation.lat,
        AppState.currentLocation.lng,
        poiLat,
        poiLng
    );
    
    if (distance === null) {
        showPoiDistanceError(displayEl, 'Calculation error');
        return;
    }
    
    const formatted = window.DistanceCalculator.formatDistance(distance);
    
    displayEl.querySelector('.distance-value').textContent = formatted.value;
    displayEl.querySelector('.distance-unit').textContent = formatted.unit;
    displayEl.style.display = 'flex';
    displayEl.classList.add('show');
    displayEl.classList.remove('error');
}

/**
 * Fit map bounds to show both player and target point
 * @param {number} playerLat - Player latitude
 * @param {number} playerLng - Player longitude
 * @param {number} targetLat - Target (POI/landmark) latitude
 * @param {number} targetLng - Target (POI/landmark) longitude
 */
function fitMapToBothPoints(playerLat, playerLng, targetLat, targetLng) {
    const map = window.Maps ? window.Maps.getMapInstance() : null;
    if (!map || typeof google === 'undefined') {
        // Fallback to centering on target
        if (window.Maps && window.Maps.centerMapOnLocation) {
            window.Maps.centerMapOnLocation(targetLat, targetLng, 16);
        }
        return;
    }
    
    try {
        const bounds = new google.maps.LatLngBounds();
        bounds.extend({ lat: playerLat, lng: playerLng });
        bounds.extend({ lat: targetLat, lng: targetLng });
        
        // Fit bounds with padding
        map.fitBounds(bounds, {
            top: 50,
            right: 50,
            bottom: 50,
            left: 50
        });
        
        // Limit max zoom so we don't zoom in too much when points are close
        const listener = google.maps.event.addListenerOnce(map, 'bounds_changed', () => {
            if (map.getZoom() > 17) {
                map.setZoom(17);
            }
        });
    } catch (error) {
        // Fallback to centering on target
        if (window.Maps && window.Maps.centerMapOnLocation) {
            window.Maps.centerMapOnLocation(targetLat, targetLng, 16);
        }
    }
}

/**
 * Show error in POI distance display
 */
function showPoiDistanceError(displayEl, message) {
    displayEl.querySelector('.distance-value').textContent = message;
    displayEl.querySelector('.distance-unit').textContent = '';
    displayEl.style.display = 'flex';
    displayEl.classList.add('show', 'error');
    
    setTimeout(() => {
        displayEl.classList.remove('show', 'error');
        setTimeout(() => {
            displayEl.style.display = 'none';
        }, 300);
    }, 3000);
}

function focusPoiOnMap(poiId) {
    const poi = AppState.sessionPois.get(poiId);
    if (!poi) return;
    
    window.Maps.centerMapOnLocation(poi.lat, poi.lng, 16);
    
    // Close sidebar on mobile
    if (window.innerWidth <= 768) {
        const sidebar = document.getElementById('sidebar');
        const toggle = document.getElementById('sidebarToggle');
        if (sidebar) sidebar.classList.remove('open');
        if (toggle) toggle.classList.remove('active');
    }
}

async function removePoiById(poiId) {
    // Check ownership - user must own the POI OR be admin
    const isOwner = AppState.ownPoiIds.has(poiId);
    const isAdmin = AppState.currentUser && AppState.currentUser.isAdmin;
    
    if (!isOwner && !isAdmin) {
        showError('You can only remove POIs you created.');
        return;
    }

    try {
        await window.Database.removeSessionPoi(poiId);
        handlePoiRemoval(poiId);
    } catch (error) {
        showError('Unable to remove this place right now.');
    }
}

function renderPoiList() {
    if (!PoiUI.listContainer) return;

    if (AppState.sessionPois.size === 0) {
        PoiUI.listContainer.innerHTML = '<p class="empty-state">No session points of interest yet</p>';
        return;
    }

    const fragment = document.createDocumentFragment();
    const sorted = Array.from(AppState.sessionPois.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    // Re-evaluate ownership based on USERNAME
    if (AppState.currentUser) {
        sorted.forEach((poi) => {
            if (poi.creatorId === AppState.currentUser.username && !AppState.ownPoiIds.has(poi.id)) {
                AppState.ownPoiIds.add(poi.id);
            }
        });
    }

    sorted.forEach((poi) => {
        // Ownership: only show remove button if user owns the POI (tracked in ownPoiIds)
        const isOwner = AppState.ownPoiIds.has(poi.id);
        const isAdmin = AppState.currentUser && AppState.currentUser.isAdmin;
        const canDelete = isOwner || isAdmin;
        
        const item = document.createElement('div');
        item.className = 'poi-item';

        const metaText = poi.address ?
            escapeHtml(poi.address) :
            `Lat ${poi.lat.toFixed(4)}, Lng ${poi.lng.toFixed(4)}`;

        item.innerHTML = `
            <div class="poi-item-main">
                <div class="poi-item-text">
                    <div class="poi-item-name">${escapeHtml(poi.name || 'Shared place')}</div>
                    <div class="poi-item-meta">${metaText}</div>
                    <div class="poi-item-creator">Shared by ${escapeHtml(poi.creatorName || poi.creatorId || 'Guest')}</div>
                </div>
                <div class="poi-item-actions">
                    <button type="button" class="btn-tertiary" data-poi-action="focus" data-poi-id="${poi.id}">View</button>
                    ${canDelete ? `<button type="button" class="btn-tertiary danger" data-poi-action="remove" data-poi-id="${poi.id}">Remove</button>` : ''}
                    <button type="button" class="btn-tertiary distance" data-poi-action="distance" data-poi-id="${poi.id}" data-lat="${poi.lat}" data-lng="${poi.lng}">📏 Distance</button>
                </div>
            </div>
            <div class="poi-distance-display" id="poi-distance-${poi.id}" style="display: none;">
                <span class="distance-value">---</span>
                <span class="distance-unit"></span>
            </div>
        `;

        fragment.appendChild(item);
    });

    PoiUI.listContainer.innerHTML = '';
    PoiUI.listContainer.appendChild(fragment);
}

async function handlePoiFormSubmit(event) {
    event.preventDefault();

    if (!AppState.currentUser) {
        showError('Please login first.');
        return;
    }

    const name = PoiUI.nameInput ? PoiUI.nameInput.value.trim() : '';
    const lat = PoiUI.latInput ? parseFloat(PoiUI.latInput.value) : NaN;
    const lng = PoiUI.lngInput ? parseFloat(PoiUI.lngInput.value) : NaN;

    if (!name) {
        showError('Give the point of interest a name.');
        return;
    }

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
        showError('Enter valid latitude and longitude values.');
        return;
    }

    const poiId = generatePoiId();
    const payload = {
        id: poiId,
        name,
        lat,
        lng,
        creatorId: AppState.currentUser.username,  // USERNAME, not Firebase UID
        creatorName: AppState.currentUser.username,
        createdAt: Date.now(),
        placeId: AppState.poiSelectedPlace ? AppState.poiSelectedPlace.placeId : null,
        address: AppState.poiSelectedPlace ? AppState.poiSelectedPlace.address : (PoiUI.searchInput ? PoiUI.searchInput.value.trim() : ''),
        source: AppState.poiSelectedPlace ? 'places' : 'manual'
    };

    setPoiFormLoading(true);
    try {
        await window.Database.writeSessionPoi(AppState.currentUser.username, poiId, payload);
        AppState.sessionPois.set(poiId, payload);
        AppState.ownPoiIds.add(poiId);
        window.Maps.upsertPoiMarker(payload);
        renderPoiList();
        AppState.poiSelectedPlace = null;
        PoiUI.form.reset();
        applyCurrentLocationToPoiForm();
        
        if (AppState.previewPoiMarker) {
            AppState.previewPoiMarker.setMap(null);
            AppState.previewPoiMarker = null;
        }
        
        renderPoiPredictions([]);
    } catch (error) {
        showError('Unable to share this place right now. Please try again.');
    } finally {
        setPoiFormLoading(false);
    }
}

function handlePoiSearchInput(event) {
    const query = event.target.value.trim();
    if (AppState.poiSearchTimeout) {
        clearTimeout(AppState.poiSearchTimeout);
    }

    if (query.length < POI_PREDICTION_MIN_CHARS) {
        renderPoiPredictions([]);
        return;
    }

    AppState.poiSearchTimeout = setTimeout(() => {
        requestPlacePredictions(query);
    }, POI_PREDICTION_DEBOUNCE);
}

function ensurePlacesServices() {
    if (typeof google === 'undefined' || !google.maps || !google.maps.places) {
        return null;
    }

    if (!AppState.poiServices.autocomplete) {
        AppState.poiServices.autocomplete = new google.maps.places.AutocompleteService();
    }

    if (!AppState.poiServices.places) {
        const mapInstance = window.Maps.getMapInstance();
        AppState.poiServices.places = new google.maps.places.PlacesService(mapInstance || document.createElement('div'));
    }

    if (!AppState.poiServices.sessionToken) {
        AppState.poiServices.sessionToken = new google.maps.places.AutocompleteSessionToken();
    }

    return AppState.poiServices;
}

function handleMapClick(lat, lng) {
    if (!AppState.currentUser) {
        showError('Please login to add POIs.');
        return;
    }
    
    // Check if custom location modal is open
    if (window.customLocationModalOpen) {
        handleCustomLocationMapClick(lat, lng);
        return;
    }
    
    handleMapClickFallback(lat, lng);
}

/**
 * Handle map click when custom location modal is open
 */
function handleCustomLocationMapClick(lat, lng) {
    try {
        const geocoder = new google.maps.Geocoder();
        geocoder.geocode({ location: { lat, lng } }, (results, status) => {
            if (status === google.maps.GeocoderStatus.OK && results && results.length > 0) {
                const result = results[0];
                const address = result.formatted_address;
                const placeId = result.place_id || null;
                
                let name = '';
                
                if (result.address_components) {
                    const poiComponent = result.address_components.find(comp => 
                        comp.types.includes('point_of_interest') || 
                        comp.types.includes('establishment') ||
                        comp.types.includes('premise')
                    );
                    if (poiComponent) name = poiComponent.long_name;
                }

                if (!name && result.address_components) {
                    const routeComponent = result.address_components.find(comp => comp.types.includes('route'));
                    if (routeComponent) name = routeComponent.long_name;
                }
                
                if (!name) name = address.split(',')[0];
                name = name || 'Selected Location';
                
                populateCustomLocationForm({ name, lat, lng, address, placeId });
            } else {
                const fallbackName = `Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
                populateCustomLocationForm({ name: fallbackName, lat, lng, address: '' });
            }
        });
    } catch (error) {
        showError('Could not identify location. Please try searching instead.');
    }
}

/**
 * Populate custom location form with location data
 */
function populateCustomLocationForm({ name, lat, lng, address = '', placeId = null }) {
    const nameInput = document.getElementById('customLocationName');
    const latInput = document.getElementById('customLocationLat');
    const lngInput = document.getElementById('customLocationLng');
    
    if (nameInput) nameInput.value = name;
    if (latInput) latInput.value = lat;
    if (lngInput) lngInput.value = lng;
    
    // If we have a placeId, fetch full details
    if (placeId && typeof fetchPoiDetails === 'function') {
        fetchPoiDetails(placeId, name || address, {
            targetForm: 'customLocation',
            fallbackLat: lat,
            fallbackLng: lng
        });
    }
}

function handleMapClickFallback(lat, lng) {
    try {
        const geocoder = new google.maps.Geocoder();
        geocoder.geocode({ location: { lat, lng } }, (results, status) => {
            if (status === google.maps.GeocoderStatus.OK && results && results.length > 0) {
                const result = results[0];
                const address = result.formatted_address;
                const placeId = result.place_id || null;
                
                let name = '';
                
                if (result.address_components) {
                    const poiComponent = result.address_components.find(comp => 
                        comp.types.includes('point_of_interest') || 
                        comp.types.includes('establishment') ||
                        comp.types.includes('premise')
                    );
                    if (poiComponent) name = poiComponent.long_name;
                }

                if (!name && result.address_components) {
                    const routeComponent = result.address_components.find(comp => comp.types.includes('route'));
                    if (routeComponent) name = routeComponent.long_name;
                }
                
                if (!name) name = address.split(',')[0];
                name = name || 'Selected Location';
                
                if (placeId) {
                    populatePoiFromPlaceId(placeId, name, address, lat, lng);
                } else {
                    populatePoiSelection({ name, lat, lng, address });
                }
            } else {
                const fallbackName = `Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
                populatePoiSelection({ name: fallbackName, lat, lng, address: '' });
            }
        });
    } catch (error) {
        showError('Could not identify location. Please try searching instead.');
    }
}

window.handleMapClick = handleMapClick;

function populatePoiFromPlaceId(placeId, fallbackName, fallbackAddress, lat, lng) {
    if (!placeId) {
        populatePoiSelection({ name: fallbackName, lat, lng, address: fallbackAddress || '' });
        return;
    }
    fetchPoiDetails(placeId, fallbackName || fallbackAddress || '', {
        fallbackLat: lat,
        fallbackLng: lng,
        fallbackAddress: fallbackAddress || ''
    });
}

function requestPlacePredictions(query, targetContainer = null) {
    // Store target container for custom location form
    if (targetContainer) {
        AppState.currentPoiSearchTarget = targetContainer;
    } else {
        AppState.currentPoiSearchTarget = null;
    }
    const services = ensurePlacesServices();
    if (!services || !services.autocomplete) return;

    const request = {
        input: query,
        sessionToken: services.sessionToken,
        types: ['establishment', 'geocode']
    };

    if (AppState.currentLocation && typeof google !== 'undefined') {
        request.locationBias = {
            center: new google.maps.LatLng(AppState.currentLocation.lat, AppState.currentLocation.lng),
            radius: 5000
        };
    }

    services.autocomplete.getPlacePredictions(request, (predictions, status) => {
        const targetContainer = AppState.currentPoiSearchTarget || null;
        if (status !== google.maps.places.PlacesServiceStatus.OK || !predictions) {
            renderPoiPredictions([], targetContainer);
            return;
        }
        renderPoiPredictions(predictions.slice(0, MAX_POI_RESULTS), targetContainer);
    });
}

function renderPoiPredictions(predictions, targetContainer = null) {
    const container = targetContainer || PoiUI.resultsContainer;
    if (!container) return;

    if (!predictions || !predictions.length) {
        PoiUI.resultsContainer.innerHTML = '';
        PoiUI.resultsContainer.classList.remove('visible');
        return;
    }

    const fragment = document.createDocumentFragment();
    predictions.forEach((prediction) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'poi-suggestion';
        button.textContent = prediction.description;
        button.dataset.placeId = prediction.place_id;
        button.dataset.description = prediction.description;
        button.setAttribute('data-poi-prediction', 'true');
        fragment.appendChild(button);
    });

    container.innerHTML = '';
    container.appendChild(fragment);
    container.classList.add('visible');
}

function fetchPoiDetails(placeId, fallbackDescription = '', options = {}) {
    const services = ensurePlacesServices();
    if (!services || !services.places) return;

    services.places.getDetails({
        placeId,
        fields: ['name', 'geometry.location', 'formatted_address'],
        sessionToken: services.sessionToken
    }, (place, status) => {
        if (status !== google.maps.places.PlacesServiceStatus.OK || !place || !place.geometry || !place.geometry.location) {
            if (typeof options.fallbackLat === 'number' && typeof options.fallbackLng === 'number') {
                const locationData = {
                    name: fallbackDescription || 'Selected Location',
                    lat: options.fallbackLat,
                    lng: options.fallbackLng,
                    address: options.fallbackAddress || '',
                    placeId: null
                };
                
                // Check if this is for custom location form
                if (options.targetForm === 'customLocation') {
                    populateCustomLocationForm(locationData);
                } else {
                    populatePoiSelection(locationData);
                }
            } else {
                showError('Unable to load place details right now.');
            }
            return;
        }

        const lat = place.geometry.location.lat();
        const lng = place.geometry.location.lng();
        const resolvedName = place.name || fallbackDescription || 'Selected Location';
        const resolvedAddress = place.formatted_address || options.fallbackAddress || fallbackDescription || '';

        // Check if this is for custom location form
        if (options.targetForm === 'customLocation') {
            populateCustomLocationForm({ name: resolvedName, lat, lng, address: resolvedAddress, placeId });
        } else {
            populatePoiSelection({ name: resolvedName, lat, lng, address: resolvedAddress, placeId });
        }
        
        renderPoiPredictions([]);
        AppState.poiServices.sessionToken = new google.maps.places.AutocompleteSessionToken();
    });
}

function applyCurrentLocationToPoiForm() {
    if (!AppState.currentLocation) return;
    if (PoiUI.latInput && !PoiUI.latInput.value) {
        PoiUI.latInput.value = AppState.currentLocation.lat.toFixed(6);
    }
    if (PoiUI.lngInput && !PoiUI.lngInput.value) {
        PoiUI.lngInput.value = AppState.currentLocation.lng.toFixed(6);
    }
}

function setPoiFormLoading(isLoading) {
    if (!PoiUI.form) return;
    PoiUI.form.classList.toggle('loading', !!isLoading);
    const submitBtn = PoiUI.form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = !!isLoading;
}

function generatePoiId() {
    return `poi_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
}

// ==================== MARKERS ====================

function updateCurrentUserMarker(lat, lng) {
    const avatar = AppState.currentUser ? AppState.currentUser.avatar : DEFAULT_AVATAR;
    const label = AppState.currentUser ? AppState.currentUser.username : 'You';
    window.Maps.updateCurrentUserMarker(lat, lng, { avatar, label });
}

function updateUserMarker(visitorId, lat, lng) {
    const user = AppState.otherUsers.get(visitorId);
    const avatar = user && user.avatar ? user.avatar : DEFAULT_AVATAR;
    const label = user && user.username ? user.username : `User: ${visitorId.substring(0, 6)}...`;
    window.Maps.updateUserMarker(visitorId, lat, lng, { avatar, label });
}

// ==================== DISTANCES ====================

function calculateDistances() {
    if (!AppState.currentLocation || AppState.otherUsers.size === 0) {
        updateDistancesList();
        return;
    }
    
    AppState.distances.clear();
    
    AppState.otherUsers.forEach((user, visitorId) => {
        const distance = window.DistanceCalculator.haversineDistance(
            AppState.currentLocation.lat,
            AppState.currentLocation.lng,
            user.lat,
            user.lng
        );
        
        if (distance !== null) {
            AppState.distances.set(visitorId, distance);
        }
    });
    
    updateDistancesList();
}

// ==================== UI UPDATES ====================

function updateUsersList() {
    const usersList = document.getElementById('usersList');
    if (!usersList) return;
    
    if (AppState.otherUsers.size === 0) {
        usersList.innerHTML = '<p class="empty-state">No other users connected</p>';
        return;
    }
    
    usersList.innerHTML = '';
    
    const sortedUsers = Array.from(AppState.otherUsers.entries())
        .sort((a, b) => b[1].timestamp - a[1].timestamp);
    
    sortedUsers.forEach(([visitorId, user]) => {
        const userItem = document.createElement('div');
        userItem.className = 'user-item';
        
        const timeAgo = Math.floor((Date.now() - user.timestamp) / 1000);
        const timeText = timeAgo < 60 ? `${timeAgo}s ago` : 
                        timeAgo < 3600 ? `${Math.floor(timeAgo / 60)}m ago` :
                        `${Math.floor(timeAgo / 3600)}h ago`;
        const readyClass = user.ready ? 'ready-badge ready' : 'ready-badge';
        const readyText = user.ready ? 'Ready' : 'Not Ready';
        const avatar = user.avatar || DEFAULT_AVATAR;
        const displayName = user.username ? escapeHtml(user.username) : `${visitorId.substring(0, 6)}...`;
        
        userItem.innerHTML = `
            <div class="user-item-header">
                <div class="user-identity">
                    <span class="user-avatar-pill">${avatar}</span>
                    <div class="user-identity-text">
                        <span class="user-display-name">${displayName}</span>
                    </div>
                </div>
                <div class="user-meta">
                    <span class="${readyClass}">${readyText}</span>
                    <span class="user-item-time">${timeText}</span>
                </div>
            </div>
        `;
        
        usersList.appendChild(userItem);
    });
}

function updateDistancesList() {
    const distancesList = document.getElementById('distancesList');
    if (!distancesList) return;
    
    const visibility = AppState.gameVisibility;
    
    // If not in a game, show empty state
    if (!visibility.inGame) {
        distancesList.innerHTML = '<p class="empty-state">Join a game to see distances</p>';
        return;
    }
    
    // Filter distances to only players in the same game
    const gameDistances = [];
    
    AppState.distances.forEach((distance, visitorId) => {
        const user = AppState.otherUsers.get(visitorId);
        if (!user || !user.username) return;
        
        // Check if this player is in the same game
        if (visibility.gamePlayers.has(user.username)) {
            gameDistances.push([visitorId, distance]);
        }
    });
    
    if (gameDistances.length === 0) {
        distancesList.innerHTML = '<p class="empty-state">No players in game yet</p>';
        return;
    }
    
    distancesList.innerHTML = '';
    
    // Sort by distance (closest first)
    const sortedDistances = gameDistances.sort((a, b) => a[1] - b[1]);
    
    sortedDistances.forEach(([visitorId, distance], index) => {
        const distanceItem = document.createElement('div');
        distanceItem.className = 'distance-item' + (index === 0 ? ' closest' : '');
        
        const formatted = window.DistanceCalculator.formatDistance(distance);
        const user = AppState.otherUsers.get(visitorId);
        const displayName = user && user.username ? user.username : visitorId.substring(0, 8) + '...';
        
        distanceItem.innerHTML = `
            <div class="distance-item-header">
                <span class="distance-item-users">You ↔ ${escapeHtml(displayName)}</span>
            </div>
            <div>
                <span class="distance-item-value">${formatted.value}</span>
                <span class="distance-item-unit">${formatted.unit}</span>
            </div>
        `;
        
        distancesList.appendChild(distanceItem);
    });
}

function updateStatus(type, text) {
    const statusDot = document.getElementById('statusDot');
    const statusText = document.getElementById('statusText');
    
    if (statusDot) {
        statusDot.className = 'status-dot';
        
        if (type === 'tracking') {
            statusDot.classList.add('tracking');
        } else if (type === 'ready' || type === 'initializing') {
            statusDot.classList.add('active');
        } else if (type === 'error') {
            statusDot.classList.add('error');
        }
    }
    
    if (statusText) {
        statusText.textContent = text;
    }
}

/**
 * Show error message or success message
 * @param {string} message - Message to display
 * @param {string} [type='error'] - Type of message ('error' or 'success')
 */
function showError(message, type = 'error') {
    const existingDiv = document.querySelector('.app-message');
    if (existingDiv) {
        existingDiv.remove();
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = `app-message ${type}-message`;
    messageDiv.textContent = message;
    messageDiv.style.position = 'fixed';
    messageDiv.style.top = '60px';
    messageDiv.style.left = '50%';
    messageDiv.style.transform = 'translateX(-50%)';
    messageDiv.style.zIndex = '10000';
    messageDiv.style.maxWidth = '90%';
    messageDiv.style.padding = '0.75rem 1.25rem';
    messageDiv.style.borderRadius = '8px';
    messageDiv.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
    messageDiv.style.textAlign = 'center';
    messageDiv.style.opacity = '0';
    messageDiv.style.transition = 'opacity 0.3s ease, transform 0.3s ease';

    if (type === 'success') {
        messageDiv.style.backgroundColor = 'var(--success-color)';
        messageDiv.style.color = 'white';
    } else {
        messageDiv.style.backgroundColor = 'var(--error-bg)';
        messageDiv.style.color = 'var(--stop-color)';
        messageDiv.style.borderLeft = '4px solid var(--error-border)';
    }
    
    document.body.appendChild(messageDiv);
    
    // Animate in
    setTimeout(() => {
        messageDiv.style.opacity = '1';
        messageDiv.style.transform = 'translateX(-50%) translateY(0)';
    }, 10); // Small delay to allow reflow

    setTimeout(() => {
        messageDiv.style.opacity = '0';
        messageDiv.style.transform = 'translateX(-50%) translateY(-10px)';
        messageDiv.addEventListener('transitionend', () => messageDiv.remove());
    }, 5000);
}

function escapeHtml(text) {
    if (typeof text !== 'string') return '';
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    };
    return text.replace(/[&<>"']/g, (char) => map[char]);
}

// ==================== GAME STATUS HANDLING ====================

/**
 * Show game end screen
 * @param {string} winner - 'hiders' | 'seekers'
 * @param {string} reason - Win reason
 */
function showGameEndScreen(winner, reason) {
    const endModal = document.getElementById('gameEndModal');
    const endTitle = document.getElementById('gameEndTitle');
    const endMessage = document.getElementById('gameEndMessage');
    const endIcon = document.getElementById('gameEndIcon');
    const endCloseBtn = document.getElementById('gameEndCloseBtn');
    
    if (!endModal || !endMessage) {
        return;
    }
    
    // Determine team color and name
    const isBlueTeam = winner === 'hiders';
    const teamColor = isBlueTeam ? 'Blue' : 'Red';
    const teamName = isBlueTeam ? 'Blue Team' : 'Red Team';
    
    // Update message
    if (endMessage) {
        endMessage.textContent = `The ${teamColor} Team wins!`;
        endMessage.className = 'game-end-message';
        if (isBlueTeam) {
            endMessage.classList.add('blue-team');
        } else {
            endMessage.classList.add('red-team');
        }
    }
    
    // Update icon
    if (endIcon) {
        endIcon.textContent = isBlueTeam ? '🔵' : '🔴';
    }
    
    // Show modal
    endModal.classList.add('active');
    endModal.setAttribute('aria-hidden', 'false');
    
    // Close button handler
    if (endCloseBtn) {
        endCloseBtn.onclick = () => {
            endModal.classList.remove('active');
            endModal.setAttribute('aria-hidden', 'true');
        };
    }
}

/**
 * Initialize and display game timer
 * @param {string} gameId - The game ID
 * @param {object} gameData - Full game data from Firebase
 */
function initializeGameTimer(gameId, gameData) {
    if (!window.Timer) {
        console.warn('Timer module not loaded');
        return;
    }
    
    const timerDisplay = document.getElementById('gameTimerDisplay');
    const timerValue = document.getElementById('timerValue');
    
    if (!timerDisplay || !timerValue) {
        return;
    }
    
    // Always show timer display when game is in progress
    timerDisplay.style.display = 'block';
    
    // Use default 5 minutes if timeDuration not set
    const timeDuration = gameData?.settings?.timeDuration || 5;
    
    // Ensure gameData has timeLimit and timeDuration
    const timerGameData = {
        ...gameData,
        settings: {
            ...gameData.settings,
            timeLimit: true,
            timeDuration: timeDuration
        }
    };
    
    // Create timer instance
    const timer = window.Timer.createFromGame(
        timerGameData,
        (remainingMs) => {
            // Update display every second
            if (timerValue && timer) {
                timerValue.textContent = timer.formatTime(remainingMs);
                
                // Update urgency styling
                const urgency = timer.getUrgencyLevel();
                timerDisplay.className = 'game-timer-display';
                if (urgency === 'warning') {
                    timerDisplay.classList.add('warning');
                } else if (urgency === 'critical') {
                    timerDisplay.classList.add('critical');
                }
            }
        },
        async () => {
            // Timer expired - end the game
            if (timerValue) {
                timerValue.textContent = '0:00';
            }
            timerDisplay.classList.add('critical');
            
            // End the game - Seekers win when time runs out
            try {
                const result = await window.GameManager.endGame(gameId, 'seekers', 'Time ran out - Red Team wins!');
                if (result.success) {
                    // Show end game screen
                    showGameEndScreen('seekers', 'Time ran out');
                } else {
                    showToast('Time is up! Red Team wins!', 'error');
                }
            } catch (error) {
                console.error('Error ending game:', error);
                showToast('Time is up! Red Team wins!', 'error');
            }
        }
    );
    
    if (timer && gameData.startedAt) {
        timer.start(gameData.startedAt);
    }
    
    // Store timer reference for cleanup
    AppState.gameTimer = timer;
}

/**
 * Handle game started event - called when game transitions to in_progress
 * @param {string} gameId - The game ID
 * @param {object} gameData - Full game data from Firebase
 */
function onGameStarted(gameId, gameData) {
    // Update app state to reflect game is active
    AppState.activeGameId = gameId;
    AppState.activeGameData = gameData;
    
    // Update visibility state - now in_progress, show only teammates
    updateGameVisibilityState(gameId, gameData);
    
    // Hide any open modals
    const modals = document.querySelectorAll('.modal-overlay.active');
    modals.forEach(modal => {
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
    });
    
    // Show game status indicator
    updateStatus('tracking', `Game ${gameId} in progress`);
    
    // Start location tracking automatically when game starts
    if (!AppState.isTracking) {
        startTracking();
    }
    
    // Initialize and display game timer (always show if game is in progress)
    // Use default 5 minutes if not set
    const timeDuration = gameData?.settings?.timeDuration || 5;
    if (gameData?.startedAt) {
        // Ensure timeLimit is true and timeDuration is set
        const timerGameData = {
            ...gameData,
            settings: {
                ...gameData.settings,
                timeLimit: true,
                timeDuration: timeDuration
            }
        };
        initializeGameTimer(gameId, timerGameData);
    }
    
    // Always show Teams panel when game is in progress
    initializeTeamListSection(gameId, gameData);
    
    // Dispatch event for other modules (game timer, visibility controller, etc.)
    window.dispatchEvent(new CustomEvent('gameInProgress', {
        detail: { gameId, gameData }
    }));
    
    // Show confirmation toast
    showToast('Game started! You are now playing.', 'success');
}

/**
 * Show a toast notification
 * @param {string} message - Toast message
 * @param {string} type - 'success' | 'error' | 'info'
 */
function showToast(message, type = 'info') {
    // Check if toast container exists, create if not
    let container = document.getElementById('toastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toastContainer';
        container.style.cssText = 'position:fixed;top:20px;right:20px;z-index:10000;';
        document.body.appendChild(container);
    }
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.style.cssText = 'background:var(--bg-tertiary);color:var(--text-primary);padding:12px 20px;border-radius:8px;margin-bottom:10px;box-shadow:0 4px 12px rgba(0,0,0,0.3);animation:slideIn 0.3s ease;';
    toast.textContent = message;
    
    container.appendChild(toast);
    
    // Auto-remove after 4 seconds
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// Listen for gameStarted event from GameSession
window.addEventListener('gameStarted', (event) => {
    const { gameId, gameData } = event.detail;
    onGameStarted(gameId, gameData);
});

// Listen for game joined event (entering lobby)
window.addEventListener('gameJoined', (event) => {
    const { gameId, gameData } = event.detail;
    updateGameVisibilityState(gameId, gameData);
});

// Listen for game left event
window.addEventListener('gameLeft', () => {
    clearGameVisibilityState();
    
    // Clear game-related state
    AppState.activeGameId = null;
    AppState.activeGameData = null;
    
    // Hide landmarks section
    const landmarksSection = document.getElementById('landmarksSection');
    if (landmarksSection) {
        landmarksSection.style.display = 'none';
    }
});

// Listen for game data updates (team changes, status changes)
window.addEventListener('gameDataUpdated', (event) => {
    const { gameId, gameData } = event.detail;
    updateGameVisibilityState(gameId, gameData);
    
    // Update team list if game is in progress
    if (gameData?.status === 'in_progress') {
        const section = document.getElementById('teamListSection');
        if (section && section.style.display !== 'none') {
            // Refresh team list if a team is currently selected
            const blueBtn = document.getElementById('showBlueTeamBtn');
            const redBtn = document.getElementById('showRedTeamBtn');
            if (blueBtn?.classList.contains('active')) {
                renderTeamList('hiders', gameData);
            } else if (redBtn?.classList.contains('active')) {
                renderTeamList('seekers', gameData);
            }
        }
    }
    
    // Update game session buttons visibility
    updateGameSessionButtons();
});

// Expose onGameStarted for direct calls from GameSession
window.onGameStarted = onGameStarted;

// Expose showGameEndScreen for GameSession
window.showGameEndScreen = showGameEndScreen;

// ==================== GAME LANDMARKS UI ====================

/**
 * Initialize landmarks section when game starts
 * @param {string} gameId - Game ID
 * @param {object} gameData - Game data from Firebase
 */
function initializeLandmarksSection(gameId, gameData) {
    const section = document.getElementById('landmarksSection');
    if (!section) return;
    
    // Show the landmarks section
    section.style.display = 'block';
    
    // Store game reference for distance calculations
    AppState.activeGameId = gameId;
    AppState.activeGameData = gameData;
    
    // Render landmarks
    renderGameLandmarks(gameData);
    
    // Setup listener for landmark updates
    if (window.GameManager) {
        window.GameManager.listenToGame(gameId, (updatedGame) => {
            if (updatedGame) {
                AppState.activeGameData = updatedGame;
                renderGameLandmarks(updatedGame);
            }
        });
    }
}

/**
 * Render game landmarks in the sidebar
 * @param {object} gameData - Game data with landmarks
 */
function renderGameLandmarks(gameData) {
    const listContainer = document.getElementById('landmarksList');
    const progressBar = document.getElementById('landmarksProgressBar');
    const progressText = document.getElementById('landmarksProgressText');
    
    if (!listContainer) return;
    
    const currentUser = AppState.currentUser;
    if (!currentUser || !gameData) {
        listContainer.innerHTML = '<p class="empty-state">No landmarks available</p>';
        return;
    }
    
    // Get player data
    const player = gameData.players?.[currentUser.username];
    if (!player) {
        listContainer.innerHTML = '<p class="empty-state">Player data not found</p>';
        return;
    }
    
    // Use VisibilityController to get visible landmarks
    let visibleLandmarks = [];
    if (window.Visibility) {
        const controller = window.Visibility.createController(gameData, player);
        visibleLandmarks = controller.getVisibleLandmarks();
    } else {
        // Fallback: get all landmarks
        visibleLandmarks = gameData.landmarks ? Object.values(gameData.landmarks) : [];
    }
    
    if (visibleLandmarks.length === 0) {
        listContainer.innerHTML = '<p class="empty-state">No landmarks assigned to you</p>';
        if (progressBar) progressBar.style.width = '0%';
        if (progressText) progressText.textContent = '0/0 visited';
        return;
    }
    
    // Calculate progress (for hiders)
    const visitedIds = player.visitedLandmarks || [];
    const visitedCount = visibleLandmarks.filter(lm => visitedIds.includes(lm.id)).length;
    const totalCount = visibleLandmarks.length;
    const progressPercent = totalCount > 0 ? Math.round((visitedCount / totalCount) * 100) : 0;
    
    // Update progress bar
    if (progressBar) progressBar.style.width = `${progressPercent}%`;
    if (progressText) progressText.textContent = `${visitedCount}/${totalCount} visited`;
    
    // Render landmarks
    const fragment = document.createDocumentFragment();
    
    visibleLandmarks.forEach(landmark => {
        const isVisited = visitedIds.includes(landmark.id);
        
        const item = document.createElement('div');
        item.className = `landmark-item${isVisited ? ' visited' : ''}`;
        item.dataset.landmarkId = landmark.id;
        
        const statusIcon = isVisited ? '✓' : '📍';
        const statusClass = isVisited ? 'visited-icon' : 'pending-icon';
        
        item.innerHTML = `
            <div class="landmark-item-main">
                <span class="landmark-status ${statusClass}">${statusIcon}</span>
                <div class="landmark-item-text">
                    <div class="landmark-item-name">${escapeHtml(landmark.name || 'Unnamed Landmark')}</div>
                    <div class="landmark-item-address">${escapeHtml(landmark.address || '')}</div>
                </div>
            </div>
            <div class="landmark-item-actions">
                <button type="button" class="btn-distance" data-landmark-id="${landmark.id}" data-lat="${landmark.lat}" data-lng="${landmark.lng}" title="Show distance">
                    📏 Distance
                </button>
                <div class="landmark-distance-display" id="distance-${landmark.id}" style="display: none;">
                    <span class="distance-value">---</span>
                    <span class="distance-unit"></span>
                </div>
            </div>
        `;
        
        fragment.appendChild(item);
    });
    
    listContainer.innerHTML = '';
    listContainer.appendChild(fragment);
    
    // Add click handlers for distance buttons
    listContainer.querySelectorAll('.btn-distance').forEach(btn => {
        btn.addEventListener('click', handleDistanceButtonClick);
    });
}

/**
 * Handle click on distance button - toggles distance display on/off and zooms map
 * @param {Event} event - Click event
 */
function handleDistanceButtonClick(event) {
    const btn = event.currentTarget;
    const landmarkId = btn.dataset.landmarkId;
    const landmarkLat = parseFloat(btn.dataset.lat);
    const landmarkLng = parseFloat(btn.dataset.lng);
    
    const displayEl = document.getElementById(`distance-${landmarkId}`);
    if (!displayEl) return;
    
    // Toggle off if already showing
    if (displayEl.classList.contains('show')) {
        displayEl.classList.remove('show');
        setTimeout(() => {
            displayEl.style.display = 'none';
        }, 300);
        return;
    }
    
    // Check if we have current location
    if (!AppState.currentLocation) {
        // Try to get current location
        if (window.Geolocation && window.Geolocation.getCurrentPosition) {
            window.Geolocation.getCurrentPosition(
                (location) => {
                    AppState.currentLocation = { lat: location.lat, lng: location.lng };
                    fitMapToBothPoints(AppState.currentLocation.lat, AppState.currentLocation.lng, landmarkLat, landmarkLng);
                    calculateAndShowDistance(landmarkLat, landmarkLng, displayEl);
                },
                () => {
                    // No location - just center on landmark
                    if (window.Maps && window.Maps.centerMapOnLocation) {
                        window.Maps.centerMapOnLocation(landmarkLat, landmarkLng, 16);
                    }
                    showDistanceError(displayEl, 'Location unavailable');
                }
            );
        } else {
            if (window.Maps && window.Maps.centerMapOnLocation) {
                window.Maps.centerMapOnLocation(landmarkLat, landmarkLng, 16);
            }
            showDistanceError(displayEl, 'Enable tracking first');
        }
        return;
    }
    
    // Fit map to show both player and landmark
    fitMapToBothPoints(AppState.currentLocation.lat, AppState.currentLocation.lng, landmarkLat, landmarkLng);
    calculateAndShowDistance(landmarkLat, landmarkLng, displayEl);
}

/**
 * Calculate distance and show in the display element
 * @param {number} landmarkLat - Landmark latitude
 * @param {number} landmarkLng - Landmark longitude
 * @param {HTMLElement} displayEl - Element to show distance in
 */
function calculateAndShowDistance(landmarkLat, landmarkLng, displayEl) {
    if (!AppState.currentLocation) {
        showDistanceError(displayEl, 'Location unavailable');
        return;
    }
    
    const distance = window.DistanceCalculator.haversineDistance(
        AppState.currentLocation.lat,
        AppState.currentLocation.lng,
        landmarkLat,
        landmarkLng
    );
    
    if (distance === null) {
        showDistanceError(displayEl, 'Calculation error');
        return;
    }
    
    const formatted = window.DistanceCalculator.formatDistance(distance);
    
    displayEl.querySelector('.distance-value').textContent = formatted.value;
    displayEl.querySelector('.distance-unit').textContent = formatted.unit;
    displayEl.style.display = 'flex';
    displayEl.classList.add('show');
    displayEl.classList.remove('error');
}

/**
 * Show error message in distance display
 * @param {HTMLElement} displayEl - Element to show error in
 * @param {string} message - Error message
 */
function showDistanceError(displayEl, message) {
    displayEl.querySelector('.distance-value').textContent = message;
    displayEl.querySelector('.distance-unit').textContent = '';
    displayEl.style.display = 'flex';
    displayEl.classList.add('show', 'error');
    
    setTimeout(() => {
        displayEl.classList.remove('show', 'error');
        setTimeout(() => {
            displayEl.style.display = 'none';
        }, 300);
    }, 3000);
}

/**
 * Hide landmarks section (when game ends or player leaves)
 */
function hideLandmarksSection() {
    const section = document.getElementById('landmarksSection');
    if (section) {
        section.style.display = 'none';
    }
    AppState.activeGameId = null;
    AppState.activeGameData = null;
}

// Listen for game started to initialize landmarks and location list
window.addEventListener('gameInProgress', async (event) => {
    const { gameId, gameData } = event.detail;
    const gameMode = gameData.settings?.gameMode || 'landmarks';
    
    // Store game data for visibility checks
    AppState.activeGameId = gameId;
    AppState.activeGameData = gameData;
    
    // Refresh POI markers visibility
    refreshPoiMarkersVisibility();
    
    // Always initialize team list section when game is in progress
    initializeTeamListSection(gameId, gameData);
    
    // Ensure timer is shown (will use default 5 min if not set)
    if (gameData?.startedAt) {
        const timeDuration = gameData?.settings?.timeDuration || 5;
        const timerGameData = {
            ...gameData,
            settings: {
                ...gameData.settings,
                timeLimit: true,
                timeDuration: timeDuration
            }
        };
        initializeGameTimer(gameId, timerGameData);
    }
    
    if (gameMode === 'landmarks') {
        initializeLandmarksSection(gameId, gameData);
        // Hide location list section
        const locationSection = document.getElementById('locationListSection');
        if (locationSection) {
            locationSection.style.display = 'none';
        }
    } else if (gameMode === 'locationList') {
        await initializeLocationListSection(gameId, gameData);
        // Hide landmarks section
        const landmarksSection = document.getElementById('landmarksSection');
        if (landmarksSection) {
            landmarksSection.style.display = 'none';
        }
    }
});

/**
 * Initialize location list section for blue team
 * @param {string} gameId - Game ID
 * @param {object} gameData - Game data
 */
async function initializeLocationListSection(gameId, gameData) {
    const section = document.getElementById('locationListSection');
    if (!section) return;
    
    const currentUser = AppState.currentUser;
    if (!currentUser || !gameData) return;
    
    // Check if game mode is locationList
    const gameMode = gameData.settings?.gameMode || 'landmarks';
    if (gameMode !== 'locationList') {
        section.style.display = 'none';
        return;
    }
    
    const player = gameData.players?.[currentUser.username];
    const isBlueTeam = player?.team === 'hiders';
    const isRedTeam = player?.team === 'seekers';
    const gameStatus = gameData.status || 'lobby';
    
    // After game starts, red team should not see locations
    if (gameStatus === 'in_progress' && isRedTeam) {
        section.style.display = 'none';
        return;
    }
    
    // Show section for blue team, or for all players before game starts
    if (gameStatus === 'lobby' || isBlueTeam) {
        section.style.display = 'block';
    } else {
        section.style.display = 'none';
        return;
    }
    
    // Store game reference
    AppState.activeGameId = gameId;
    AppState.activeGameData = gameData;
    
    // Render location list (pass game status)
    await renderLocationList(gameData, gameStatus);
    
    // Setup listener for location list updates
    if (window.GameManager) {
        window.GameManager.listenToGame(gameId, (updatedGame) => {
            if (updatedGame) {
                AppState.activeGameData = updatedGame;
                const updatedStatus = updatedGame.status || 'lobby';
                const updatedPlayer = updatedGame.players?.[currentUser.username];
                const updatedIsRedTeam = updatedPlayer?.team === 'seekers';
                
                // Hide for red team after game starts
                if (updatedStatus === 'in_progress' && updatedIsRedTeam) {
                    section.style.display = 'none';
                    return;
                }
                
                // Refresh POI markers visibility when game data updates
                refreshPoiMarkersVisibility();
                
                renderLocationList(updatedGame, updatedStatus);
            }
        });
    }
}

/**
 * Render location list in the sidebar
 * @param {object} gameData - Game data with locationList
 * @param {string} gameStatus - Game status ('lobby' or 'in_progress')
 */
async function renderLocationList(gameData, gameStatus = 'lobby') {
    const listContainer = document.getElementById('locationListItems');
    const progressBar = document.getElementById('locationListProgressBar');
    const progressText = document.getElementById('locationListProgressText');
    
    if (!listContainer) return;
    
    const currentUser = AppState.currentUser;
    if (!currentUser || !gameData) {
        listContainer.innerHTML = '<p class="empty-state">No locations available</p>';
        return;
    }
    
    // Get player data
    const player = gameData.players?.[currentUser.username];
    if (!player) {
        listContainer.innerHTML = '<p class="empty-state">Player data not found</p>';
        return;
    }
    
    let locations = [];
    
    // Before game starts (lobby): Show all available locations
    if (gameStatus === 'lobby') {
        try {
            const availableLocations = await window.GameManager.getAllAvailableLocations(gameData.name || AppState.gameVisibility.gameId);
            locations = availableLocations;
        } catch (error) {
            listContainer.innerHTML = '<p class="empty-state">Failed to load locations</p>';
            return;
        }
    } else {
        // After game starts (in_progress): Show only selected locations from game.locationList
        const locationList = gameData.locationList || {};
        locations = Object.values(locationList);
    }
    
    if (locations.length === 0) {
        listContainer.innerHTML = '<p class="empty-state">No locations assigned</p>';
        if (progressBar) progressBar.style.width = '0%';
        if (progressText) progressText.textContent = '0/0 visited';
        return;
    }
    
    // Calculate progress (only during game, not in lobby)
    if (gameStatus === 'in_progress') {
        const visitedIds = player.visitedLocations || [];
        const visitedCount = locations.filter(loc => visitedIds.includes(loc.id)).length;
        const totalCount = locations.length;
        const progressPercent = totalCount > 0 ? Math.round((visitedCount / totalCount) * 100) : 0;
        
        // Update progress bar
        if (progressBar) progressBar.style.width = `${progressPercent}%`;
        if (progressText) progressText.textContent = `${visitedCount}/${totalCount} visited`;
    } else {
        // In lobby, show total count
        if (progressBar) progressBar.style.width = '0%';
        if (progressText) progressText.textContent = `${locations.length} location${locations.length !== 1 ? 's' : ''} available`;
    }
    
    // Render locations
    const fragment = document.createDocumentFragment();
    
    // Get visited IDs for rendering (only during game)
    const visitedIds = gameStatus === 'in_progress' ? (player.visitedLocations || []) : [];
    
    locations.forEach((location, index) => {
        const isVisited = visitedIds.includes(location.id);
        
        const item = document.createElement('div');
        item.className = `location-list-item${isVisited ? ' visited' : ''}`;
        item.dataset.locationId = location.id;
        
        const statusIcon = isVisited ? '✓' : '📍';
        const statusClass = isVisited ? 'visited-icon' : 'pending-icon';
        
        const address = location.address || '';
        item.innerHTML = `
            <div class="location-list-item-left">
                <div class="location-list-item-actions">
                    <button type="button" class="btn-distance" data-location-id="${location.id}" data-lat="${location.lat}" data-lng="${location.lng}" title="Show distance">
                        📏 Distance
                    </button>
                </div>
                <div class="location-distance-display" id="location-distance-${location.id}" style="display: none;">
                    <span class="distance-value">---</span>
                    <span class="distance-unit"></span>
                </div>
            </div>
            <div class="location-list-item-main">
                <span class="location-status ${statusClass}">${statusIcon}</span>
                <div class="location-list-item-text">
                    <div class="location-list-item-name">${escapeHtml(location.name || 'Unnamed Location')}</div>
                    <div class="location-list-item-address" title="${escapeHtml(address)}">${escapeHtml(address)}</div>
                </div>
            </div>
        `;
        
        // Add distance button handler
        const distanceBtn = item.querySelector('.btn-distance');
        if (distanceBtn) {
            distanceBtn.addEventListener('click', () => {
                handleLocationDistanceClick(location.id, location.lat, location.lng);
            });
        }
        
        fragment.appendChild(item);
    });
    
    listContainer.innerHTML = '';
    listContainer.appendChild(fragment);
}

/**
 * Handle location distance button click
 * @param {string} locationId - Location ID
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 */
function handleLocationDistanceClick(locationId, lat, lng) {
    const displayEl = document.getElementById(`location-distance-${locationId}`);
    if (!displayEl) {
        showError('Distance display element not found');
        return;
    }
    
    // Toggle display
    const isVisible = displayEl.style.display !== 'none' && displayEl.style.display !== '';
    if (isVisible) {
        displayEl.style.display = 'none';
        return;
    }
    
    // Show distance
    displayEl.style.display = 'flex';
    displayEl.classList.add('show');
    
    if (!AppState.currentLocation) {
        const distanceValue = displayEl.querySelector('.distance-value');
        const distanceUnit = displayEl.querySelector('.distance-unit');
        if (distanceValue) distanceValue.textContent = '---';
        if (distanceUnit) distanceUnit.textContent = '';
        showError('Enable location tracking to see distance');
        return;
    }
    
    // Calculate distance
    const distance = window.DistanceCalculator?.haversineDistance(
        AppState.currentLocation.lat,
        AppState.currentLocation.lng,
        lat,
        lng
    );
    
    if (distance === null || distance === undefined) {
        const distanceValue = displayEl.querySelector('.distance-value');
        const distanceUnit = displayEl.querySelector('.distance-unit');
        if (distanceValue) distanceValue.textContent = 'Error';
        if (distanceUnit) distanceUnit.textContent = '';
        displayEl.classList.add('error');
        return;
    }
    
    // Format and display
    const formatted = window.DistanceCalculator?.formatDistance(distance);
    const distanceValue = displayEl.querySelector('.distance-value');
    const distanceUnit = displayEl.querySelector('.distance-unit');
    
    displayEl.classList.remove('error');
    
    if (distanceValue && formatted) {
        distanceValue.textContent = formatted.value;
    }
    if (distanceUnit && formatted) {
        distanceUnit.textContent = formatted.unit;
    }
}

/**
 * Check if player is near any unvisited locations and mark them as visited
 * @param {number} playerLat - Player's latitude
 * @param {number} playerLng - Player's longitude
 */
async function checkLocationVisits(playerLat, playerLng) {
    if (!AppState.activeGameId || !AppState.activeGameData) return;
    
    const gameData = AppState.activeGameData;
    const gameMode = gameData.settings?.gameMode || 'landmarks';
    
    // Only check if in location list mode
    if (gameMode !== 'locationList') return;
    
    const currentUser = AppState.currentUser;
    if (!currentUser) return;
    
    const player = gameData.players?.[currentUser.username];
    if (!player) return;
    
    // Only check for blue team players
    if (player.team !== 'hiders') return;
    
    const locationList = gameData.locationList || {};
    const visitedIds = player.visitedLocations || [];
    const VISIT_PROXIMITY_METERS = 50; // 50 meters proximity threshold
    
    // Check each unvisited location
    for (const locationId in locationList) {
        if (visitedIds.includes(locationId)) continue;
        
        const location = locationList[locationId];
        if (!location.lat || !location.lng) continue;
        
        // Calculate distance using Haversine formula
        const distanceKm = window.DistanceCalculator?.haversineDistance(
            playerLat,
            playerLng,
            location.lat,
            location.lng
        );
        
        if (distanceKm !== null && distanceKm !== undefined) {
            const distanceMeters = distanceKm * 1000;
            
            // If within proximity threshold, mark as visited
            if (distanceMeters <= VISIT_PROXIMITY_METERS) {
                try {
                    await window.GameManager.visitLocation(
                        AppState.activeGameId,
                        locationId,
                        currentUser.username
                    );
                    
                    // Refresh the location list display
                    if (AppState.activeGameData) {
                        const updatedGame = await window.GameManager.getGame(AppState.activeGameId);
                        if (updatedGame) {
                            AppState.activeGameData = updatedGame;
                            // Refresh POI markers visibility when location is visited
                            refreshPoiMarkersVisibility();
                            renderLocationList(updatedGame);
                        }
                    }
                } catch (error) {
                    // Error marking location as visited
                }
            }
        }
    }
}

// ==================== TEAM LIST SECTION ====================

/**
 * Initialize team list section when game starts
 * @param {string} gameId - Game ID
 * @param {object} gameData - Game data
 */
function initializeTeamListSection(gameId, gameData) {
    const section = document.getElementById('teamListSection');
    if (!section) return;
    
    const gameStatus = gameData?.status || 'lobby';
    
    // Only show during active game
    if (gameStatus === 'in_progress') {
        section.style.display = 'block';
        
        // Setup button listeners (only once)
        const blueBtn = document.getElementById('showBlueTeamBtn');
        const redBtn = document.getElementById('showRedTeamBtn');
        
        // Remove existing listeners to avoid duplicates
        const newBlueBtn = blueBtn?.cloneNode(true);
        const newRedBtn = redBtn?.cloneNode(true);
        if (blueBtn && newBlueBtn) {
            blueBtn.parentNode?.replaceChild(newBlueBtn, blueBtn);
            newBlueBtn.addEventListener('click', () => {
                if (AppState.activeGameData) {
                    renderTeamList('hiders', AppState.activeGameData);
                }
            });
        }
        if (redBtn && newRedBtn) {
            redBtn.parentNode?.replaceChild(newRedBtn, redBtn);
            newRedBtn.addEventListener('click', () => {
                if (AppState.activeGameData) {
                    renderTeamList('seekers', AppState.activeGameData);
                }
            });
        }
        
        // Initialize with no team selected
        const content = document.getElementById('teamListContent');
        if (content) {
            content.innerHTML = '<p class="empty-state">Select a team to view players</p>';
        }
    } else {
        section.style.display = 'none';
    }
}

/**
 * Render team list for a specific team
 * @param {string} team - Team name ('hiders' or 'seekers')
 * @param {object} gameData - Game data
 */
async function renderTeamList(team, gameData) {
    const content = document.getElementById('teamListContent');
    if (!content || !gameData || !gameData.players) return;
    
    const currentUser = AppState.currentUser;
    if (!currentUser) return;
    
    const currentPlayer = gameData.players[currentUser.username];
    const currentUserTeam = currentPlayer?.team;
    const isRedTeam = currentUserTeam === 'seekers';
    const viewingBlueTeam = team === 'hiders';
    
    // Get all players in the selected team
    const teamPlayers = Object.entries(gameData.players)
        .filter(([username, playerData]) => playerData.team === team)
        .map(([username, playerData]) => ({
            username,
            avatar: playerData.avatar || '🙂',
            team: playerData.team
        }));
    
    if (teamPlayers.length === 0) {
        content.innerHTML = `<p class="empty-state">No players in ${team === 'hiders' ? 'Blue' : 'Red'} team</p>`;
        return;
    }
    
    // Update button states
    const blueBtn = document.getElementById('showBlueTeamBtn');
    const redBtn = document.getElementById('showRedTeamBtn');
    if (blueBtn) blueBtn.classList.toggle('active', team === 'hiders');
    if (redBtn) redBtn.classList.toggle('active', team === 'seekers');
    
    // Render player list
    const fragment = document.createDocumentFragment();
    
    for (const player of teamPlayers) {
        const isCurrentUser = player.username === currentUser.username;
        const showFoundButton = isRedTeam && viewingBlueTeam && !isCurrentUser;
        
        const playerItem = document.createElement('div');
        playerItem.className = `team-player-item ${isCurrentUser ? 'is-you' : ''}`;
        playerItem.dataset.username = player.username;
        
        playerItem.innerHTML = `
            <div class="team-player-info">
                <span class="team-player-avatar">${escapeHtml(player.avatar)}</span>
                <span class="team-player-name">${escapeHtml(player.username)}${isCurrentUser ? ' (You)' : ''}</span>
            </div>
            ${showFoundButton ? `
                <button type="button" class="btn btn-found" data-username="${escapeHtml(player.username)}" title="Mark as found">
                    Found
                </button>
            ` : ''}
        `;
        
        // Add found button listener
        if (showFoundButton) {
            const foundBtn = playerItem.querySelector('.btn-found');
            if (foundBtn) {
                foundBtn.addEventListener('click', () => handleFoundButtonClick(player.username, gameData));
            }
        }
        
        fragment.appendChild(playerItem);
    }
    
    content.innerHTML = '';
    content.appendChild(fragment);
}

/**
 * Handle "Found" button click
 * @param {string} targetUsername - Username of the player to check
 * @param {object} gameData - Game data
 */
async function handleFoundButtonClick(targetUsername, gameData) {
    if (!AppState.currentUser || !AppState.currentLocation) {
        showError('Unable to check distance: Location not available');
        return;
    }
    
    const currentUser = AppState.currentUser;
    const currentLocation = AppState.currentLocation;
    const gameId = AppState.activeGameId;
    
    if (!gameId) {
        showError('Game not found');
        return;
    }
    
    try {
        // Get target player's location
        const targetLocation = await getPlayerLocation(targetUsername);
        
        if (!targetLocation) {
            showError(`${targetUsername} location not available`);
            return;
        }
        
        // Calculate distance
        const distanceKm = window.DistanceCalculator?.haversineDistance(
            currentLocation.lat,
            currentLocation.lng,
            targetLocation.lat,
            targetLocation.lng
        );
        
        if (distanceKm === null || distanceKm === undefined) {
            showError('Unable to calculate distance');
            return;
        }
        
        const distanceMeters = distanceKm * 1000;
        const PROXIMITY_THRESHOLD = 10; // 10 meters
        
        if (distanceMeters <= PROXIMITY_THRESHOLD) {
            // Player found! Send message to all players
            const message = `${targetUsername} was found and eliminated`;
            await sendGameMessage(gameId, currentUser.username, message, 'all', 'system');
            showError(message, 'success');
        } else {
            // Not close enough - message only to current user
            const formatted = window.DistanceCalculator?.formatDistance(distanceKm);
            const distanceText = formatted ? `${formatted.value} ${formatted.unit}` : `${distanceMeters.toFixed(0)}m`;
            const message = `Not close enough (${distanceText})`;
            showError(message);
        }
    } catch (error) {
        showError('Error checking distance: ' + error.message);
    }
}

/**
 * Get player's current location
 * @param {string} username - Player's username
 * @returns {Promise<{lat: number, lng: number} | null>} Player location or null
 */
async function getPlayerLocation(username) {
    try {
        // Try to find in AppState.otherUsers (most common case)
        for (const [userId, userData] of AppState.otherUsers.entries()) {
            if (userData.username === username && typeof userData.lat === 'number' && typeof userData.lng === 'number') {
                return { lat: userData.lat, lng: userData.lng };
            }
        }
        
        // If not found in otherUsers, query Firebase locations directly
        const db = await window.Database.resolveDatabaseInstance();
        if (!db) return null;
        
        // Use dynamic import for Firebase functions
        const firebaseDb = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js');
        const locationsRef = firebaseDb.ref(db, 'locations');
        const snapshot = await firebaseDb.get(locationsRef);
        
        if (snapshot.exists()) {
            const locations = snapshot.val();
            for (const userId in locations) {
                const locationData = locations[userId];
                if (locationData.username === username && 
                    typeof locationData.lat === 'number' && 
                    typeof locationData.lng === 'number') {
                    return { lat: locationData.lat, lng: locationData.lng };
                }
            }
        }
        
        return null;
    } catch (error) {
        console.error('Error getting player location:', error);
        return null;
    }
}

/**
 * Send a message to all players in the game
 * @param {string} gameId - Game ID
 * @param {string} senderUsername - Sender username
 * @param {string} message - Message text
 * @param {string} team - Team filter ('all', 'hiders', 'seekers')
 * @param {string} type - Message type ('text', 'system')
 */
async function sendGameMessage(gameId, senderUsername, message, team = 'all', type = 'text') {
    try {
        if (window.GameManager && typeof window.GameManager.sendChatMessage === 'function') {
            // Get sender's userId (use currentUserId if sender is current user)
            let senderId = AppState.currentUserId;
            if (senderUsername !== AppState.currentUser?.username) {
                // Find userId for other sender (shouldn't happen in this use case)
                for (const [userId, userData] of AppState.otherUsers.entries()) {
                    if (userData.username === senderUsername) {
                        senderId = userId;
                        break;
                    }
                }
            }
            
            if (!senderId) {
                senderId = 'system';
            }
            
            await window.GameManager.sendChatMessage(gameId, senderId, message, team, type);
        } else {
            // Fallback: use showError for system messages
            if (type === 'system') {
                showError(message, 'success');
            }
        }
    } catch (error) {
        console.error('Error sending game message:', error);
    }
}

// ==================== SERVICE WORKER UPDATE DETECTION ====================

/**
 * Register Service Worker and listen for updates
 * Shows a notification when a new version is available
 */
async function registerServiceWorkerWithUpdates() {
    if (!('serviceWorker' in navigator)) {
        return;
    }

    try {
        const registration = await navigator.serviceWorker.register('service-worker.js');

        // Listen for when a new service worker is waiting to take over
        registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            
            newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                    // New service worker is ready and there's already an active controller
                    // This means an update is available
                    showUpdateNotification();
                }
            });
        });

        // Also check if we're already controlling with a new version
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            // Controller changed
        });

    } catch (error) {
        // Service worker registration failed
    }
}

/**
 * Show update notification toast
 */
function showUpdateNotification() {
    let container = document.getElementById('swUpdateContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'swUpdateContainer';
        container.style.cssText = 'position:fixed;top:20px;right:20px;z-index:99999;';
        document.body.appendChild(container);
    }

    const notification = document.createElement('div');
    notification.className = 'sw-update-notification';
    notification.innerHTML = `
        <div class="sw-update-content">
            <span class="sw-update-icon">✨</span>
            <div class="sw-update-text">
                <strong>Update Available</strong>
                <p>A new version of the app is ready</p>
            </div>
            <button class="sw-update-btn" id="swUpdateRefreshBtn">Refresh</button>
            <button class="sw-update-close-btn" id="swUpdateCloseBtn" aria-label="Close">✕</button>
        </div>
    `;

    container.appendChild(notification);

    // Trigger animation
    setTimeout(() => {
        notification.classList.add('show');
    }, 100);

    // Refresh button handler
    const refreshBtn = document.getElementById('swUpdateRefreshBtn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => {
            window.location.reload();
        });
    }

    // Close button handler
    const closeBtn = document.getElementById('swUpdateCloseBtn');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            notification.classList.remove('show');
            setTimeout(() => {
                notification.remove();
            }, 300);
        });
    }
}

// ==================== CLEANUP ====================

window.addEventListener('beforeunload', () => {
    stopTracking();
    
    // Clear periodic cleanup interval
    if (AppState.cleanupInterval) {
        clearInterval(AppState.cleanupInterval);
        AppState.cleanupInterval = null;
    }
    
    if (window.Database) {
        window.Database.cleanupDatabaseListeners();
    }
    if (window.GameManager) {
        window.GameManager.cleanupGameListeners();
    }
    AppState.unsubscribeFunctions.forEach(unsubscribe => {
        if (typeof unsubscribe === 'function') {
            unsubscribe();
        }
    });
});

// Make initApp available globally for Google Maps callback
window.initApp = initApp;

// Expose AppState for other modules
window.AppState = AppState;

// Expose showError for other modules
window.showError = showError;

// Expose POI functions for custom location form
window.requestPlacePredictions = requestPlacePredictions;
window.renderPoiPredictions = renderPoiPredictions;
window.fetchPoiDetails = fetchPoiDetails;

// ==================== DEBUG PANEL ====================

/**
 * Check Firebase locations for admin username as key
 */
async function checkFirebaseLocationsForAdmin() {
    if (!window.Database || !AppState.currentUser?.isAdmin) {
        return { found: false, locations: [] };
    }
    
    try {
        const db = await window.Database.resolveDatabaseInstance?.();
        if (!db) return { found: false, locations: [] };
        
        const dbModule = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js');
        const locationsRef = dbModule.ref(db, 'locations');
        const snapshot = await dbModule.get(locationsRef);
        
        const adminUsername = AppState.currentUser.username;
        const currentUserId = AppState.currentUserId;
        const results = {
            found: false,
            locations: [],
            byUid: null,
            byUsername: null
        };
        
        if (snapshot.exists()) {
            const locations = snapshot.val();
            
            // Check if location exists under currentUserId
            if (locations[currentUserId]) {
                results.byUid = {
                    key: currentUserId,
                    data: locations[currentUserId]
                };
            }
            
            // Check if location exists under username (admin-specific issue)
            if (locations[adminUsername]) {
                results.byUsername = {
                    key: adminUsername,
                    data: locations[adminUsername]
                };
                results.found = true;
            }
            
            // Get all locations for reference
            results.locations = Object.entries(locations).map(([key, data]) => ({
                key,
                username: data.username || null,
                timestamp: data.timestamp || null
            }));
        }
        
        return results;
    } catch (error) {
        console.error('[DEBUG] Error checking Firebase locations:', error);
        return { found: false, locations: [], error: error.message };
    }
}

/**
 * Create and show debug panel
 */
function createDebugPanel() {
    // Remove existing panel if any
    const existing = document.getElementById('debugPanel');
    if (existing) {
        existing.remove();
    }
    
    const panel = document.createElement('div');
    panel.id = 'debugPanel';
    panel.className = 'debug-panel';
    
    const header = document.createElement('div');
    header.className = 'debug-panel-header';
    header.innerHTML = `
        <h3>🔍 Marker Debug Panel</h3>
        <button class="debug-panel-close" id="debugPanelClose">✕</button>
    `;
    
    const content = document.createElement('div');
    content.className = 'debug-panel-content';
    content.id = 'debugPanelContent';
    
    panel.appendChild(header);
    panel.appendChild(content);
    document.body.appendChild(panel);
    
    // Close button
    document.getElementById('debugPanelClose').addEventListener('click', () => {
        panel.classList.remove('active');
    });
    
    // Refresh content
    refreshDebugPanel();
    
    return panel;
}

/**
 * Refresh debug panel content
 */
async function refreshDebugPanel() {
    const content = document.getElementById('debugPanelContent');
    if (!content) return;
    
    const currentUser = AppState.currentUser;
    const currentUserId = AppState.currentUserId;
    const userMarkers = window.Maps?.getUserMarkers?.() || new Map();
    const markerMetadata = window.Maps?.getMarkerDebugMetadata?.() || new Map();
    const otherUsers = AppState.otherUsers || new Map();
    const gameVisibility = AppState.gameVisibility || {};
    
    let html = '';
    
    // Current User Info
    html += `<div class="debug-section">
        <div class="debug-section-title">Current User</div>
        <div class="debug-item"><strong>User ID:</strong> ${currentUserId || 'N/A'}</div>
        <div class="debug-item"><strong>Username:</strong> ${currentUser?.username || 'N/A'}</div>
        <div class="debug-item"><strong>Is Admin:</strong> ${currentUser?.isAdmin ? 'Yes' : 'No'}</div>
    </div>`;
    
    // Active Markers
    html += `<div class="debug-section">
        <div class="debug-section-title">Active Markers (${userMarkers.size})</div>`;
    
    if (userMarkers.size === 0) {
        html += `<div class="debug-item">No markers</div>`;
    } else {
        for (const [userId, marker] of userMarkers.entries()) {
            const meta = markerMetadata.get(userId);
            html += `<div class="debug-item">
                <strong>${userId.substring(0, 12)}...</strong><br>
                Username: ${meta?.username || 'N/A'}<br>
                Type: ${meta?.markerType || 'unknown'}<br>
                ${meta?.isAdmin ? '<span class="debug-warning">⚠️ Admin</span>' : ''}
            </div>`;
        }
    }
    html += `</div>`;
    
    // Other Users
    html += `<div class="debug-section">
        <div class="debug-section-title">Other Users (${otherUsers.size})</div>`;
    
    if (otherUsers.size === 0) {
        html += `<div class="debug-item">No other users</div>`;
    } else {
        for (const [userId, userData] of otherUsers.entries()) {
            html += `<div class="debug-item">
                <strong>${userId.substring(0, 12)}...</strong><br>
                Username: ${userData.username || 'N/A'}<br>
                Ready: ${userData.ready ? 'Yes' : 'No'}
            </div>`;
        }
    }
    html += `</div>`;
    
    // Duplicate Detection
    html += `<div class="debug-section">
        <div class="debug-section-title">Duplicate Detection</div>`;
    
    const duplicates = [];
    const usernameMap = new Map();
    
    // Check for duplicate usernames
    for (const [userId, meta] of markerMetadata.entries()) {
        if (meta?.username) {
            if (!usernameMap.has(meta.username)) {
                usernameMap.set(meta.username, []);
            }
            usernameMap.get(meta.username).push({ userId, meta });
        }
    }
    
    for (const [username, entries] of usernameMap.entries()) {
        if (entries.length > 1) {
            duplicates.push({ username, entries });
        }
    }
    
    if (duplicates.length === 0) {
        html += `<div class="debug-item debug-success">✓ No duplicates found</div>`;
    } else {
        html += `<div class="debug-item debug-warning">⚠️ Found ${duplicates.length} duplicate(s):</div>`;
        duplicates.forEach(dup => {
            html += `<div class="debug-item">
                <strong>Username "${dup.username}":</strong><br>`;
            dup.entries.forEach(entry => {
                html += `  - UserId: ${entry.userId.substring(0, 12)}... (${entry.meta.markerType})<br>`;
            });
            html += `</div>`;
        });
    }
    html += `</div>`;
    
    // Admin-specific Firebase check
    if (currentUser?.isAdmin) {
        html += `<div class="debug-section">
            <div class="debug-section-title">Admin Firebase Check</div>
            <div class="debug-item">Checking Firebase locations...</div>
        </div>`;
        
        // Check Firebase asynchronously
        checkFirebaseLocationsForAdmin().then(result => {
            const adminSection = content.querySelector('.debug-section:last-child');
            if (adminSection) {
                let adminHtml = `<div class="debug-section-title">Admin Firebase Check</div>`;
                
                if (result.error) {
                    adminHtml += `<div class="debug-item debug-warning">Error: ${result.error}</div>`;
                } else {
                    adminHtml += `<div class="debug-item"><strong>Location under UID:</strong> ${result.byUid ? 'Yes' : 'No'}</div>`;
                    adminHtml += `<div class="debug-item"><strong>Location under username:</strong> ${result.byUsername ? 'Yes ⚠️' : 'No'}</div>`;
                    
                    if (result.byUsername) {
                        adminHtml += `<div class="debug-item debug-warning">⚠️ DUPLICATE FOUND: Location exists under username "${currentUser.username}" in Firebase!</div>`;
                        adminHtml += `<div class="debug-item">This is likely causing the duplicate marker issue.</div>`;
                    }
                    
                    if (result.byUid && result.byUsername) {
                        adminHtml += `<div class="debug-item debug-warning">⚠️ Both UID and username keys exist in Firebase locations!</div>`;
                    }
                }
                
                adminSection.innerHTML = adminHtml;
            }
        });
    }
    
    // Game Visibility State
    html += `<div class="debug-section">
        <div class="debug-section-title">Game Visibility</div>
        <div class="debug-item"><strong>In Game:</strong> ${gameVisibility.inGame ? 'Yes' : 'No'}</div>
        <div class="debug-item"><strong>Game ID:</strong> ${gameVisibility.gameId || 'N/A'}</div>
        <div class="debug-item"><strong>Status:</strong> ${gameVisibility.status || 'N/A'}</div>
        <div class="debug-item"><strong>My Team:</strong> ${gameVisibility.myTeam || 'N/A'}</div>
        <div class="debug-item"><strong>Game Players:</strong> ${gameVisibility.gamePlayers?.size || 0}</div>
    </div>`;
    
    content.innerHTML = html;
}

/**
 * Toggle debug panel
 */
function toggleDebugPanel() {
    let panel = document.getElementById('debugPanel');
    if (!panel) {
        panel = createDebugPanel();
    }
    panel.classList.toggle('active');
    if (panel.classList.contains('active')) {
        refreshDebugPanel();
    }
}

/**
 * Create debug toggle button
 */
function createDebugToggleButton() {
    // Only create button if user is admin
    const isAdmin = AppState.currentUser && AppState.currentUser.isAdmin;
    if (!isAdmin) {
        return;
    }
    
    if (document.getElementById('debugToggleBtn')) return;
    
    const btn = document.createElement('button');
    btn.id = 'debugToggleBtn';
    btn.className = 'debug-toggle-btn';
    btn.textContent = '🐛';
    btn.title = 'Toggle Debug Panel (Ctrl+D)';
    btn.addEventListener('click', toggleDebugPanel);
    document.body.appendChild(btn);
    
    // Keyboard shortcut (only for admins)
    document.addEventListener('keydown', (e) => {
        const currentIsAdmin = AppState.currentUser && AppState.currentUser.isAdmin;
        if (currentIsAdmin && (e.ctrlKey || e.metaKey) && e.key === 'd') {
            e.preventDefault();
            toggleDebugPanel();
        }
    });
}

// Debug button will be created by updateAdminVisibility() when admin logs in
// No need to initialize on page load - wait for user authentication

// Register Service Worker with update detection
registerServiceWorkerWithUpdates();
