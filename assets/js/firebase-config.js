// Firebase Configuration Module

/**
 * Initialize Firebase services
 * This module provides access to Firebase Auth and Database instances
 */

let firebaseApp = null;
let firebaseAuth = null;
let firebaseDb = null;

/**
 * Initialize Firebase app and services
 * @param {Object} config - Firebase configuration object
 */
function initializeFirebase(config) {
    if (!config || !config.firebase) {
        throw new Error('Firebase configuration is required');
    }
    
    // Firebase is loaded via ES modules in index.html
    // This module just provides access to the instances
    if (window.firebaseAuth && window.firebaseDb) {
        firebaseAuth = window.firebaseAuth;
        firebaseDb = window.firebaseDb;
        return { auth: firebaseAuth, db: firebaseDb };
    }
    
    throw new Error('Firebase not initialized. Make sure Firebase SDK is loaded.');
}

/**
 * Get Firebase Auth instance
 * @returns {Object} Firebase Auth instance
 */
function getFirebaseAuth() {
    // Wait for Firebase to be ready
    if (!window.firebaseAuth) {
        // Wait a bit and try again
        let attempts = 0;
        const maxAttempts = 20;
        return new Promise((resolve, reject) => {
            const checkAuth = setInterval(() => {
                attempts++;
                if (window.firebaseAuth) {
                    clearInterval(checkAuth);
                    firebaseAuth = window.firebaseAuth;
                    resolve(firebaseAuth);
                } else if (attempts >= maxAttempts) {
                    clearInterval(checkAuth);
                    reject(new Error('Firebase Auth not initialized'));
                }
            }, 100);
        });
    }
    
    if (!firebaseAuth && window.firebaseAuth) {
        firebaseAuth = window.firebaseAuth;
    }
    return firebaseAuth;
}

/**
 * Get Firebase Database instance
 * @returns {Object} Firebase Database instance
 */
function getFirebaseDb() {
    // Wait for Firebase to be ready
    if (!window.firebaseDb) {
        // Wait a bit and try again
        let attempts = 0;
        const maxAttempts = 20;
        return new Promise((resolve, reject) => {
            const checkDb = setInterval(() => {
                attempts++;
                if (window.firebaseDb) {
                    clearInterval(checkDb);
                    firebaseDb = window.firebaseDb;
                    resolve(firebaseDb);
                } else if (attempts >= maxAttempts) {
                    clearInterval(checkDb);
                    reject(new Error('Firebase Database not initialized'));
                }
            }, 100);
        });
    }
    
    if (!firebaseDb && window.firebaseDb) {
        firebaseDb = window.firebaseDb;
    }
    return firebaseDb;
}

// Export to global scope
window.FirebaseConfig = {
    initializeFirebase,
    getFirebaseAuth,
    getFirebaseDb
};

