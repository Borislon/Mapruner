// Team Manager - Team assignment and management
// Handles random and manual team assignment, team balancing

// Use window.GameManager.TeamType from GameManager (defined in game-manager.js)
// Access via window.GameManager.window.GameManager.TeamType after GameManager loads

/**
 * Assign teams randomly
 * Distributes players evenly between Hiders and Seekers
 * If odd number, Seekers get the extra player
 * @param {string} gameId - Game code
 * @param {Array} players - Array of player objects
 * @returns {Promise<object>} Assignment results
 */
async function assignTeamsRandomly(gameId, players) {
    if (!players || players.length < 2) {
        return { success: false, error: 'Need at least 2 players to assign teams' };
    }
    
    // Shuffle players using Fisher-Yates algorithm
    const shuffled = [...players];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    
    // Split into teams - Hiders get floor, Seekers get ceiling
    const hiderCount = Math.floor(shuffled.length / 2);
    const hiders = shuffled.slice(0, hiderCount);
    const seekers = shuffled.slice(hiderCount);
    
    // Update each player in Firebase
    const updates = [];
    
    for (const player of hiders) {
        updates.push(
            window.GameManager.setPlayerTeam(gameId, player.username, window.GameManager.TeamType.HIDERS)
        );
    }
    
    for (const player of seekers) {
        updates.push(
            window.GameManager.setPlayerTeam(gameId, player.username, window.GameManager.TeamType.SEEKERS)
        );
    }
    
    await Promise.all(updates);
    
    // Log event
    await window.GameManager.logGameEvent(gameId, 'teams_assigned', {
        method: 'random',
        hiders: hiders.map(p => p.username),
        seekers: seekers.map(p => p.username)
    });
    
    return {
        success: true,
        hiders: hiders.map(p => p.username),
        seekers: seekers.map(p => p.username)
    };
}

/**
 * Manually assign a player to a team
 * @param {string} gameId - Game code
 * @param {string} username - Player to assign
 * @param {string} team - 'hiders' | 'seekers' | null
 * @returns {Promise<object>} Result
 */
async function assignPlayerToTeam(gameId, username, team) {
    if (team && team !== window.GameManager.TeamType.HIDERS && team !== window.GameManager.TeamType.SEEKERS) {
        return { success: false, error: 'Invalid team. Must be "hiders" or "seekers"' };
    }
    
    await window.GameManager.setPlayerTeam(gameId, username, team);
    
    return { success: true, username, team };
}

/**
 * Clear all team assignments (reset to unassigned)
 * @param {string} gameId - Game code
 * @param {Array} players - Array of player objects
 */
async function clearTeamAssignments(gameId, players) {
    const updates = players.map(player =>
        window.GameManager.setPlayerTeam(gameId, player.username, null)
    );
    
    await Promise.all(updates);
    
    return { success: true };
}

/**
 * Swap a player between teams
 * @param {string} gameId - Game code
 * @param {string} username - Player to swap
 * @returns {Promise<object>} Result with new team
 */
async function swapPlayerTeam(gameId, username) {
    const game = await window.GameManager.getGame(gameId);
    const player = game?.players?.[username];
    
    if (!player) {
        return { success: false, error: 'Player not found' };
    }
    
    let newTeam;
    if (player.team === window.GameManager.TeamType.HIDERS) {
        newTeam = window.GameManager.TeamType.SEEKERS;
    } else if (player.team === window.GameManager.TeamType.SEEKERS) {
        newTeam = window.GameManager.TeamType.HIDERS;
    } else {
        return { success: false, error: 'Player has no team to swap' };
    }
    
    await window.GameManager.setPlayerTeam(gameId, username, newTeam);
    
    return { success: true, username, newTeam };
}

/**
 * Get team balance info
 * @param {object} game - Game data
 * @returns {object} Team counts and balance status
 */
function getTeamBalance(game) {
    const players = game?.players ? Object.values(game.players) : [];
    
    const hiders = players.filter(p => p.team === window.GameManager.TeamType.HIDERS);
    const seekers = players.filter(p => p.team === window.GameManager.TeamType.SEEKERS);
    const unassigned = players.filter(p => !p.team);
    
    const total = players.length;
    const assigned = hiders.length + seekers.length;
    const difference = Math.abs(hiders.length - seekers.length);
    
    let status = 'balanced';
    let warning = null;
    
    if (unassigned.length > 0) {
        status = 'incomplete';
        warning = `${unassigned.length} player(s) not assigned to a team`;
    } else if (hiders.length === 0) {
        status = 'invalid';
        warning = 'No Hiders assigned';
    } else if (seekers.length === 0) {
        status = 'invalid';
        warning = 'No Seekers assigned';
    } else if (difference > 2) {
        status = 'unbalanced';
        warning = 'Teams are significantly unbalanced';
    } else if (difference > 1) {
        status = 'slightly_unbalanced';
        warning = 'Teams are slightly unbalanced';
    }
    
    return {
        hiders: {
            count: hiders.length,
            players: hiders.map(p => p.username)
        },
        seekers: {
            count: seekers.length,
            players: seekers.map(p => p.username)
        },
        unassigned: {
            count: unassigned.length,
            players: unassigned.map(p => p.username)
        },
        total,
        assigned,
        difference,
        status,
        warning,
        isValid: hiders.length >= 1 && seekers.length >= 1 && unassigned.length === 0
    };
}

