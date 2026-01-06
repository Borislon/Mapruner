// Jokers System - Special abilities that cost points
// Provides strategic advantages to players during the game

const JOKER_DEFINITIONS = {
    REVEAL_LANDMARK: {
        id: 'REVEAL_LANDMARK',
        name: 'Reveal Landmark',
        description: 'Reveals one random hidden landmark to all Seekers',
        cost: 50,
        availableTo: ['seekers'],
        icon: '🗺️',
        cooldown: 0 // No cooldown
    },
    
    DISTANCE_HINT: {
        id: 'DISTANCE_HINT',
        name: 'Distance Hint',
        description: 'Shows exact distance to the nearest active Hider',
        cost: 25,
        availableTo: ['seekers'],
        icon: '📏',
        cooldown: 60000 // 1 minute cooldown
    },
    
    INTERSECTION_ZONE: {
        id: 'INTERSECTION_ZONE',
        name: 'Intersection Zone',
        description: 'Shows a circular area where multiple Hiders might be located',
        cost: 100,
        availableTo: ['seekers'],
        icon: '🎯',
        cooldown: 180000 // 3 minute cooldown
    },
    
    DECOY_PING: {
        id: 'DECOY_PING',
        name: 'Decoy Ping',
        description: 'Creates a fake location blip on Seeker maps for 30 seconds',
        cost: 50,
        availableTo: ['hiders'],
        icon: '👻',
        cooldown: 120000 // 2 minute cooldown
    },
    
    SPEED_BOOST: {
        id: 'SPEED_BOOST',
        name: 'Speed Boost',
        description: 'Your marker updates faster for 2 minutes (teammates can track you better)',
        cost: 25,
        availableTo: ['hiders', 'seekers'],
        icon: '⚡',
        cooldown: 300000 // 5 minute cooldown
    }
};

// Track cooldowns per player
const playerCooldowns = new Map(); // username -> { jokerId: lastUsedTimestamp }

/**
 * JokerSystem class
 * Manages joker usage and effects
 */
class JokerSystem {
    constructor(gameId) {
        this.gameId = gameId;
    }
    
    /**
     * Get all available jokers for a player
     * @param {string} username - Player username
     * @param {string} team - Player's team
     * @returns {Array} Available jokers with affordability info
     */
    async getAvailableJokers(username, team) {
        const game = await window.GameManager.getGame(this.gameId);
        const player = game?.players?.[username];
        
        if (!player) {
            return [];
        }
        
        const jokers = Object.values(JOKER_DEFINITIONS)
            .filter(joker => joker.availableTo.includes(team))
            .map(joker => ({
                ...joker,
                canAfford: player.points >= joker.cost,
                currentPoints: player.points,
                isOnCooldown: this.isOnCooldown(username, joker.id),
                cooldownRemaining: this.getCooldownRemaining(username, joker.id)
            }));
        
        return jokers;
    }
    
    /**
     * Check if a joker is on cooldown for a player
     * @param {string} username - Player username
     * @param {string} jokerId - Joker ID
     * @returns {boolean}
     */
    isOnCooldown(username, jokerId) {
        const cooldownRemaining = this.getCooldownRemaining(username, jokerId);
        return cooldownRemaining > 0;
    }
    
    /**
     * Get remaining cooldown time in milliseconds
     * @param {string} username - Player username
     * @param {string} jokerId - Joker ID
     * @returns {number} Milliseconds remaining
     */
    getCooldownRemaining(username, jokerId) {
        const joker = JOKER_DEFINITIONS[jokerId];
        if (!joker || joker.cooldown === 0) {
            return 0;
        }
        
        const userCooldowns = playerCooldowns.get(username);
        if (!userCooldowns || !userCooldowns[jokerId]) {
            return 0;
        }
        
        const elapsed = Date.now() - userCooldowns[jokerId];
        return Math.max(0, joker.cooldown - elapsed);
    }
    
    /**
     * Set cooldown for a joker
     * @param {string} username - Player username
     * @param {string} jokerId - Joker ID
     */
    setCooldown(username, jokerId) {
        let userCooldowns = playerCooldowns.get(username);
        if (!userCooldowns) {
            userCooldowns = {};
            playerCooldowns.set(username, userCooldowns);
        }
        userCooldowns[jokerId] = Date.now();
    }
    
