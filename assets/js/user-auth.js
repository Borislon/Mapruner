// User Authentication Module
// Handles login, registration, sessions, and admin access

const SESSION_STORAGE_KEY = 'rtlt_session';
const SESSION_DURATION_MS = 6 * 60 * 60 * 1000; // 6 hours in milliseconds

// Super admin accounts (hardcoded)
const SUPER_ADMINS = {
    'Misho': {
        password: '123456',
        isAdmin: true,
        avatar: '🎪'
    },
    'Oleg': {
        password: '654321',
        isAdmin: true,
        avatar: '🚀'
    }
};

let userAuthDbModule = null;

/**
 * Load Firebase Database module (separate from database.js to avoid conflicts)
 */
async function loadUserAuthDbModule() {
    if (!userAuthDbModule) {
        userAuthDbModule = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js');
    }
    return userAuthDbModule;
}

/**
 * Wait for Firebase to be ready
 */
async function waitForFirebase() {
    let db = window.firebaseDb;
    let attempts = 0;
    
    while (!db && attempts < 50) {
        await new Promise(resolve => setTimeout(resolve, 100));
        db = window.firebaseDb;
        attempts++;
    }
    
    if (!db) {
        throw new Error('Firebase Database not initialized');
    }
    
    return db;
}

/**
 * Simple hash function for passwords (not cryptographically secure, but works for this use case)
 * In production, use proper hashing on server-side
 */
function hashPassword(password) {
    let hash = 0;
    for (let i = 0; i < password.length; i++) {
        const char = password.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32bit integer
    }
    return 'hash_' + Math.abs(hash).toString(16);
}

/**
 * Seed super admin accounts into Firebase if they don't exist
 * This is a soft-fail function - if it fails, the app continues
 */
async function seedSuperAdmins() {
    try {
        const db = await waitForFirebase();
        const dbModule = await loadUserAuthDbModule();
        
        for (const [username, adminData] of Object.entries(SUPER_ADMINS)) {
            try {
                const userRef = dbModule.ref(db, `users/${username}`);
                const snapshot = await dbModule.get(userRef);
                
                if (!snapshot.exists()) {
                    console.log(`Seeding super admin account: ${username}`);
                    const userData = {
                        password: hashPassword(adminData.password),
                        createdAt: Date.now(),
                        isAdmin: true,
                        avatar: adminData.avatar
                    };
                    console.log(`Writing user data for ${username}:`, userData);
                    await dbModule.set(userRef, userData);
                    console.log(`Successfully seeded ${username}`);
                } else {
                    console.log(`Admin ${username} already exists`);
                }
            } catch (userError) {
                console.error(`Could not seed admin ${username}:`, userError.message, userError);
            }
        }
    } catch (error) {
        console.error('Could not seed super admins:', error.message, error);
        // Don't throw - this is a soft failure
    }
}

/**
 * Check if username exists in Firebase
 */
async function userExists(username) {
    const db = await waitForFirebase();
    const dbModule = await loadUserAuthDbModule();
    
    const userRef = dbModule.ref(db, `users/${username}`);
    const snapshot = await dbModule.get(userRef);
    
    return snapshot.exists();
}

/**
 * Get user data from Firebase
 */
async function getUserData(username) {
    const db = await waitForFirebase();
    const dbModule = await loadUserAuthDbModule();
    
    const userRef = dbModule.ref(db, `users/${username}`);
    const snapshot = await dbModule.get(userRef);
    
    if (!snapshot.exists()) {
        return null;
    }
    
    return snapshot.val();
}

/**
 * Login with username and password
 * @param {string} username 
 * @param {string} password 
 * @returns {Promise<{success: boolean, error?: string, user?: object}>}
 */
