// Firebase Realtime Database Module

let firebaseDatabaseModule = null;
let unsubscribeFunctions = [];

/**
 * Load Firebase Database module
 */
async function loadDatabaseModule() {
    if (!firebaseDatabaseModule) {
        firebaseDatabaseModule = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js');
    }
    return firebaseDatabaseModule;
}

/**
 * Resolve a Firebase Database instance, waiting if necessary
 */
async function resolveDatabaseInstance() {
    let db = window.FirebaseConfig.getFirebaseDb();

    if (db && typeof db.then === 'function') {
        db = await db;
    }

    if (!db) {
        let attempts = 0;
        while (!db && attempts < 50) {
            await new Promise(resolve => setTimeout(resolve, 100));
            db = window.firebaseDb;
            attempts++;
        }

        if (!db) {
            throw new Error('Firebase Database not initialized');
        }
    }

    return db;
}

/**
 * Write user location to Firebase Realtime Database
 * @param {string} userId - User ID (UID from Firebase Auth)
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @returns {Promise<void>}
 */
async function writeLocation(userId, lat, lng, metadata = {}) {
    const db = await resolveDatabaseInstance();
    
    if (!userId || typeof lat !== 'number' || typeof lng !== 'number') {
        throw new Error('Invalid parameters for writeLocation');
    }
    
    try {
        const dbModule = await loadDatabaseModule();
        const locationRef = dbModule.ref(db, `locations/${userId}`);
        const locationData = {
            lat: lat,
            lng: lng,
            timestamp: Date.now(),
            ready: typeof metadata.ready === 'boolean' ? metadata.ready : false,
            username: metadata.username || null,
            avatar: metadata.avatar || null
        };
        
        await dbModule.set(locationRef, locationData);
    } catch (error) {
        console.error('Error writing location:', error);
        throw error;
    }
}

/**
 * Listen for all users' locations
 * @param {Function} onUserAdded - Callback when a user is added
 * @param {Function} onUserChanged - Callback when a user's location changes
 * @param {Function} onUserRemoved - Callback when a user is removed
 * @returns {Promise<Array<Function>>} Promise that resolves to array of unsubscribe functions
 */
async function listenToAllUsers(onUserAdded, onUserChanged, onUserRemoved) {
    // Mirrors Firebase guidance on list listeners:
    // https://github.com/firebase/firebase-docs/blob/main/docs/flutter/database/lists-of-data.md
    const db = await resolveDatabaseInstance();
    
    try {
        const dbModule = await loadDatabaseModule();
        const locationsRef = dbModule.ref(db, 'locations');
        const unsubscribes = [];
        
        // Listen for new users
        if (onUserAdded) {
            const unsubscribeAdded = dbModule.onChildAdded(locationsRef, (snapshot) => {
                const userId = snapshot.key;
                const data = snapshot.val();
                if (data && userId) {
                    onUserAdded(userId, data);
                }
            });
            unsubscribes.push(unsubscribeAdded);
        }
        
        // Listen for location updates
        if (onUserChanged) {
            const unsubscribeChanged = dbModule.onChildChanged(locationsRef, (snapshot) => {
                const userId = snapshot.key;
                const data = snapshot.val();
                if (data && userId) {
                    onUserChanged(userId, data);
                }
            });
            unsubscribes.push(unsubscribeChanged);
        }
        
        // Listen for user removal
        if (onUserRemoved) {
            const unsubscribeRemoved = dbModule.onChildRemoved(locationsRef, (snapshot) => {
                const userId = snapshot.key;
                if (userId) {
                    onUserRemoved(userId);
                }
            });
            unsubscribes.push(unsubscribeRemoved);
        }
        
        unsubscribeFunctions.push(...unsubscribes);
        return unsubscribes;
    } catch (error) {
        console.error('Error setting up database listeners:', error);
        throw error;
    }
}

/**
 * Remove user's location from database (on disconnect)
 * @param {string} userId - User ID
 * @returns {Promise<void>}
 */
async function removeUserLocation(userId) {
    const db = await resolveDatabaseInstance();
    
    try {
        const dbModule = await loadDatabaseModule();
        const locationRef = dbModule.ref(db, `locations/${userId}`);
        await dbModule.remove(locationRef);
    } catch (error) {
        console.error('Error removing user location:', error);
        throw error;
    }
}

/**
 * Update user's ready status without touching their coordinates
 * @param {string} userId
 * @param {boolean} isReady
 * @returns {Promise<void>}
 */
