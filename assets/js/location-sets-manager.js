/**
 * Location Sets Manager
 * Handles saving, loading, and managing reusable location sets
 */

(function() {
    'use strict';
    
    /**
     * Load Firebase Database module
     */
    async function loadDatabaseModule() {
        if (window.firebaseDatabaseModule) {
            return window.firebaseDatabaseModule;
        }
        window.firebaseDatabaseModule = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js');
        return window.firebaseDatabaseModule;
    }
    
    /**
     * Get Firebase Database instance
     */
    async function getDb() {
        if (window.firebaseDb) {
            return window.firebaseDb;
        }
        
        let attempts = 0;
        while (!window.firebaseDb && attempts < 50) {
            await new Promise(resolve => setTimeout(resolve, 100));
            attempts++;
        }
        
        if (!window.firebaseDb) {
            throw new Error('Firebase Database not initialized');
        }
        
        return window.firebaseDb;
    }
    
    /**
     * Save a location set
     * @param {string} name - Name of the location set
     * @param {Object} locations - Object mapping location IDs to location data
     * @returns {Promise<string>} - Returns the set ID
     */
    async function saveLocationSet(name, locations) {
        if (!name || !name.trim()) {
            throw new Error('Location set name is required');
        }
        
        if (!locations || Object.keys(locations).length === 0) {
            throw new Error('At least one location is required');
        }
        
        const db = await getDb();
        const dbModule = await loadDatabaseModule();
        
        const setId = dbModule.push(dbModule.ref(db, 'locationSets')).key;
        
        const setData = {
            name: name.trim(),
            locations: locations,
            createdAt: Date.now(),
            locationCount: Object.keys(locations).length
        };
        
        await dbModule.set(dbModule.ref(db, `locationSets/${setId}`), setData);
        
        return setId;
    }
    
    /**
     * Get all location sets
     * @returns {Promise<Object>} - Object mapping set IDs to set data
     */
    async function getAllLocationSets() {
        try {
            const db = await getDb();
            const dbModule = await loadDatabaseModule();
            
            const locationSetsRef = dbModule.ref(db, 'locationSets');
            const snapshot = await dbModule.get(locationSetsRef);
            
            if (!snapshot.exists()) {
                return {};
            }
            
            return snapshot.val() || {};
        } catch (error) {
            throw new Error('Failed to load location sets: ' + error.message);
        }
    }
    
    /**
     * Get a specific location set
     * @param {string} setId - Location set ID
     * @returns {Promise<Object>} - Location set data
     */
    async function getLocationSet(setId) {
        if (!setId) {
            throw new Error('Location set ID is required');
        }
        
        const db = await getDb();
        const dbModule = await loadDatabaseModule();
        
        const snapshot = await dbModule.get(dbModule.ref(db, `locationSets/${setId}`));
        return snapshot.val();
    }
    
    /**
     * Delete a location set
     * @param {string} setId - Location set ID
     * @returns {Promise<void>}
     */
    async function deleteLocationSet(setId) {
        if (!setId) {
            throw new Error('Location set ID is required');
        }
        
        const db = await getDb();
        const dbModule = await loadDatabaseModule();
        
        await dbModule.remove(dbModule.ref(db, `locationSets/${setId}`));
    }
    
    /**
     * Get all available POIs for location set creation
     * @returns {Promise<Array>} - Array of location objects
     */
    async function getAllAvailablePois() {
        const db = await getDb();
        const dbModule = await loadDatabaseModule();
        
        const snapshot = await dbModule.get(dbModule.ref(db, 'sessionPois'));
        const pois = snapshot.val() || {};
        
        const locations = [];
        Object.entries(pois).forEach(([poiId, poiData]) => {
            if (poiData && poiData.lat && poiData.lng) {
                locations.push({
                    id: `poi_${poiId}`,
                    name: poiData.name || 'Unnamed Location',
                    address: poiData.address || null,
                    lat: poiData.lat,
                    lng: poiData.lng,
                    source: 'poi'
                });
            }
        });
        
        return locations;
    }
    
    // Public API
    window.LocationSetsManager = {
        saveLocationSet,
        getAllLocationSets,
        getLocationSet,
        deleteLocationSet,
        getAllAvailablePois
    };
    
})();