async function login(username, password) {
    console.log('Login attempt for:', username);
    
    if (!username || !password) {
        return { success: false, error: 'Username and password are required' };
    }
    
    username = username.trim();
    
    if (username.length < 2) {
        return { success: false, error: 'Username must be at least 2 characters' };
    }
    
    if (password.length < 6) {
        return { success: false, error: 'Password must be at least 6 characters' };
    }
    
    try {
        // First seed super admins if needed
        console.log('Checking/seeding super admins...');
        await seedSuperAdmins();
        
        console.log('Getting user data for:', username);
        let userData = await getUserData(username);
        console.log('User data retrieved:', userData ? 'found' : 'not found');
        
        // If user not found in Firebase, check hardcoded super admins
        // This allows login even if Firebase seeding failed
        // Check case-insensitively for admin names
        const adminKey = Object.keys(SUPER_ADMINS).find(k => k.toLowerCase() === username.toLowerCase());
        if (!userData && adminKey) {
            console.log('User not in Firebase but is a super admin, checking hardcoded credentials');
            const adminData = SUPER_ADMINS[adminKey];
            username = adminKey; // Use correct case for storage
            if (password === adminData.password) {
                console.log('Hardcoded admin login successful');
                // Try to seed this admin to Firebase for future logins
                try {
                    const db = await waitForFirebase();
                    const dbModule = await loadUserAuthDbModule();
                    const userRef = dbModule.ref(db, `users/${username}`);
                    await dbModule.set(userRef, {
                        password: hashPassword(adminData.password),
                        createdAt: Date.now(),
                        isAdmin: true,
                        avatar: adminData.avatar
                    });
                    console.log('Admin seeded to Firebase successfully');
                } catch (seedError) {
                    console.warn('Could not seed admin to Firebase:', seedError);
                }
                
                // Create session for hardcoded admin
                const session = {
                    username: username,
                    isAdmin: true,
                    avatar: adminData.avatar,
                    loginTime: Date.now(),
                    expiresAt: Date.now() + SESSION_DURATION_MS
                };
                localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
                console.log(`Admin logged in via hardcoded credentials: ${username}`);
                return { 
                    success: true, 
                    user: {
                        username: session.username,
                        isAdmin: session.isAdmin,
                        avatar: session.avatar
                    }
                };
            }
        }
        
        if (!userData) {
            console.log('User not found in database');
            return { success: false, error: 'Invalid username or password' };
        }
        
        const hashedPassword = hashPassword(password);
        console.log('Comparing passwords...');
        
        if (userData.password !== hashedPassword) {
            console.log('Password mismatch');
            return { success: false, error: 'Invalid username or password' };
        }
        
        console.log('Password match! Creating session...');
        
        // Create session
        const session = {
            username: username,
            isAdmin: userData.isAdmin || false,
            avatar: userData.avatar || '🙂',
            loginTime: Date.now(),
            expiresAt: Date.now() + SESSION_DURATION_MS
        };
        
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
        
        console.log(`User logged in: ${username}, isAdmin: ${session.isAdmin}`);
        
        return { 
            success: true, 
            user: {
                username: session.username,
                isAdmin: session.isAdmin,
                avatar: session.avatar
            }
        };
    } catch (error) {
        console.error('Login error:', error);
        return { success: false, error: 'Login failed. Please try again.' };
    }
}

/**
 * Register a new user
 * @param {string} username 
 * @param {string} password 
 * @param {string} confirmPassword 
 * @returns {Promise<{success: boolean, error?: string, user?: object}>}
 */
async function register(username, password, confirmPassword) {
    if (!username || !password || !confirmPassword) {
        return { success: false, error: 'All fields are required' };
    }
    
    username = username.trim();
    
    if (username.length < 2) {
        return { success: false, error: 'Username must be at least 2 characters' };
    }
    
    if (username.length > 24) {
        return { success: false, error: 'Username must be 24 characters or less' };
    }
    
    if (password.length < 6) {
        return { success: false, error: 'Password must be at least 6 characters' };
    }
    
    if (password !== confirmPassword) {
        return { success: false, error: 'Passwords do not match' };
    }
    
    // Check for reserved/admin usernames
    if (SUPER_ADMINS[username]) {
        return { success: false, error: 'This username is reserved' };
    }
    
    try {
        // Check if user already exists
        if (await userExists(username)) {
            return { success: false, error: 'Username already taken' };
        }
        
        const db = await waitForFirebase();
        const dbModule = await loadUserAuthDbModule();
        
        // Create user in Firebase
        const userRef = dbModule.ref(db, `users/${username}`);
        const userData = {
            password: hashPassword(password),
            createdAt: Date.now(),
            isAdmin: false,
            avatar: '🙂'
        };
        
        await dbModule.set(userRef, userData);
        
        // Create session
        const session = {
            username: username,
            isAdmin: false,
            avatar: '🙂',
            loginTime: Date.now(),
            expiresAt: Date.now() + SESSION_DURATION_MS
        };
        
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
        
        console.log(`User registered: ${username}`);
        
        return { 
            success: true, 
            user: {
                username: session.username,
                isAdmin: session.isAdmin,
                avatar: session.avatar
            }
        };
    } catch (error) {
        console.error('Registration error:', error);
        return { success: false, error: 'Registration failed. Please try again.' };
    }
}

