// Landmark Assignment - Assigns landmarks to hiders
// Handles same list and unique list modes

/**
 * Assign landmarks to hiders based on game mode
 * @param {string} gameId - Game code
 * @param {object} game - Game data
 * @returns {Promise<object>} Assignment result
 */
async function assignLandmarksToHiders(gameId, game) {
    const mode = game.settings?.hiderLandmarkMode || 'same';
    
    if (mode === 'same') {
        return await assignSameLandmarks(gameId, game);
    } else if (mode === 'unique') {
        return await assignUniqueLandmarks(gameId, game);
    }
    
    return { success: false, error: 'Unknown landmark mode' };
}

/**
 * Assign the same landmarks to all hiders
 * @param {string} gameId - Game code
 * @param {object} game - Game data
 * @returns {Promise<object>} Assignment result
 */
async function assignSameLandmarks(gameId, game) {
    const landmarks = game.landmarks ? Object.values(game.landmarks) : [];
    
    if (landmarks.length === 0) {
        return { success: false, error: 'No landmarks to assign' };
    }
    
    // Update all landmarks to be assigned to 'all'
    for (const landmark of landmarks) {
        await window.GameManager.updateLandmark(gameId, landmark.id, {
            assignedTo: 'all'
        });
    }
    
    return {
        success: true,
        mode: 'same',
        landmarksAssigned: landmarks.length,
        message: `All ${landmarks.length} landmarks assigned to all Hiders`
    };
}

/**
 * Assign unique landmarks to each hider
 * Distributes landmarks evenly, with remainder going to random hiders
 * @param {string} gameId - Game code
 * @param {object} game - Game data
 * @returns {Promise<object>} Assignment result
 */
async function assignUniqueLandmarks(gameId, game) {
    const landmarks = game.landmarks ? Object.values(game.landmarks) : [];
    const players = game.players ? Object.values(game.players) : [];
    const hiders = players.filter(p => p.team === 'hiders');
    
    if (landmarks.length === 0) {
        return { success: false, error: 'No landmarks to assign' };
    }
    
    if (hiders.length === 0) {
        return { success: false, error: 'No hiders to assign landmarks to' };
    }
    
    // Shuffle landmarks for random distribution
    const shuffledLandmarks = [...landmarks].sort(() => Math.random() - 0.5);
    
    // Calculate how many landmarks per hider
    const baseCount = Math.floor(landmarks.length / hiders.length);
    const remainder = landmarks.length % hiders.length;
    
    // Create assignment map
    const assignments = new Map(); // landmarkId -> [usernames]
    let landmarkIndex = 0;
    
    hiders.forEach((hider, hiderIndex) => {
        // Each hider gets baseCount landmarks, plus 1 extra if in remainder
        const count = baseCount + (hiderIndex < remainder ? 1 : 0);
        
        for (let i = 0; i < count && landmarkIndex < shuffledLandmarks.length; i++) {
            const landmark = shuffledLandmarks[landmarkIndex];
            
            if (!assignments.has(landmark.id)) {
                assignments.set(landmark.id, []);
            }
            assignments.get(landmark.id).push(hider.username);
            
            landmarkIndex++;
        }
    });
    
    // Update landmarks in Firebase
    for (const [landmarkId, assignedTo] of assignments) {
        await window.GameManager.updateLandmark(gameId, landmarkId, {
            assignedTo: assignedTo
        });
    }
    
    // Build summary
    const summary = hiders.map(hider => {
        const assignedLandmarks = [];
        for (const [landmarkId, usernames] of assignments) {
            if (usernames.includes(hider.username)) {
                const landmark = landmarks.find(lm => lm.id === landmarkId);
                assignedLandmarks.push(landmark?.name || landmarkId);
            }
        }
        return {
            username: hider.username,
            landmarks: assignedLandmarks,
            count: assignedLandmarks.length
        };
    });
    
    return {
        success: true,
        mode: 'unique',
        landmarksAssigned: landmarks.length,
        hiderCount: hiders.length,
        assignments: summary,
        message: `${landmarks.length} landmarks distributed among ${hiders.length} Hiders`
    };
}

/**
 * Get landmark assignments for display
 * @param {object} game - Game data
 * @returns {object} Assignments by hider
 */
