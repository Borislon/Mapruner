// Win Conditions - Game end detection and handling
// Checks for Hider win, Seeker win (elimination), and Seeker win (timeout)

/**
 * WinConditionChecker class
 * Monitors and checks win conditions during gameplay
 */
class WinConditionChecker {
    constructor(gameId) {
        this.gameId = gameId;
    }
    
    /**
     * Check all win conditions
     * @param {object} game - Game data (optional, will fetch if not provided)
     * @returns {Promise<object|null>} Win result or null if game continues
     */
    async checkWinConditions(game = null) {
        if (!game) {
            game = await window.GameManager.getGame(this.gameId);
        }
        
        if (!game || game.status !== 'in_progress') {
            return null;
        }
        
        // Check Hiders Win: All landmarks visited by all active hiders
        const hidersWin = this.checkHidersWin(game);
        if (hidersWin.won) {
            return {
                winner: 'hiders',
                reason: hidersWin.reason,
                details: hidersWin.details
            };
        }
        
        // Check Seekers Win: All hiders found
        const seekersWinByElimination = this.checkSeekersWinByElimination(game);
        if (seekersWinByElimination.won) {
            return {
                winner: 'seekers',
                reason: seekersWinByElimination.reason,
                details: seekersWinByElimination.details
            };
        }
        
        // Check Seekers Win: Time ran out
        const seekersWinByTime = this.checkSeekersWinByTime(game);
        if (seekersWinByTime.won) {
            return {
                winner: 'seekers',
                reason: seekersWinByTime.reason,
                details: seekersWinByTime.details
            };
        }
        
        // Game continues
        return null;
    }
    
    /**
     * Check if Hiders have won (all landmarks visited)
     * @param {object} game - Game data
     * @returns {object} { won: boolean, reason: string, details: object }
     */
    checkHidersWin(game) {
        const players = game.players ? Object.values(game.players) : [];
        const landmarks = game.landmarks ? Object.values(game.landmarks) : [];
        
        // Get active (non-eliminated) hiders
        const activeHiders = players.filter(p => 
            p.team === 'hiders' && !p.isEliminated
        );
        
        // If no active hiders, they can't win
        if (activeHiders.length === 0) {
            return { won: false };
        }
        
        // Check if all active hiders have completed their landmarks
        let allComplete = true;
        const hiderProgress = [];
        
        for (const hider of activeHiders) {
            // Get landmarks assigned to this hider
            const assignedLandmarks = landmarks.filter(lm => {
                if (lm.assignedTo === 'all') return true;
                if (Array.isArray(lm.assignedTo)) {
                    return lm.assignedTo.includes(hider.username);
                }
                return false;
            });
            
            // Check if all assigned landmarks are visited
            const visitedIds = hider.visitedLandmarks || [];
            const completedCount = assignedLandmarks.filter(lm => 
                visitedIds.includes(lm.id)
            ).length;
            
            const isComplete = completedCount === assignedLandmarks.length;
            
            hiderProgress.push({
                username: hider.username,
                total: assignedLandmarks.length,
                completed: completedCount,
                isComplete
            });
            
            if (!isComplete) {
                allComplete = false;
            }
        }
        
        if (allComplete && activeHiders.length > 0) {
            return {
                won: true,
                reason: 'All Hiders completed their landmarks!',
                details: {
                    activeHiders: activeHiders.length,
                    hiderProgress
                }
            };
        }
        
        return { won: false, hiderProgress };
    }
    
    /**
     * Check if Seekers have won by eliminating all Hiders
     * @param {object} game - Game data
     * @returns {object} { won: boolean, reason: string, details: object }
     */
    checkSeekersWinByElimination(game) {
        const players = game.players ? Object.values(game.players) : [];
        
        const hiders = players.filter(p => p.team === 'hiders');
        const activeHiders = hiders.filter(p => !p.isEliminated);
        const eliminatedHiders = hiders.filter(p => p.isEliminated);
        
        // If there are no hiders at all, don't declare win
        if (hiders.length === 0) {
            return { won: false };
        }
        
        // All hiders eliminated
        if (activeHiders.length === 0) {
            return {
                won: true,
                reason: 'All Hiders have been found!',
                details: {
                    totalHiders: hiders.length,
                    eliminated: eliminatedHiders.map(h => ({
                        username: h.username,
                        eliminatedBy: h.eliminatedBy
                    }))
                }
            };
        }
        
        return {
            won: false,
            activeHiders: activeHiders.length,
            totalHiders: hiders.length
        };
    }
    