/**
 * Logout - clear session
 */
function logout() {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    console.log('User logged out');
}

/**
 * Check if session is valid (exists and not expired)
 * @returns {{valid: boolean, user?: object, reason?: string}}
 */
function checkSession() {
    try {
        const sessionStr = localStorage.getItem(SESSION_STORAGE_KEY);
        
        if (!sessionStr) {
            return { valid: false, reason: 'no_session' };
        }
        
        const session = JSON.parse(sessionStr);
        
        if (!session.username || !session.expiresAt) {
            return { valid: false, reason: 'invalid_session' };
        }
        
        if (Date.now() > session.expiresAt) {
            localStorage.removeItem(SESSION_STORAGE_KEY);
            return { valid: false, reason: 'expired' };
        }
        
        return { 
            valid: true, 
            user: {
                username: session.username,
                isAdmin: session.isAdmin || false,
                avatar: session.avatar || '🙂'
            }
        };
    } catch (error) {
        console.error('Session check error:', error);
        return { valid: false, reason: 'error' };
    }
}

/**
 * Get current logged-in user
 * @returns {object|null}
 */
function getCurrentUser() {
    const sessionCheck = checkSession();
    
    if (!sessionCheck.valid) {
        return null;
    }
    
    return sessionCheck.user;
}

/**
 * Check if current user is admin
 * @returns {boolean}
 */
function isAdmin() {
    const user = getCurrentUser();
    return user ? user.isAdmin === true : false;
}

/**
 * Extend session (called on activity)
 */
function extendSession() {
    const sessionCheck = checkSession();
    
    if (sessionCheck.valid) {
        const sessionStr = localStorage.getItem(SESSION_STORAGE_KEY);
        const session = JSON.parse(sessionStr);
        session.expiresAt = Date.now() + SESSION_DURATION_MS;
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
}

/**
 * Update user avatar
 */
async function updateUserAvatar(username, avatar) {
    const db = await waitForFirebase();
    const dbModule = await loadUserAuthDbModule();
    
    const userRef = dbModule.ref(db, `users/${username}/avatar`);
    await dbModule.set(userRef, avatar);
    
    // Update session
    const sessionStr = localStorage.getItem(SESSION_STORAGE_KEY);
    if (sessionStr) {
        const session = JSON.parse(sessionStr);
        session.avatar = avatar;
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
}

/**
 * Delete a POI (admin function)
 */
async function adminDeletePoi(poiId) {
    if (!isAdmin()) {
        throw new Error('Unauthorized: Admin access required');
    }
    
    const db = await waitForFirebase();
    const dbModule = await loadUserAuthDbModule();
    
    const poiRef = dbModule.ref(db, `sessionPois/${poiId}`);
    await dbModule.remove(poiRef);
    
    console.log(`Admin deleted POI: ${poiId}`);
}

/**
 * Delete all POIs (admin function)
 */
async function adminDeleteAllPois() {
    if (!isAdmin()) {
        throw new Error('Unauthorized: Admin access required');
    }
    
    const db = await waitForFirebase();
    const dbModule = await loadUserAuthDbModule();
    
    const poisRef = dbModule.ref(db, 'sessionPois');
    await dbModule.remove(poisRef);
    
    console.log('Admin deleted all POIs');
}

/**
 * Get all POIs (for admin panel)
 */
async function getAllPois() {
    const db = await waitForFirebase();
    const dbModule = await loadUserAuthDbModule();
    
    const poisRef = dbModule.ref(db, 'sessionPois');
    const snapshot = await dbModule.get(poisRef);
    
    if (!snapshot.exists()) {
        return [];
    }
    
    const pois = [];
    snapshot.forEach((child) => {
        pois.push({
            id: child.key,
            ...child.val()
        });
    });
    
    return pois;
}

// Export to global scope
window.UserAuth = {
    login,
    register,
    logout,
    checkSession,
    getCurrentUser,
    isAdmin,
    extendSession,
    updateUserAvatar,
    adminDeletePoi,
    adminDeleteAllPois,
    getAllPois,
    seedSuperAdmins
};

