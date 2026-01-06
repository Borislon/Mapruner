// Visibility Controller - Controls what each player can see based on team
// Implements the visibility rules for Hiders and Seekers

const VisibilityTeamType = {
    HIDERS: 'hiders',
    SEEKERS: 'seekers'
};

/**
 * VisibilityController class
 * Determines what a player can see based on their team and game settings
 */
class VisibilityController {
    /**
     * @param {object} game - Current game state
     * @param {object} currentPlayer - The player viewing the game
     */
    constructor(game, currentPlayer) {
        this.game = game;
        this.player = currentPlayer;
    }
    
    /**
     * Update the game state (call this when game updates)
     * @param {object} game - New game state
     */
    updateGame(game) {
        this.game = game;
    }
    
    /**
     * Update the current player (if their data changes)
     * @param {object} player - New player data
     */
    updatePlayer(player) {
        this.player = player;
    }
    
    /**
     * Get all players that this player can see on the map
     * Rules:
     * - Always see yourself
     * - See teammates
     * - Cannot see opponents
     * @returns {Array} Visible players
     */
    getVisiblePlayers() {
        if (!this.game?.players || !this.player) {
            return [];
        }
        
        const allPlayers = Object.values(this.game.players);
        
        return allPlayers.filter(p => {
            // Always see yourself
            if (p.username === this.player.username) {
                return true;
            }
            
            // See teammates
            if (p.team === this.player.team) {
                return true;
            }
            
            // Cannot see opponents
            return false;
        });
    }
    
    /**
     * Check if a specific player is visible
     * @param {string} targetUsername - Username to check
     * @returns {boolean}
     */
    canSeePlayer(targetUsername) {
        const visiblePlayers = this.getVisiblePlayers();
        return visiblePlayers.some(p => p.username === targetUsername);
    }
    
    /**
     * Get all landmarks that this player can see
     * Rules:
     * - Hiders: See only their assigned landmarks
     * - Seekers: See landmarks marked as visibleToSeekers (based on initial setting + jokers)
     * @returns {Array} Visible landmarks
     */
    getVisibleLandmarks() {
        if (!this.game?.landmarks || !this.player) {
            return [];
        }
        
        const allLandmarks = Object.values(this.game.landmarks);
        
        if (this.player.team === VisibilityTeamType.HIDERS) {
            // Hiders see only their assigned landmarks
            return allLandmarks.filter(lm => {
                // If assignedTo is 'all', all hiders see it
                if (lm.assignedTo === 'all') {
                    return true;
                }
                
                // If assignedTo is an array, check if player is in it
                if (Array.isArray(lm.assignedTo)) {
                    return lm.assignedTo.includes(this.player.username);
                }
                
                return false;
            });
        }
        
        if (this.player.team === VisibilityTeamType.SEEKERS) {
            // Seekers see landmarks marked as visible to them
            return allLandmarks.filter(lm => lm.visibleToSeekers === true);
        }
        
        // Unassigned players see nothing
        return [];
    }
    
    /**
     * Check if a specific landmark is visible
     * @param {string} landmarkId - Landmark ID to check
     * @returns {boolean}
     */
    canSeeLandmark(landmarkId) {
        const visibleLandmarks = this.getVisibleLandmarks();
        return visibleLandmarks.some(lm => lm.id === landmarkId);
    }
    
    /**
     * Get landmarks this player has visited
     * @returns {Array} Visited landmarks
     */
    getVisitedLandmarks() {
        if (!this.game?.landmarks || !this.player) {
            return [];
        }
        
        const allLandmarks = Object.values(this.game.landmarks);
        const visitedIds = this.player.visitedLandmarks || [];
        
        return allLandmarks.filter(lm => visitedIds.includes(lm.id));
    }
    
    /**
     * Get landmarks this player still needs to visit (Hiders only)
     * @returns {Array} Remaining landmarks
     */
    getRemainingLandmarks() {
        if (this.player?.team !== VisibilityTeamType.HIDERS) {
            return [];
        }
        
        const visible = this.getVisibleLandmarks();
        const visitedIds = this.player.visitedLandmarks || [];
        
        return visible.filter(lm => !visitedIds.includes(lm.id));
    }
    
