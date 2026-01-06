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
    previewPoiMarker: null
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
        console.error('Login error:', error);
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
        console.error('Registration error:', error);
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
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
    }
}

function onAuthSuccess() {
    console.log('Auth success! User:', AppState.currentUser);
    
    // Update profile UI
    updateProfileUI();
    
    // Enable controls
    setControlsEnabled(true);
    
    // Show/hide admin section
    updateAdminVisibility();
    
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
                console.log('Creating game via GameSession.createGame()');
                window.GameSession.createGame();
                return;
            }
            
            // Approach 2: Trigger sidebar button click
            const sidebarCreateBtn = document.getElementById('createGameBtn');
            if (sidebarCreateBtn) {
                console.log('Creating game via sidebar button click');
                sidebarCreateBtn.click();
                return;
            }
            
            // Fallback: Show error
            console.error('Create Game: No method available', {
                GameSession: window.GameSession,
                hasCreateGame: window.GameSession ? typeof window.GameSession.createGame : 'N/A',
                sidebarBtn: sidebarCreateBtn
            });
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
                console.log('Opening join modal via GameSession.showJoinModal()');
                window.GameSession.showJoinModal();
                return;
            }
            
            // Approach 2: Trigger sidebar button click
            const sidebarJoinBtn = document.getElementById('joinGameBtn');
            if (sidebarJoinBtn) {
                console.log('Opening join modal via sidebar button click');
                sidebarJoinBtn.click();
                return;
            }
            
            // Fallback: Show error
            console.error('Join Game: No method available');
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
        console.error('Error loading admin POI list:', error);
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
        console.error('Error deleting POI:', error);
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
        
        showError('All POIs deleted successfully');
        
    } catch (error) {
        console.error('Error deleting all POIs:', error);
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
                console.log('Firebase anonymous auth successful, UID:', AppState.currentUserId);
                
                // Small delay to ensure auth state propagates
                await new Promise(resolve => setTimeout(resolve, 500));
            } catch (authError) {
                console.warn('Firebase anonymous auth failed:', authError);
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
            console.log('Valid session found:', sessionCheck.user);
            AppState.currentUser = sessionCheck.user;
            hideAuthModal();
            onAuthSuccess();
        } else {
            console.log('No valid session, showing auth modal. Reason:', sessionCheck.reason);
            showAuthModal();
            setControlsEnabled(false);
            updateStatus('ready', 'Please login');
        }
        
        // Setup UI event listeners
        setupEventListeners();
        
    } catch (error) {
        console.error('Initialization error:', error);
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
                        console.warn('Could not get initial location:', message);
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
        console.error('Map initialization error:', error);
        showError('Failed to load map: ' + error.message);
    }
}

// ==================== DATABASE LISTENERS ====================

