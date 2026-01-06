// Found Mechanic - Player detection and elimination system
// Handles the "Found" button logic with 7m proximity check

const FOUND_DISTANCE_THRESHOLD = 7; // meters
const LANDMARK_VISIT_THRESHOLD = 15; // meters - distance to mark landmark as visited

/**
 * FoundMechanic class
 * Handles the player detection system
 */
class FoundMechanic {
    constructor(gameId) {
        this.gameId = gameId;
    }
    
    /**
     * Attempt to mark a hider as found
     * Validates distance and eliminates the hider if within range
     * @param {string} seekerUsername - Seeker making the attempt
     * @param {string} targetHiderUsername - Hider being targeted
     * @returns {Promise<object>} Result of the attempt
     */
    async attemptFound(seekerUsername, targetHiderUsername) {
        const game = await window.GameManager.getGame(this.gameId);
        
        if (!game) {
            return { success: false, error: 'Game not found' };
        }
        
        if (game.status !== 'in_progress') {
            return { success: false, error: 'Game is not in progress' };
        }
        
        const seeker = game.players?.[seekerUsername];
        const hider = game.players?.[targetHiderUsername];
        
        // Validation
        if (!seeker) {
            return { success: false, error: 'Seeker not found in game' };
        }
        
        if (!hider) {
            return { success: false, error: 'Target player not found in game' };
        }
        
        if (seeker.team !== 'seekers') {
            return { success: false, error: 'Only Seekers can find players' };
        }
        
        if (hider.team !== 'hiders') {
            return { success: false, error: 'Can only find Hiders' };
        }
        
        if (hider.isEliminated) {
            return { success: false, error: 'This player is already eliminated' };
        }
        
        // Get real-time locations from Firebase
        const seekerLoc = await this.getPlayerLocation(seeker.odeid);
        const hiderLoc = await this.getPlayerLocation(hider.odeid);
        
        if (!seekerLoc) {
            return { success: false, error: 'Could not get your location. Make sure tracking is enabled.' };
        }
        
        if (!hiderLoc) {
            return { success: false, error: 'Could not get target location. They may have stopped tracking.' };
        }
        
        // Calculate distance
        const distance = this.calculateDistance(
            seekerLoc.lat, seekerLoc.lng,
            hiderLoc.lat, hiderLoc.lng
        );
        
        if (distance > FOUND_DISTANCE_THRESHOLD) {
            return {
                success: false,
                error: `Too far! You are ${Math.round(distance)}m away. Must be within ${FOUND_DISTANCE_THRESHOLD}m to confirm a find.`,
                distance: Math.round(distance)
            };
        }
        
        // SUCCESS - Eliminate the hider
        await this.eliminateHider(hider, seeker, distance);
        
        return {
            success: true,
            message: `${hider.username} has been found!`,
            distance: Math.round(distance),
            hider: hider.username,
            seeker: seeker.username
        };
    }
    
    /**
     * Eliminate a hider from the game
     * @param {object} hider - Hider player object
     * @param {object} seeker - Seeker who found them
     * @param {number} distance - Distance at which they were found
     */
    async eliminateHider(hider, seeker, distance) {
        // Update hider status
        await window.GameManager.updatePlayer(this.gameId, hider.username, {
            isEliminated: true,
            eliminatedBy: seeker.username,
            eliminatedAt: Date.now()
        });
        
        // Award points to seeker
        if (window.PointsSystem) {
            await window.PointsSystem.awardPoints(
                this.gameId,
                seeker.username,
                'FIND_HIDER',
                { foundPlayer: hider.username }
            );
        }
        
        // Log game event
        await window.GameManager.logGameEvent(this.gameId, 'player_found', {
            hider: hider.username,
            seeker: seeker.username,
            distance: Math.round(distance),
            timestamp: Date.now()
        });
        
        // Send system chat message
        await window.GameManager.sendChatMessage(
            this.gameId,
            'system',
            `🎯 ${seeker.username} found ${hider.username}!`,
            'all',
            'found'
        );
        
        // Check win conditions
        await this.checkWinConditions();
    }
    
    /**
     * Get player's current location from Firebase
     * @param {string} odeid - Player's Firebase UID
     * @returns {Promise<object|null>} Location object or null
     */
    async getPlayerLocation(odeid) {
        try {
            const firebaseDb = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js');
            const db = window.firebaseDb;
            
            if (!db) {
                return null;
            }
            
            const locationRef = firebaseDb.ref(db, `locations/${odeid}`);
            const snapshot = await firebaseDb.get(locationRef);
            
            if (!snapshot.exists()) {
                return null;
            }
            
            const data = snapshot.val();
            return {
                lat: data.lat,
                lng: data.lng,
                timestamp: data.timestamp
            };
        } catch (error) {
            console.error('Error getting player location:', error);
            return null;
        }
    }
    