    /**
     * Get progress towards winning (Hiders: landmarks visited)
     * @returns {object} Progress info
     */
    getProgress() {
        if (this.player?.team !== VisibilityTeamType.HIDERS) {
            return null;
        }
        
        const total = this.getVisibleLandmarks().length;
        const visited = this.getVisitedLandmarks().length;
        const remaining = total - visited;
        const percentage = total > 0 ? Math.round((visited / total) * 100) : 0;
        
        return {
            total,
            visited,
            remaining,
            percentage,
            complete: remaining === 0
        };
    }
    
    /**
     * Check if player should see marker for another player
     * @param {object} targetPlayer - Player to check
     * @returns {boolean}
     */
    shouldShowPlayerMarker(targetPlayer) {
        return this.canSeePlayer(targetPlayer.username);
    }
    
    /**
     * Check if player should see marker for a landmark
     * @param {object} landmark - Landmark to check
     * @returns {boolean}
     */
    shouldShowLandmarkMarker(landmark) {
        return this.canSeeLandmark(landmark.id);
    }
    
    /**
     * Get marker style for a player (different colors for teammates vs self)
     * @param {object} targetPlayer - Player to get style for
     * @returns {object} Marker style info
     */
    getPlayerMarkerStyle(targetPlayer) {
        const isSelf = targetPlayer.username === this.player?.username;
        const isTeammate = targetPlayer.team === this.player?.team && !isSelf;
        
        return {
            isSelf,
            isTeammate,
            team: targetPlayer.team,
            color: isSelf ? '#1a73e8' : (isTeammate ? '#34a853' : '#ea4335'),
            label: targetPlayer.username,
            avatar: targetPlayer.avatar || '🙂'
        };
    }
    
    /**
     * Get marker style for a landmark
     * @param {object} landmark - Landmark to get style for
     * @returns {object} Marker style info
     */
    getLandmarkMarkerStyle(landmark) {
        const isVisited = (this.player?.visitedLandmarks || []).includes(landmark.id);
        const isAssignedToMe = this.isLandmarkAssignedToMe(landmark);
        
        return {
            isVisited,
            isAssignedToMe,
            color: isVisited ? '#4caf50' : '#ff7043', // Green if visited, orange if not
            opacity: isVisited ? 0.6 : 1,
            label: landmark.name
        };
    }
    
    /**
     * Check if landmark is assigned to current player
     * @param {object} landmark - Landmark to check
     * @returns {boolean}
     */
    isLandmarkAssignedToMe(landmark) {
        if (landmark.assignedTo === 'all') {
            return this.player?.team === VisibilityTeamType.HIDERS;
        }
        
        if (Array.isArray(landmark.assignedTo)) {
            return landmark.assignedTo.includes(this.player?.username);
        }
        
        return false;
    }
    
    /**
     * Get number of active hiders (for seekers to know how many left)
     * @returns {number}
     */
    getActiveHiderCount() {
        if (!this.game?.players) {
            return 0;
        }
        
        const hiders = Object.values(this.game.players)
            .filter(p => p.team === VisibilityTeamType.HIDERS && !p.isEliminated);
        
        return hiders.length;
    }
    
    /**
     * Get eliminated hider count
     * @returns {number}
     */
    getEliminatedHiderCount() {
        if (!this.game?.players) {
            return 0;
        }
        
        const eliminated = Object.values(this.game.players)
            .filter(p => p.team === VisibilityTeamType.HIDERS && p.isEliminated);
        
        return eliminated.length;
    }
    
    /**
     * Get total hider count
     * @returns {number}
     */
    getTotalHiderCount() {
        if (!this.game?.players) {
            return 0;
        }
        
        return Object.values(this.game.players)
            .filter(p => p.team === VisibilityTeamType.HIDERS).length;
    }
    