async function setupDatabaseListeners() {
    if (!AppState.currentUser) return;
    
    try {
        await window.Database.listenToAllUsers(
            // onUserAdded
            (visitorId, data) => {
                if (data) {
                    AppState.otherUsers.set(visitorId, {
                        lat: data.lat,
                        lng: data.lng,
                        timestamp: data.timestamp || Date.now(),
                        ready: !!data.ready,
                        username: data.username || null,
                        avatar: data.avatar || null
                    });
                    
                    updateUserMarker(visitorId, data.lat, data.lng);
                    updateUsersList();
                    calculateDistances();
                }
            },
            // onUserChanged
            (visitorId, data) => {
                if (data) {
                    AppState.otherUsers.set(visitorId, {
                        lat: data.lat,
                        lng: data.lng,
                        timestamp: data.timestamp || Date.now(),
                        ready: !!data.ready,
                        username: data.username || null,
                        avatar: data.avatar || null
                    });
                    
                    updateUserMarker(visitorId, data.lat, data.lng);
                    updateUsersList();
                    calculateDistances();
                }
            },
            // onUserRemoved
            (visitorId) => {
                AppState.otherUsers.delete(visitorId);
                AppState.distances.delete(visitorId);
                window.Maps.removeUserMarker(visitorId);
                updateUsersList();
                updateDistancesList();
            }
        );
    } catch (error) {
        console.error('Error setting up database listeners:', error);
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
        console.error('Error setting up POI listeners:', error);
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
            console.error('Geolocation error:', error, message);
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
            console.error('Error removing location:', error);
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
                if (!AppState.hasLocationEntry) {
                    AppState.hasLocationEntry = true;
                    if (AppState.pendingReadySync) {
                        syncReadyStatus();
                    }
                }
            }).catch(error => {
                console.error('Error writing location to Firebase:', error);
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
                console.error('Error updating ready status:', error);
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
        console.warn('populatePoiSelection: invalid coordinates', lat, lng);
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

    if (window.Maps) {
        window.Maps.upsertPoiMarker(normalized);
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
    }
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
        console.error('Failed to remove POI:', error);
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
                </div>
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
        console.error('Error sharing POI:', error);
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
    handleMapClickFallback(lat, lng);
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
        console.error('Error in handleMapClickFallback:', error);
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

function requestPlacePredictions(query) {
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
        if (status !== google.maps.places.PlacesServiceStatus.OK || !predictions) {
            renderPoiPredictions([]);
            return;
        }
        renderPoiPredictions(predictions.slice(0, MAX_POI_RESULTS));
    });
}

function renderPoiPredictions(predictions) {
    if (!PoiUI.resultsContainer) return;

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

    PoiUI.resultsContainer.innerHTML = '';
    PoiUI.resultsContainer.appendChild(fragment);
    PoiUI.resultsContainer.classList.add('visible');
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
                populatePoiSelection({
                    name: fallbackDescription || 'Selected Location',
                    lat: options.fallbackLat,
                    lng: options.fallbackLng,
                    address: options.fallbackAddress || '',
                    placeId: null
                });
            } else {
                showError('Unable to load place details right now.');
            }
            return;
        }

        const lat = place.geometry.location.lat();
        const lng = place.geometry.location.lng();
        const resolvedName = place.name || fallbackDescription || 'Selected Location';
        const resolvedAddress = place.formatted_address || options.fallbackAddress || fallbackDescription || '';

        populatePoiSelection({ name: resolvedName, lat, lng, address: resolvedAddress, placeId });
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
            <div class="user-item-location">
                Lat: ${user.lat.toFixed(6)}, Lng: ${user.lng.toFixed(6)}
            </div>
        `;
        
        usersList.appendChild(userItem);
    });
}

function updateDistancesList() {
    const distancesList = document.getElementById('distancesList');
    if (!distancesList) return;
    
    if (AppState.distances.size === 0) {
        distancesList.innerHTML = '<p class="empty-state">Calculate distances when users connect</p>';
        return;
    }
    
    distancesList.innerHTML = '';
    
    const sortedDistances = Array.from(AppState.distances.entries())
        .sort((a, b) => a[1] - b[1]);
    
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

function showError(message) {
    console.error('Error:', message);
    
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = message;
    errorDiv.style.position = 'fixed';
    errorDiv.style.top = '60px';
    errorDiv.style.left = '50%';
    errorDiv.style.transform = 'translateX(-50%)';
    errorDiv.style.zIndex = '10000';
    errorDiv.style.maxWidth = '90%';
    
    document.body.appendChild(errorDiv);
    
    setTimeout(() => {
        errorDiv.remove();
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
 * Handle game started event - called when game transitions to in_progress
 * @param {string} gameId - The game ID
 * @param {object} gameData - Full game data from Firebase
 */
function onGameStarted(gameId, gameData) {
    console.log('Game started! Entering play mode...', gameId, gameData);
    
    // Update app state to reflect game is active
    AppState.activeGameId = gameId;
    AppState.activeGameData = gameData;
    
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

// Expose onGameStarted for direct calls from GameSession
window.onGameStarted = onGameStarted;

// ==================== CLEANUP ====================

window.addEventListener('beforeunload', () => {
    stopTracking();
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