/**
 * Auto-balance teams (move players to even out)
 * @param {string} gameId - Game code
 * @param {object} game - Game data
 * @returns {Promise<object>} Result
 */
async function autoBalanceTeams(gameId, game) {
    const balance = getTeamBalance(game);
    
    if (balance.status === 'balanced' || balance.difference <= 1) {
        return { success: true, message: 'Teams are already balanced' };
    }
    
    const players = game?.players ? Object.values(game.players) : [];
    const hiders = players.filter(p => p.team === window.GameManager.TeamType.HIDERS);
    const seekers = players.filter(p => p.team === window.GameManager.TeamType.SEEKERS);
    
    // Determine which team has more and move players
    const moves = [];
    
    if (hiders.length > seekers.length) {
        const toMove = Math.floor((hiders.length - seekers.length) / 2);
        for (let i = 0; i < toMove; i++) {
            // Move random hider to seekers
            const randomHider = hiders[Math.floor(Math.random() * hiders.length)];
            moves.push({ username: randomHider.username, from: window.GameManager.TeamType.HIDERS, to: window.GameManager.TeamType.SEEKERS });
            hiders.splice(hiders.indexOf(randomHider), 1);
        }
    } else {
        const toMove = Math.floor((seekers.length - hiders.length) / 2);
        for (let i = 0; i < toMove; i++) {
            // Move random seeker to hiders
            const randomSeeker = seekers[Math.floor(Math.random() * seekers.length)];
            moves.push({ username: randomSeeker.username, from: window.GameManager.TeamType.SEEKERS, to: window.GameManager.TeamType.HIDERS });
            seekers.splice(seekers.indexOf(randomSeeker), 1);
        }
    }
    
    // Apply moves
    for (const move of moves) {
        await window.GameManager.setPlayerTeam(gameId, move.username, move.to);
    }
    
    return {
        success: true,
        moves,
        message: `Moved ${moves.length} player(s) to balance teams`
    };
}

/**
 * Get players by team
 * @param {object} game - Game data
 * @param {string} team - 'hiders' | 'seekers'
 * @returns {Array} Players on that team
 */
function getPlayersByTeam(game, team) {
    const players = game?.players ? Object.values(game.players) : [];
    return players.filter(p => p.team === team);
}

/**
 * Get teammates for a player
 * @param {object} game - Game data
 * @param {string} username - Player username
 * @returns {Array} Teammates (excluding the player)
 */
function getTeammates(game, username) {
    const player = game?.players?.[username];
    if (!player || !player.team) {
        return [];
    }
    
    return getPlayersByTeam(game, player.team)
        .filter(p => p.username !== username);
}

/**
 * Get opponents for a player
 * @param {object} game - Game data
 * @param {string} username - Player username
 * @returns {Array} Opponents
 */
function getOpponents(game, username) {
    const player = game?.players?.[username];
    if (!player || !player.team) {
        return [];
    }
    
    const opponentTeam = player.team === window.GameManager.TeamType.HIDERS ? window.GameManager.TeamType.SEEKERS : window.GameManager.TeamType.HIDERS;
    return getPlayersByTeam(game, opponentTeam);
}

/**
 * Check if player is on a specific team
 * @param {object} game - Game data
 * @param {string} username - Player username
 * @param {string} team - Team to check
 * @returns {boolean}
 */
function isPlayerOnTeam(game, username, team) {
    const player = game?.players?.[username];
    return player?.team === team;
}

/**
 * Get active (non-eliminated) hiders
 * @param {object} game - Game data
 * @returns {Array} Active hiders
 */
function getActiveHiders(game) {
    return getPlayersByTeam(game, window.GameManager.TeamType.HIDERS)
        .filter(p => !p.isEliminated);
}

/**
 * Get eliminated hiders
 * @param {object} game - Game data
 * @returns {Array} Eliminated hiders
 */
function getEliminatedHiders(game) {
    return getPlayersByTeam(game, window.GameManager.TeamType.HIDERS)
        .filter(p => p.isEliminated);
}

/**
 * Get ready status for each team
 * @param {object} game - Game data
 * @returns {object} Ready status by team
 */
function getTeamReadyStatus(game) {
    const players = game?.players ? Object.values(game.players) : [];
    
    const hiders = players.filter(p => p.team === window.GameManager.TeamType.HIDERS);
    const seekers = players.filter(p => p.team === window.GameManager.TeamType.SEEKERS);
    const unassigned = players.filter(p => !p.team);
    
    return {
        hiders: {
            total: hiders.length,
            ready: hiders.filter(p => p.ready).length,
            allReady: hiders.length > 0 && hiders.every(p => p.ready)
        },
        seekers: {
            total: seekers.length,
            ready: seekers.filter(p => p.ready).length,
            allReady: seekers.length > 0 && seekers.every(p => p.ready)
        },
        unassigned: {
            total: unassigned.length,
            ready: unassigned.filter(p => p.ready).length
        },
        allReady: players.length > 0 && players.every(p => p.ready)
    };
}

// Export to global scope
window.TeamManager = {
    // Assignment
    assignTeamsRandomly,
    assignPlayerToTeam,
    clearTeamAssignments,
    swapPlayerTeam,
    autoBalanceTeams,
    
    // Queries
    getTeamBalance,
    getPlayersByTeam,
    getTeammates,
    getOpponents,
    isPlayerOnTeam,
    getActiveHiders,
    getEliminatedHiders,
    getTeamReadyStatus
};

console.log('TeamManager module loaded');