function getLandmarkAssignments(game) {
    const landmarks = game.landmarks ? Object.values(game.landmarks) : [];
    const players = game.players ? Object.values(game.players) : [];
    const hiders = players.filter(p => p.team === 'hiders');
    
    const result = {
        mode: game.settings?.hiderLandmarkMode || 'same',
        byHider: {},
        unassigned: []
    };
    
    // Initialize each hider
    hiders.forEach(hider => {
        result.byHider[hider.username] = [];
    });
    
    // Map landmarks to hiders
    landmarks.forEach(landmark => {
        if (landmark.assignedTo === 'all') {
            // Add to all hiders
            hiders.forEach(hider => {
                result.byHider[hider.username].push({
                    id: landmark.id,
                    name: landmark.name,
                    visited: (hider.visitedLandmarks || []).includes(landmark.id)
                });
            });
        } else if (Array.isArray(landmark.assignedTo)) {
            // Add to specific hiders
            landmark.assignedTo.forEach(username => {
                if (result.byHider[username]) {
                    const hider = players.find(p => p.username === username);
                    result.byHider[username].push({
                        id: landmark.id,
                        name: landmark.name,
                        visited: (hider?.visitedLandmarks || []).includes(landmark.id)
                    });
                }
            });
        } else {
            // Unassigned
            result.unassigned.push({
                id: landmark.id,
                name: landmark.name
            });
        }
    });
    
    return result;
}

/**
 * Get progress for a specific hider
 * @param {object} game - Game data
 * @param {string} username - Hider username
 * @returns {object} Progress info
 */
function getHiderProgress(game, username) {
    const player = game.players?.[username];
    
    if (!player || player.team !== 'hiders') {
        return null;
    }
    
    const landmarks = game.landmarks ? Object.values(game.landmarks) : [];
    const visitedIds = player.visitedLandmarks || [];
    
    // Get landmarks assigned to this hider
    const assignedLandmarks = landmarks.filter(lm => {
        if (lm.assignedTo === 'all') return true;
        if (Array.isArray(lm.assignedTo)) {
            return lm.assignedTo.includes(username);
        }
        return false;
    });
    
    const visited = assignedLandmarks.filter(lm => visitedIds.includes(lm.id));
    const remaining = assignedLandmarks.filter(lm => !visitedIds.includes(lm.id));
    
    return {
        total: assignedLandmarks.length,
        visited: visited.length,
        remaining: remaining.length,
        percentage: assignedLandmarks.length > 0 
            ? Math.round((visited.length / assignedLandmarks.length) * 100)
            : 0,
        isComplete: remaining.length === 0,
        landmarks: {
            visited: visited.map(lm => ({ id: lm.id, name: lm.name })),
            remaining: remaining.map(lm => ({ id: lm.id, name: lm.name }))
        }
    };
}

/**
 * Initialize seeker visible landmarks based on game settings
 * Called when game starts
 * @param {string} gameId - Game code
 * @param {object} game - Game data
 * @returns {Promise<object>} Result
 */
async function initializeSeekerVisibility(gameId, game) {
    const numVisible = game.settings?.seekerVisibleLandmarks || 0;
    const landmarks = game.landmarks ? Object.values(game.landmarks) : [];
    
    if (numVisible === 0 || landmarks.length === 0) {
        // Ensure all landmarks are hidden from seekers
        for (const landmark of landmarks) {
            await window.GameManager.updateLandmark(gameId, landmark.id, {
                visibleToSeekers: false
            });
        }
        return { success: true, revealed: 0 };
    }
    
    // Shuffle and reveal first N landmarks
    const shuffled = [...landmarks].sort(() => Math.random() - 0.5);
    const toReveal = shuffled.slice(0, Math.min(numVisible, landmarks.length));
    const toHide = shuffled.slice(Math.min(numVisible, landmarks.length));
    
    // Update landmarks
    for (const landmark of toReveal) {
        await window.GameManager.updateLandmark(gameId, landmark.id, {
            visibleToSeekers: true
        });
    }
    
    for (const landmark of toHide) {
        await window.GameManager.updateLandmark(gameId, landmark.id, {
            visibleToSeekers: false
        });
    }
    
    return {
        success: true,
        revealed: toReveal.length,
        hidden: toHide.length,
        revealedLandmarks: toReveal.map(lm => lm.name)
    };
}

/**
 * Prepare game for start (assign landmarks and initialize visibility)
 * @param {string} gameId - Game code
 * @returns {Promise<object>} Result
 */
async function prepareGameStart(gameId) {
    const game = await window.GameManager.getGame(gameId);
    
    if (!game) {
        return { success: false, error: 'Game not found' };
    }
    
    // Assign landmarks to hiders
    const assignResult = await assignLandmarksToHiders(gameId, game);
    if (!assignResult.success) {
        return assignResult;
    }
    
    // Re-fetch game after assignment
    const updatedGame = await window.GameManager.getGame(gameId);
    
    // Initialize seeker visibility
    const visibilityResult = await initializeSeekerVisibility(gameId, updatedGame);
    
    return {
        success: true,
        landmarkAssignment: assignResult,
        seekerVisibility: visibilityResult
    };
}

// Export to global scope
window.LandmarkAssignment = {
    assignLandmarksToHiders,
    assignSameLandmarks,
    assignUniqueLandmarks,
    getLandmarkAssignments,
    getHiderProgress,
    initializeSeekerVisibility,
    prepareGameStart
};

console.log('LandmarkAssignment module loaded');