async function updateUserReadyStatus(userId, isReady) {
    const db = await resolveDatabaseInstance();
    
    try {
        const dbModule = await loadDatabaseModule();
        const locationRef = dbModule.ref(db, `locations/${userId}`);
        await dbModule.update(locationRef, {
            ready: !!isReady,
            readyUpdatedAt: Date.now()
        });
    } catch (error) {
        console.error('Error updating ready status:', error);
        throw error;
    }
}

/**
 * Clean up all database listeners
 */
function cleanupDatabaseListeners() {
    unsubscribeFunctions.forEach(unsubscribe => {
        if (typeof unsubscribe === 'function') {
            unsubscribe();
        }
    });
    unsubscribeFunctions = [];
}

/**
 * Write a session-scoped POI entry
 */
async function writeSessionPoi(userId, poiId, poiData) {
    if (!userId || !poiId || !poiData) {
        throw new Error('Invalid parameters for writeSessionPoi');
    }

    const db = await resolveDatabaseInstance();

    try {
        const dbModule = await loadDatabaseModule();
        const poiRef = dbModule.ref(db, `sessionPois/${poiId}`);
        await dbModule.set(poiRef, poiData);
    } catch (error) {
        console.error('Error writing session POI:', error);
        throw error;
    }
}

/**
 * Remove a specific POI entry
 */
async function removeSessionPoi(poiId) {
    if (!poiId) {
        return;
    }

    const db = await resolveDatabaseInstance();

    try {
        const dbModule = await loadDatabaseModule();
        const poiRef = dbModule.ref(db, `sessionPois/${poiId}`);
        await dbModule.remove(poiRef);
    } catch (error) {
        console.error('Error removing session POI:', error);
        throw error;
    }
}

/**
 * Remove all POIs created by a user (used when they disconnect)
 */
async function removeSessionPoisByCreator(userId) {
    if (!userId) {
        return;
    }

    const db = await resolveDatabaseInstance();

    try {
        const dbModule = await loadDatabaseModule();
        const poisRef = dbModule.ref(db, 'sessionPois');
        const snapshot = await dbModule.get(poisRef);
        if (!snapshot || !snapshot.exists()) {
            return;
        }

        const updates = {};
        snapshot.forEach((child) => {
            const poi = child.val();
            if (poi && poi.creatorId === userId) {
                updates[child.key] = null;
            }
        });

        if (Object.keys(updates).length > 0) {
            await dbModule.update(poisRef, updates);
        }
    } catch (error) {
        console.error('Error removing creator POIs:', error);
        throw error;
    }
}

/**
 * Listen to session POIs for realtime updates
 */
async function listenToSessionPois(onPoiAdded, onPoiChanged, onPoiRemoved) {
    const db = await resolveDatabaseInstance();

    try {
        const dbModule = await loadDatabaseModule();
        const poisRef = dbModule.ref(db, 'sessionPois');
        const unsubscribes = [];

        if (onPoiAdded) {
            const unsubAdded = dbModule.onChildAdded(poisRef, (snapshot) => {
                if (!snapshot.exists()) return;
                const poiId = snapshot.key;
                const value = snapshot.val();
                if (poiId && value) {
                    onPoiAdded(poiId, value);
                }
            });
            unsubscribes.push(unsubAdded);
        }

        if (onPoiChanged) {
            const unsubChanged = dbModule.onChildChanged(poisRef, (snapshot) => {
                if (!snapshot.exists()) return;
                const poiId = snapshot.key;
                const value = snapshot.val();
                if (poiId && value) {
                    onPoiChanged(poiId, value);
                }
            });
            unsubscribes.push(unsubChanged);
        }

        if (onPoiRemoved) {
            const unsubRemoved = dbModule.onChildRemoved(poisRef, (snapshot) => {
                const poiId = snapshot.key;
                if (poiId) {
                    onPoiRemoved(poiId);
                }
            });
            unsubscribes.push(unsubRemoved);
        }

        unsubscribeFunctions.push(...unsubscribes);
        return unsubscribes;
    } catch (error) {
        console.error('Error listening to session POIs:', error);
        throw error;
    }
}

// Export to global scope
window.Database = {
    writeLocation,
    listenToAllUsers,
    removeUserLocation,
    cleanupDatabaseListeners,
    updateUserReadyStatus,
    writeSessionPoi,
    removeSessionPoi,
    removeSessionPoisByCreator,
    listenToSessionPois
};