    /**
     * Calculate distance between two coordinates using Haversine formula
     * @param {number} lat1 - First latitude
     * @param {number} lng1 - First longitude
     * @param {number} lat2 - Second latitude
     * @param {number} lng2 - Second longitude
     * @returns {number} Distance in meters
     */
    calculateDistance(lat1, lng1, lat2, lng2) {
        // Use the existing distance calculator if available
        if (window.DistanceCalculator?.haversineDistance) {
            return window.DistanceCalculator.haversineDistance(lat1, lng1, lat2, lng2);
        }
        
        // Fallback implementation
        const R = 6371000; // Earth's radius in meters
        const dLat = this.toRad(lat2 - lat1);
        const dLng = this.toRad(lng2 - lng1);
        
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                  Math.cos(this.toRad(lat1)) * Math.cos(this.toRad(lat2)) *
                  Math.sin(dLng / 2) * Math.sin(dLng / 2);
        
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        
        return R * c;
    }
    
    /**
     * Convert degrees to radians
     * @param {number} degrees
     * @returns {number} Radians
     */
    toRad(degrees) {
        return degrees * (Math.PI / 180);
    }
    
    /**
     * Check win conditions after a hider is eliminated
     */
    async checkWinConditions() {
        if (window.WinConditions) {
            await window.WinConditions.checkAndEndGame(this.gameId);
        }
    }
    
    /**
     * Check if a hider can mark a landmark as visited (within range)
     * @param {string} hiderUsername - Hider username
     * @param {object} landmark - Landmark to check
     * @returns {Promise<object>} Result with canVisit and distance
     */
    async checkLandmarkVisitRange(hiderUsername, landmark) {
        const game = await window.GameManager.getGame(this.gameId);
        const player = game?.players?.[hiderUsername];
        
        if (!player) {
            return { canVisit: false, error: 'Player not found' };
        }
        
        if (player.team !== 'hiders') {
            return { canVisit: false, error: 'Only Hiders can visit landmarks' };
        }
        
        if (player.isEliminated) {
            return { canVisit: false, error: 'You have been eliminated' };
        }
        
        // Get player location
        const playerLoc = await this.getPlayerLocation(player.odeid);
        
        if (!playerLoc) {
            return { canVisit: false, error: 'Could not get your location' };
        }
        
        // Calculate distance to landmark
        const distance = this.calculateDistance(
            playerLoc.lat, playerLoc.lng,
            landmark.lat, landmark.lng
        );
        
        if (distance > LANDMARK_VISIT_THRESHOLD) {
            return {
                canVisit: false,
                distance: Math.round(distance),
                error: `Too far! You are ${Math.round(distance)}m away. Must be within ${LANDMARK_VISIT_THRESHOLD}m.`
            };
        }
        
        return {
            canVisit: true,
            distance: Math.round(distance)
        };
    }
    
    /**
     * Mark a landmark as visited by a hider
     * @param {string} hiderUsername - Hider username
     * @param {string} landmarkId - Landmark ID
     * @returns {Promise<object>} Result
     */
    async visitLandmark(hiderUsername, landmarkId) {
        const game = await window.GameManager.getGame(this.gameId);
        const landmark = game?.landmarks?.[landmarkId];
        
        if (!landmark) {
            return { success: false, error: 'Landmark not found' };
        }
        
        // Check range
        const rangeCheck = await this.checkLandmarkVisitRange(hiderUsername, landmark);
        
        if (!rangeCheck.canVisit) {
            return { success: false, error: rangeCheck.error, distance: rangeCheck.distance };
        }
        
        // Mark as visited
        await window.GameManager.visitLandmark(this.gameId, landmarkId, hiderUsername);
        
        // Award points
        if (window.PointsSystem) {
            await window.PointsSystem.awardPoints(
                this.gameId,
                hiderUsername,
                'VISIT_LANDMARK',
                { landmarkName: landmark.name }
            );
        }
        
        // Send team chat message
        await window.GameManager.sendChatMessage(
            this.gameId,
            'system',
            `📍 ${hiderUsername} visited ${landmark.name}!`,
            'hiders',
            'landmark_complete'
        );
        
        // Check win conditions
        await this.checkWinConditions();
        
        return {
            success: true,
            message: `Visited ${landmark.name}!`,
            landmark: landmark.name,
            distance: rangeCheck.distance
        };
    }
    
