// Firebase Authentication Helper Module
// This module provides anonymous Firebase auth for database access
// Actual user authentication is handled by user-auth.js

let firebaseAuthModule = null;

/**
 * Load Firebase Auth module
 */
async function loadAuthModule() {
    if (!firebaseAuthModule) {
        firebaseAuthModule = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js');
    }
    return firebaseAuthModule;
}

/**
 * Sign in anonymously using Firebase Auth
 * This is used only for Firebase database access, not user identity
 * @returns {Promise<Object>} User credential object
 */
async function signInAnonymously() {
    let auth = window.firebaseAuth;
    
    if (!auth) {
        // Wait for Firebase to be ready
        let attempts = 0;
        while (!auth && attempts < 50) {
            await new Promise(resolve => setTimeout(resolve, 100));
            auth = window.firebaseAuth;
            attempts++;
        }
        
        if (!auth) {
            throw new Error('Firebase Auth not initialized');
        }
    }
    
    try {
        const authModule = await loadAuthModule();
        const userCredential = await authModule.signInAnonymously(auth);
        console.log('Firebase anonymous auth successful for database access');
        return userCredential.user;
    } catch (error) {
        console.error('Firebase anonymous sign-in error:', error);
        throw error;
    }
}

/**
 * Get current Firebase authenticated user (for database access)
 * @returns {Object|null} Current user or null if not authenticated
 */
function getCurrentUser() {
    return window.firebaseAuth ? window.firebaseAuth.currentUser : null;
}

// Export to global scope
window.Auth = {
    signInAnonymously,
    loadAuthModule,
    getCurrentUser
};