    /**
     * Check if Seekers have won by time running out
     * @param {object} game - Game data
     * @returns {object} { won: boolean, reason: string, details: object }
     */
    checkSeekersWinByTime(game) {
        // Check if time limit is enabled
        if (!game.settings?.timeLimit) {
            return { won: false };
        }
        
        // Check if game has started
        if (!game.startedAt) {
            return { won: false };
        }
        
        const duration = (game.settings.timeDuration || 60) * 60 * 1000;
        const elapsed = Date.now() - game.startedAt;
        
        if (elapsed >= duration) {
            // Time's up! Seekers win if hiders haven't completed
            const hidersWin = this.checkHidersWin(game);
            
            if (!hidersWin.won) {
                return {
                    won: true,
                    reason: 'Time\'s up! Hiders didn\'t complete their mission.',
                    details: {
                        duration: game.settings.timeDuration,
                        elapsed: Math.floor(elapsed / 1000),
                        hiderProgress: hidersWin.hiderProgress
                    }
                };
            }
        }
        
        return { won: false };
    }
    
    /**
     * Check and end game if win condition met
     * @returns {Promise<object|null>} Win result if game ended
     */
    async checkAndEndGame() {
        const result = await this.checkWinConditions();
        
        if (result) {
            await this.endGame(result.winner, result.reason, result.details);
            return result;
        }
        
        return null;
    }
    
    /**
     * End the game
     * @param {string} winner - 'hiders' | 'seekers'
     * @param {string} reason - Win reason
     * @param {object} details - Additional details
     */
    async endGame(winner, reason, details = {}) {
        const game = await window.GameManager.getGame(this.gameId);
        
        // Award team win bonuses
        const beforeHalfTime = game.startedAt && game.settings?.timeLimit
            ? (Date.now() - game.startedAt) < (game.settings.timeDuration * 60 * 1000 / 2)
            : false;
        
        if (window.PointsSystem) {
            await window.PointsSystem.awardTeamWinBonus(this.gameId, winner, beforeHalfTime);
        }
        
        // Update game status
        await window.GameManager.endGame(this.gameId, winner, reason);
        
        // Send announcement
        if (window.Chat) {
            const winEmoji = winner === 'hiders' ? '🏃' : '🔍';
            await window.Chat.sendSystemAnnouncement(
                this.gameId,
                `${winEmoji} GAME OVER! ${winner.toUpperCase()} WIN! ${reason}`
            );
        }
    }
    
    /**
     * Get current game progress
     * @returns {Promise<object>} Progress info
     */
    async getGameProgress() {
        const game = await window.GameManager.getGame(this.gameId);
        
        if (!game) {
            return null;
        }
        
        const players = game.players ? Object.values(game.players) : [];
        const landmarks = game.landmarks ? Object.values(game.landmarks) : [];
        
        const hiders = players.filter(p => p.team === 'hiders');
        const seekers = players.filter(p => p.team === 'seekers');
        const activeHiders = hiders.filter(p => !p.isEliminated);
        const eliminatedHiders = hiders.filter(p => p.isEliminated);
        
        // Calculate landmark progress
        let totalAssigned = 0;
        let totalVisited = 0;
        
        for (const hider of activeHiders) {
            const assignedLandmarks = landmarks.filter(lm => {
                if (lm.assignedTo === 'all') return true;
                if (Array.isArray(lm.assignedTo)) {
                    return lm.assignedTo.includes(hider.username);
                }
                return false;
            });
            
            const visitedIds = hider.visitedLandmarks || [];
            const visited = assignedLandmarks.filter(lm => visitedIds.includes(lm.id)).length;
            
            totalAssigned += assignedLandmarks.length;
            totalVisited += visited;
        }
        
        // Time progress
        let timeProgress = null;
        if (game.settings?.timeLimit && game.startedAt) {
            const duration = game.settings.timeDuration * 60 * 1000;
            const elapsed = Date.now() - game.startedAt;
            const remaining = Math.max(0, duration - elapsed);
            
            timeProgress = {
                total: duration,
                elapsed,
                remaining,
                percentage: Math.min(100, Math.round((elapsed / duration) * 100))
            };
        }
        
        return {
            hiders: {
                total: hiders.length,
                active: activeHiders.length,
                eliminated: eliminatedHiders.length
            },
            seekers: {
                total: seekers.length
            },
            landmarks: {
                total: landmarks.length,
                assigned: totalAssigned,
                visited: totalVisited,
                percentage: totalAssigned > 0 
                    ? Math.round((totalVisited / totalAssigned) * 100) 
                    : 0
            },
            time: timeProgress
        };
    }
}

/**
 * Create a WinConditionChecker instance
 * @param {string} gameId - Game code
 * @returns {WinConditionChecker}
 */
function createWinConditionChecker(gameId) {
    return new WinConditionChecker(gameId);
}

// Export to global scope
window.WinConditionChecker = WinConditionChecker;
window.WinConditions = {
    createChecker: createWinConditionChecker,
    
    // Convenience method for quick checks
    checkAndEndGame: async (gameId) => {
        const checker = new WinConditionChecker(gameId);
        return checker.checkAndEndGame();
    },
    
    getProgress: async (gameId) => {
        const checker = new WinConditionChecker(gameId);
        return checker.getGameProgress();
    }
};

console.log('WinConditions module loaded');