    /**
     * Get distance from player to a specific landmark
     * @param {string} username - Player username
     * @param {string} landmarkId - Landmark ID
     * @returns {Promise<object>} Distance info
     */
    async getDistanceToLandmark(username, landmarkId) {
        const game = await window.GameManager.getGame(this.gameId);
        const player = game?.players?.[username];
        const landmark = game?.landmarks?.[landmarkId];
        
        if (!player || !landmark) {
            return { success: false, error: 'Player or landmark not found' };
        }
        
        const playerLoc = await this.getPlayerLocation(player.odeid);
        
        if (!playerLoc) {
            return { success: false, error: 'Could not get location' };
        }
        
        const distance = this.calculateDistance(
            playerLoc.lat, playerLoc.lng,
            landmark.lat, landmark.lng
        );
        
        return {
            success: true,
            distance: Math.round(distance),
            formatted: this.formatDistance(distance)
        };
    }
    
    /**
     * Get distances to all visible landmarks
     * @param {string} username - Player username
     * @param {VisibilityController} visibilityController - Visibility controller
     * @returns {Promise<Array>} Array of landmarks with distances
     */
    async getDistancesToVisibleLandmarks(username, visibilityController) {
        const game = await window.GameManager.getGame(this.gameId);
        const player = game?.players?.[username];
        
        if (!player) {
            return [];
        }
        
        const playerLoc = await this.getPlayerLocation(player.odeid);
        
        if (!playerLoc) {
            return [];
        }
        
        const visibleLandmarks = visibilityController.getVisibleLandmarks();
        
        return visibleLandmarks.map(landmark => {
            const distance = this.calculateDistance(
                playerLoc.lat, playerLoc.lng,
                landmark.lat, landmark.lng
            );
            
            return {
                ...landmark,
                distance: Math.round(distance),
                formattedDistance: this.formatDistance(distance)
            };
        }).sort((a, b) => a.distance - b.distance);
    }
    
    /**
     * Format distance for display
     * @param {number} meters - Distance in meters
     * @returns {string} Formatted distance
     */
    formatDistance(meters) {
        if (meters < 1000) {
            return `${Math.round(meters)}m`;
        }
        return `${(meters / 1000).toFixed(1)}km`;
    }
    
    /**
     * Get distances to nearest hiders (for Seekers, anonymized)
     * @param {string} seekerUsername - Seeker username
     * @param {number} count - Number of nearest to return (default 3)
     * @returns {Promise<Array>} Distances without revealing identity
     */
    async getNearestHiderDistances(seekerUsername, count = 3) {
        const game = await window.GameManager.getGame(this.gameId);
        const seeker = game?.players?.[seekerUsername];
        
        if (!seeker || seeker.team !== 'seekers') {
            return [];
        }
        
        const seekerLoc = await this.getPlayerLocation(seeker.odeid);
        
        if (!seekerLoc) {
            return [];
        }
        
        // Get all active hiders
        const hiders = Object.values(game.players || {})
            .filter(p => p.team === 'hiders' && !p.isEliminated);
        
        // Calculate distances (anonymized - no names)
        const distances = [];
        
        for (const hider of hiders) {
            const hiderLoc = await this.getPlayerLocation(hider.odeid);
            
            if (hiderLoc) {
                const distance = this.calculateDistance(
                    seekerLoc.lat, seekerLoc.lng,
                    hiderLoc.lat, hiderLoc.lng
                );
                distances.push(Math.round(distance));
            }
        }
        
        // Sort and return top N (no identities)
        return distances
            .sort((a, b) => a - b)
            .slice(0, count)
            .map((d, i) => ({
                label: `Hider ${i + 1}`,
                distance: d,
                formatted: this.formatDistance(d)
            }));
    }
}

/**
 * Create a new FoundMechanic instance
 * @param {string} gameId - Game code
 * @returns {FoundMechanic}
 */
function createFoundMechanic(gameId) {
    return new FoundMechanic(gameId);
}

// Export to global scope
window.FoundMechanic = FoundMechanic;
window.Found = {
    createMechanic: createFoundMechanic,
    FOUND_DISTANCE_THRESHOLD,
    LANDMARK_VISIT_THRESHOLD
};

console.log('FoundMechanic module loaded');

