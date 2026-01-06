// Points System - Points calculation and management
// Handles awarding and deducting points for game actions

const POINT_VALUES = {
    // Hider actions
    VISIT_LANDMARK: 50,       // Visit an assigned landmark
    SURVIVAL_BONUS: 50,       // Survive until team wins (not eliminated)
    
    // Seeker actions
    FIND_HIDER: 100,          // Find and eliminate a hider
    
    // Team bonuses
    TEAM_WIN: 200,            // Win as a team
    TIME_BONUS: 100,          // Win before half the time is up
    
    // Joker costs (negative)
    JOKER_REVEAL_LANDMARK: -50,
    JOKER_DISTANCE_HINT: -25,
    JOKER_INTERSECTION_ZONE: -100,
    JOKER_DECOY_PING: -50,
    JOKER_SPEED_BOOST: -25
};

/**
 * Award points to a player
 * @param {string} gameId - Game code
 * @param {string} username - Player to award
 * @param {string} reason - Point type from POINT_VALUES
 * @param {object} metadata - Additional info about the action
 * @returns {Promise<object>} Result
 */
async function awardPoints(gameId, username, reason, metadata = {}) {
    const amount = POINT_VALUES[reason];
    
    if (amount === undefined) {
        console.warn(`Unknown point reason: ${reason}`);
        return { success: false, error: 'Unknown point reason' };
    }
    
    return await addPoints(gameId, username, amount, reason, metadata);
}

/**
 * Add points to a player (can be positive or negative)
 * @param {string} gameId - Game code
 * @param {string} username - Player username
 * @param {number} amount - Points to add (negative to deduct)
 * @param {string} reason - Reason for points change
 * @param {object} metadata - Additional info
 * @returns {Promise<object>} Result
 */
async function addPoints(gameId, username, amount, reason, metadata = {}) {
    const game = await window.GameManager.getGame(gameId);
    const player = game?.players?.[username];
    
    if (!player) {
        return { success: false, error: 'Player not found' };
    }
    
    const currentPoints = player.points || 0;
    const newPoints = Math.max(0, currentPoints + amount); // Prevent negative total
    
    await window.GameManager.updatePlayer(gameId, username, {
        points: newPoints
    });
    
    // Log the points change event
    await window.GameManager.logGameEvent(gameId, 'points_change', {
        username,
        amount,
        reason,
        previousPoints: currentPoints,
        newPoints,
        metadata
    });
    
    return {
        success: true,
        username,
        amount,
        reason,
        previousPoints: currentPoints,
        newPoints
    };
}

/**
 * Check if player can afford a joker
 * @param {string} gameId - Game code
 * @param {string} username - Player username
 * @param {string} jokerId - Joker type
 * @returns {Promise<object>} Result with canAfford and cost
 */
async function canAffordJoker(gameId, username, jokerId) {
    const game = await window.GameManager.getGame(gameId);
    const player = game?.players?.[username];
    
    if (!player) {
        return { canAfford: false, error: 'Player not found' };
    }
    
    const costKey = `JOKER_${jokerId.toUpperCase()}`;
    const cost = Math.abs(POINT_VALUES[costKey] || 0);
    
    return {
        canAfford: player.points >= cost,
        currentPoints: player.points,
        cost,
        remaining: player.points - cost
    };
}

/**
 * Deduct joker cost from player
 * @param {string} gameId - Game code
 * @param {string} username - Player username
 * @param {string} jokerId - Joker type
 * @returns {Promise<object>} Result
 */
async function deductJokerCost(gameId, username, jokerId) {
    const affordCheck = await canAffordJoker(gameId, username, jokerId);
    
    if (!affordCheck.canAfford) {
        return { success: false, error: `Not enough points. Need ${affordCheck.cost}, have ${affordCheck.currentPoints}` };
    }
    
    const costKey = `JOKER_${jokerId.toUpperCase()}`;
    const cost = POINT_VALUES[costKey];
    
    return await addPoints(gameId, username, cost, costKey, { jokerId });
}

/**
 * Award team win bonus to all players on winning team
 * @param {string} gameId - Game code
 * @param {string} winningTeam - 'hiders' | 'seekers'
 * @param {boolean} beforeHalfTime - Whether game ended before half time
 * @returns {Promise<object>} Result
 */