    /**
     * Use a joker
     * @param {string} username - Player using the joker
     * @param {string} jokerId - Joker to use
     * @returns {Promise<object>} Result of joker use
     */
    async useJoker(username, jokerId) {
        const joker = JOKER_DEFINITIONS[jokerId];
        
        if (!joker) {
            return { success: false, error: 'Unknown joker' };
        }
        
        const game = await window.GameManager.getGame(this.gameId);
        const player = game?.players?.[username];
        
        if (!player) {
            return { success: false, error: 'Player not found' };
        }
        
        // Check team eligibility
        if (!joker.availableTo.includes(player.team)) {
            return { success: false, error: 'Your team cannot use this joker' };
        }
        
        // Check cooldown
        if (this.isOnCooldown(username, jokerId)) {
            const remaining = Math.ceil(this.getCooldownRemaining(username, jokerId) / 1000);
            return { success: false, error: `Joker on cooldown. ${remaining}s remaining.` };
        }
        
        // Check points
        if (player.points < joker.cost) {
            return { success: false, error: `Not enough points. Need ${joker.cost}, have ${player.points}` };
        }
        
        // Deduct points
        await window.PointsSystem.deductJokerCost(this.gameId, username, jokerId);
        
        // Set cooldown
        this.setCooldown(username, jokerId);
        
        // Execute joker effect
        let result;
        switch (jokerId) {
            case 'REVEAL_LANDMARK':
                result = await this.executeRevealLandmark(game, player);
                break;
            case 'DISTANCE_HINT':
                result = await this.executeDistanceHint(game, player);
                break;
            case 'INTERSECTION_ZONE':
                result = await this.executeIntersectionZone(game, player);
                break;
            case 'DECOY_PING':
                result = await this.executeDecoyPing(game, player);
                break;
            case 'SPEED_BOOST':
                result = await this.executeSpeedBoost(game, player);
                break;
            default:
                result = { success: false, error: 'Joker not implemented' };
        }
        
        // Track joker usage
        if (result.success) {
            await window.GameManager.updatePlayer(this.gameId, username, {
                jokersUsed: (player.jokersUsed || 0) + 1
            });
            
            // Log event
            await window.GameManager.logGameEvent(this.gameId, 'joker_used', {
                username,
                jokerId,
                jokerName: joker.name,
                result: result.message
            });
            
            // Send chat message to team
            await window.GameManager.sendChatMessage(
                this.gameId,
                'system',
                `${joker.icon} ${username} used ${joker.name}!`,
                player.team,
                'joker_used'
            );
        }
        
        return result;
    }
    
    /**
     * Execute Reveal Landmark joker
     */
    async executeRevealLandmark(game, player) {
        const result = await window.Visibility.revealLandmarkToSeekers(this.gameId);
        
        if (!result.success) {
            return result;
        }
        
        return {
            success: true,
            message: `Revealed: ${result.landmark.name}`,
            data: {
                landmarkId: result.landmark.id,
                landmarkName: result.landmark.name
            }
        };
    }
    
    /**
     * Execute Distance Hint joker
     */
    async executeDistanceHint(game, player) {
        const foundMechanic = window.Found.createMechanic(this.gameId);
        const distances = await foundMechanic.getNearestHiderDistances(player.username, 1);
        
        if (distances.length === 0) {
            return { success: false, error: 'No active Hiders found' };
        }
        
        const nearest = distances[0];
        
        return {
            success: true,
            message: `Nearest Hider is ${nearest.formatted} away`,
            data: {
                distance: nearest.distance,
                formatted: nearest.formatted
            }
        };
    }
    