    /**
     * For Seekers: Can they mark a hider as found?
     * (They can only try if they think they've found someone)
     * @returns {boolean}
     */
    canAttemptFound() {
        return this.player?.team === VisibilityTeamType.SEEKERS &&
               this.getActiveHiderCount() > 0;
    }
    
    /**
     * For Hiders: Can they mark a landmark as visited?
     * @param {string} landmarkId - Landmark ID
     * @returns {boolean}
     */
    canVisitLandmark(landmarkId) {
        if (this.player?.team !== VisibilityTeamType.HIDERS) {
            return false;
        }
        
        if (this.player.isEliminated) {
            return false;
        }
        
        // Check if landmark is assigned to player
        const landmark = this.game?.landmarks?.[landmarkId];
        if (!landmark) {
            return false;
        }
        
        if (!this.isLandmarkAssignedToMe(landmark)) {
            return false;
        }
        
        // Check if already visited
        const visitedIds = this.player.visitedLandmarks || [];
        if (visitedIds.includes(landmarkId)) {
            return false;
        }
        
        return true;
    }
}

/**
 * Create a new VisibilityController instance
 * @param {object} game - Game state
 * @param {object} currentPlayer - Current player
 * @returns {VisibilityController}
 */
function createVisibilityController(game, currentPlayer) {
    return new VisibilityController(game, currentPlayer);
}

/**
 * Set initial landmark visibility for seekers
 * Called when game starts to reveal the specified number of landmarks
 * @param {string} gameId - Game code
 * @param {object} game - Game state
 * @returns {Promise<object>} Result
 */
async function initializeSeekerLandmarkVisibility(gameId, game) {
    const numVisible = game.settings?.seekerVisibleLandmarks || 0;
    
    if (numVisible === 0 || !game.landmarks) {
        return { success: true, revealed: 0 };
    }
    
    const landmarks = Object.values(game.landmarks);
    
    // Shuffle and pick first N
    const shuffled = [...landmarks].sort(() => Math.random() - 0.5);
    const toReveal = shuffled.slice(0, numVisible);
    
    // Update each landmark
    for (const landmark of toReveal) {
        await window.GameManager.updateLandmark(gameId, landmark.id, {
            visibleToSeekers: true
        });
    }
    
    return {
        success: true,
        revealed: toReveal.length,
        landmarkIds: toReveal.map(lm => lm.id)
    };
}

/**
 * Reveal a landmark to seekers (used by joker)
 * @param {string} gameId - Game code
 * @param {string} landmarkId - Landmark to reveal (or null for random)
 * @returns {Promise<object>} Result
 */
async function revealLandmarkToSeekers(gameId, landmarkId = null) {
    const game = await window.GameManager.getGame(gameId);
    
    if (!game?.landmarks) {
        return { success: false, error: 'No landmarks in game' };
    }
    
    let landmarkToReveal;
    
    if (landmarkId) {
        landmarkToReveal = game.landmarks[landmarkId];
        if (!landmarkToReveal) {
            return { success: false, error: 'Landmark not found' };
        }
        if (landmarkToReveal.visibleToSeekers) {
            return { success: false, error: 'Landmark already visible' };
        }
    } else {
        // Pick random hidden landmark
        const hidden = Object.values(game.landmarks).filter(lm => !lm.visibleToSeekers);
        if (hidden.length === 0) {
            return { success: false, error: 'All landmarks already visible' };
        }
        landmarkToReveal = hidden[Math.floor(Math.random() * hidden.length)];
    }
    
    await window.GameManager.updateLandmark(gameId, landmarkToReveal.id, {
        visibleToSeekers: true
    });
    
    return {
        success: true,
        landmark: landmarkToReveal
    };
}

// Export to global scope
window.VisibilityController = VisibilityController;
window.Visibility = {
    createController: createVisibilityController,
    initializeSeekerLandmarkVisibility,
    revealLandmarkToSeekers,
    TeamType: VisibilityTeamType
};

console.log('VisibilityController module loaded');