async function awardTeamWinBonus(gameId, winningTeam, beforeHalfTime = false) {
    const game = await window.GameManager.getGame(gameId);
    
    if (!game?.players) {
        return { success: false, error: 'No players in game' };
    }
    
    const winners = Object.values(game.players)
        .filter(p => p.team === winningTeam);
    
    const results = [];
    
    for (const player of winners) {
        // Base team win bonus
        results.push(await awardPoints(gameId, player.username, 'TEAM_WIN', {
            team: winningTeam
        }));
        
        // Time bonus if applicable
        if (beforeHalfTime) {
            results.push(await awardPoints(gameId, player.username, 'TIME_BONUS', {
                team: winningTeam
            }));
        }
        
        // Survival bonus for non-eliminated hiders
        if (winningTeam === 'hiders' && !player.isEliminated) {
            results.push(await awardPoints(gameId, player.username, 'SURVIVAL_BONUS', {}));
        }
    }
    
    return {
        success: true,
        winnersCount: winners.length,
        bonusesAwarded: results.length
    };
}

/**
 * Get leaderboard for a game
 * @param {string} gameId - Game code
 * @returns {Promise<Array>} Sorted leaderboard
 */
async function getLeaderboard(gameId) {
    const game = await window.GameManager.getGame(gameId);
    
    if (!game?.players) {
        return [];
    }
    
    return Object.values(game.players)
        .sort((a, b) => (b.points || 0) - (a.points || 0))
        .map((player, index) => ({
            rank: index + 1,
            username: player.username,
            points: player.points || 0,
            team: player.team,
            isEliminated: player.isEliminated || false
        }));
}

/**
 * Get team totals
 * @param {string} gameId - Game code
 * @returns {Promise<object>} Team point totals
 */
async function getTeamTotals(gameId) {
    const game = await window.GameManager.getGame(gameId);
    
    if (!game?.players) {
        return { hiders: 0, seekers: 0 };
    }
    
    const players = Object.values(game.players);
    
    const hiderTotal = players
        .filter(p => p.team === 'hiders')
        .reduce((sum, p) => sum + (p.points || 0), 0);
    
    const seekerTotal = players
        .filter(p => p.team === 'seekers')
        .reduce((sum, p) => sum + (p.points || 0), 0);
    
    return {
        hiders: hiderTotal,
        seekers: seekerTotal
    };
}

/**
 * Get player's point history
 * @param {string} gameId - Game code
 * @param {string} username - Player username
 * @returns {Promise<Array>} Point history events
 */
async function getPlayerPointHistory(gameId, username) {
    const game = await window.GameManager.getGame(gameId);
    
    if (!game?.events) {
        return [];
    }
    
    return Object.values(game.events)
        .filter(event => 
            event.type === 'points_change' && 
            event.data?.username === username
        )
        .sort((a, b) => a.timestamp - b.timestamp)
        .map(event => ({
            amount: event.data.amount,
            reason: event.data.reason,
            timestamp: event.timestamp,
            metadata: event.data.metadata
        }));
}

/**
 * Get MVP (player with most points)
 * @param {string} gameId - Game code
 * @returns {Promise<object|null>} MVP player info
 */
async function getMVP(gameId) {
    const leaderboard = await getLeaderboard(gameId);
    
    if (leaderboard.length === 0) {
        return null;
    }
    
    return leaderboard[0];
}

/**
 * Get point value for a specific action
 * @param {string} action - Action name
 * @returns {number} Point value
 */
function getPointValue(action) {
    return POINT_VALUES[action] || 0;
}

/**
 * Format points for display
 * @param {number} points - Points value
 * @param {boolean} showSign - Whether to show + sign for positive
 * @returns {string} Formatted points string
 */
function formatPoints(points, showSign = false) {
    if (showSign && points > 0) {
        return `+${points}`;
    }
    return points.toString();
}

// Export to global scope
window.PointsSystem = {
    POINT_VALUES,
    awardPoints,
    addPoints,
    canAffordJoker,
    deductJokerCost,
    awardTeamWinBonus,
    getLeaderboard,
    getTeamTotals,
    getPlayerPointHistory,
    getMVP,
    getPointValue,
    formatPoints
};

console.log('PointsSystem module loaded');