    /**
     * Execute Intersection Zone joker
     */
    async executeIntersectionZone(game, player) {
        const foundMechanic = window.Found.createMechanic(this.gameId);
        
        // Get all active hiders' locations
        const hiders = Object.values(game.players || {})
            .filter(p => p.team === 'hiders' && !p.isEliminated);
        
        if (hiders.length < 2) {
            return { success: false, error: 'Need at least 2 active Hiders for intersection zone' };
        }
        
        const locations = [];
        for (const hider of hiders) {
            const loc = await foundMechanic.getPlayerLocation(hider.odeid);
            if (loc) {
                locations.push(loc);
            }
        }
        
        if (locations.length < 2) {
            return { success: false, error: 'Could not get enough Hider locations' };
        }
        
        // Calculate centroid
        const center = {
            lat: locations.reduce((sum, l) => sum + l.lat, 0) / locations.length,
            lng: locations.reduce((sum, l) => sum + l.lng, 0) / locations.length
        };
        
        // Add some randomness to not be too accurate (jitter 100-200m)
        const jitterLat = (Math.random() - 0.5) * 0.003; // ~150m
        const jitterLng = (Math.random() - 0.5) * 0.003;
        center.lat += jitterLat;
        center.lng += jitterLng;
        
        // Calculate radius (distance to furthest hider + buffer)
        let maxDist = 0;
        for (const loc of locations) {
            const dist = foundMechanic.calculateDistance(
                center.lat, center.lng,
                loc.lat, loc.lng
            );
            maxDist = Math.max(maxDist, dist);
        }
        
        const radius = Math.min(500, maxDist + 100 + Math.random() * 100); // 100-500m radius
        
        return {
            success: true,
            message: `Zone revealed: ${Math.round(radius)}m radius`,
            data: {
                center,
                radius: Math.round(radius)
            }
        };
    }
    
    /**
     * Execute Decoy Ping joker
     */
    async executeDecoyPing(game, player) {
        const foundMechanic = window.Found.createMechanic(this.gameId);
        const playerLoc = await foundMechanic.getPlayerLocation(player.odeid);
        
        if (!playerLoc) {
            return { success: false, error: 'Could not get your location' };
        }
        
        // Create decoy at random offset from player (200-500m away)
        const angle = Math.random() * 2 * Math.PI;
        const distance = 200 + Math.random() * 300; // 200-500m
        
        // Convert to lat/lng offset
        const metersPerDegreeLat = 111000;
        const metersPerDegreeLng = 111000 * Math.cos(playerLoc.lat * Math.PI / 180);
        
        const decoyLat = playerLoc.lat + (Math.sin(angle) * distance / metersPerDegreeLat);
        const decoyLng = playerLoc.lng + (Math.cos(angle) * distance / metersPerDegreeLng);
        
        return {
            success: true,
            message: 'Decoy ping created for 30 seconds!',
            data: {
                decoyLocation: { lat: decoyLat, lng: decoyLng },
                duration: 30000, // 30 seconds
                createdAt: Date.now()
            }
        };
    }
    
    /**
     * Execute Speed Boost joker
     */
    async executeSpeedBoost(game, player) {
        return {
            success: true,
            message: 'Speed boost active for 2 minutes!',
            data: {
                duration: 120000, // 2 minutes
                startedAt: Date.now()
            }
        };
    }
    
    /**
     * Format cooldown time for display
     * @param {number} ms - Milliseconds
     * @returns {string} Formatted time
     */
    formatCooldown(ms) {
        if (ms <= 0) return 'Ready';
        
        const seconds = Math.ceil(ms / 1000);
        if (seconds < 60) return `${seconds}s`;
        
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes}m ${remainingSeconds}s`;
    }
}

/**
 * Create a JokerSystem instance
 * @param {string} gameId - Game code
 * @returns {JokerSystem}
 */
function createJokerSystem(gameId) {
    return new JokerSystem(gameId);
}

/**
 * Get joker definition by ID
 * @param {string} jokerId - Joker ID
 * @returns {object|null} Joker definition
 */
function getJokerDefinition(jokerId) {
    return JOKER_DEFINITIONS[jokerId] || null;
}

/**
 * Get all joker definitions
 * @returns {object} All joker definitions
 */
function getAllJokerDefinitions() {
    return { ...JOKER_DEFINITIONS };
}

// Export to global scope
window.JokerSystem = JokerSystem;
window.Jokers = {
    createSystem: createJokerSystem,
    getDefinition: getJokerDefinition,
    getAllDefinitions: getAllJokerDefinitions,
    DEFINITIONS: JOKER_DEFINITIONS
};

console.log('JokerSystem module loaded');

