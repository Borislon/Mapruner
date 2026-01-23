// Game Manager - Core game state management
// Handles game creation, joining, leaving, and state transitions

const GameStatus = {
    LOBBY: 'lobby',
    IN_PROGRESS: 'in_progress',
    FINISHED: 'finished'
};

const TeamType = {
    HIDERS: 'hiders',
    SEEKERS: 'seekers'
};

const DEFAULT_GAME_SETTINGS = {
    timeLimit: true, // Always enabled, required
    timeDuration: 5, // minutes (default 5 minutes)
    teamAssignment: 'random', // 'random' | 'manual'
    hiderLandmarkMode: 'same', // 'same' | 'unique'
    seekerVisibleLandmarks: 0,
    jokersEnabled: true,
    interTeamChat: false,
    minPlayers: 1, // Allow host-only start by default
    maxPlayers: 10,
    gameMode: 'landmarks', // 'landmarks' | 'locationList'
    locationListSettings: {
        count: 0,
        visibleInLobby: false,
        selectedLocationIds: []
    }
};

let firebaseGameModule = null;
let currentGameListener = null;
let currentPlayersListener = null;
let currentLandmarksListener = null;
let currentChatListener = null;
let currentEventsListener = null;

/**
 * Load Firebase Database module
 */
async function loadGameModule() {
    if (!firebaseGameModule) {
        firebaseGameModule = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js');
    }
    return firebaseGameModule;
}

/**
 * Get Firebase Database instance
 */
async function getDb() {
    let db = window.firebaseDb;
    if (!db) {
        let attempts = 0;
        while (!db && attempts < 50) {
            await new Promise(resolve => setTimeout(resolve, 100));
            db = window.firebaseDb;
            attempts++;
        }
    }
    if (!db) {
        throw new Error('Firebase Database not initialized');
    }
    return db;
}

/**
 * Generate a unique 6-character game code
 * Uses characters that are easy to read and type (no 0, O, I, 1, L)
 */
function generateGameCode() {
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

/**
 * Create a new game session
 * @param {string} hostUsername - Username of the host
 * @param {string} hostUid - Firebase UID of the host
 * @param {string} gameName - Optional name for the game
 * @param {object} settings - Optional custom settings
 * @returns {Promise<object>} Created game data with gameId
 */
async function createGame(hostUsername, hostUid, gameName = null, settings = {}) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const gameId = generateGameCode();
    const gameRef = dbModule.ref(db, `games/${gameId}`);
    
    // Check if game code already exists (rare but possible)
    const existingGame = await dbModule.get(gameRef);
    if (existingGame.exists()) {
        // Recursively try again with a new code
        return createGame(hostUsername, hostUid, gameName, settings);
    }
    
    const mergedSettings = { ...DEFAULT_GAME_SETTINGS, ...settings };
    
    const gameData = {
        hostId: hostUsername,
        hostUid: hostUid,
        name: gameName || `Game-${gameId}`,
        status: GameStatus.LOBBY,
        createdAt: Date.now(),
        startedAt: null,
        endedAt: null,
        winner: null,
        settings: mergedSettings
    };
    
    await dbModule.set(gameRef, gameData);
    
    // Host automatically joins the game
    await joinGame(gameId, hostUsername, hostUid);
    
    // Log event
    await logGameEvent(gameId, 'player_joined', {
        username: hostUsername,
        isHost: true
    });
    
    return { gameId, ...gameData };
}

/**
 * Join an existing game
 * @param {string} gameId - Game code to join
 * @param {string} username - Username of the player
 * @param {string} odeid - Firebase UID of the player
 * @returns {Promise<object>} Result with success status
 */
async function joinGame(gameId, username, odeid) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    // Validate game exists
    const game = await getGame(gameId);
    if (!game) {
        return { success: false, error: 'Game not found. Check the game code.' };
    }
    
    // Check if player is already in the game (allow rejoin regardless of status)
    const players = game.players ? Object.keys(game.players) : [];
    if (players.includes(username)) {
        return { success: true, message: 'Already in game', isRejoin: true };
    }
    
    // Handle case where status might be undefined (old data) - treat as lobby
    const currentStatus = game.status || GameStatus.LOBBY;
    
    // Only allow new players to join during lobby phase
    if (currentStatus !== GameStatus.LOBBY) {
        return { success: false, error: `This game has already started. (Status: ${currentStatus})` };
    }
    
    // Check player count
    if (players.length >= game.settings.maxPlayers) {
        return { success: false, error: 'Game is full.' };
    }
    
    const playerRef = dbModule.ref(db, `games/${gameId}/players/${username}`);
    
    const playerData = {
        username: username,
        odeid: odeid,
        team: null,
        ready: false,
        joinedAt: Date.now(),
        isEliminated: false,
        eliminatedBy: null,
        eliminatedAt: null,
        points: 0,
        visitedLandmarks: [],
        visitedLocations: [],
        jokersUsed: 0
    };
    
    await dbModule.set(playerRef, playerData);
    
    // Log event (skip if this is the host joining during creation)
    const isHost = game.hostId === username;
    if (!isHost) {
        await logGameEvent(gameId, 'player_joined', {
            username: username,
            isHost: false
        });
    }
    
    return { success: true, player: playerData };
}

/**
 * Leave a game
 * @param {string} gameId - Game code
 * @param {string} username - Username of the player leaving
 * @returns {Promise<object>} Result with success status
 */
async function leaveGame(gameId, username) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const game = await getGame(gameId);
    if (!game) {
        return { success: false, error: 'Game not found' };
    }
    
    const players = game.players || {};
    const playerCount = Object.keys(players).length;
    const isHost = game.hostId === username;
    
    // Remove player
    const playerRef = dbModule.ref(db, `games/${gameId}/players/${username}`);
    await dbModule.remove(playerRef);
    
    // Log event
    await logGameEvent(gameId, 'player_left', { username });
    
    // If this was the last player, delete the game
    if (playerCount === 1) {
        await deleteGame(gameId);
        return { success: true, gameDeleted: true };
    }
    
    // If host leaves and there are other players, transfer host to the second player
    // (first player to join after the original host, sorted by joinedAt)
    if (isHost && playerCount > 1) {
        const remainingPlayers = Object.entries(players)
            .filter(([playerUsername]) => playerUsername !== username)
            .map(([playerUsername, playerData]) => ({
                username: playerUsername,
                joinedAt: playerData.joinedAt || 0
            }))
            .sort((a, b) => a.joinedAt - b.joinedAt); // Sort by join time
        
        if (remainingPlayers.length > 0) {
            const newHost = remainingPlayers[0].username;
            const hostRef = dbModule.ref(db, `games/${gameId}/hostId`);
            await dbModule.set(hostRef, newHost);
            
            // Log host transfer
            await logGameEvent(gameId, 'host_transferred', { 
                oldHost: username, 
                newHost: newHost 
            });
        }
    }
    
    return { success: true };
}

/**
 * Delete a game entirely
 * @param {string} gameId - Game code to delete
 */
async function deleteGame(gameId) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const gameRef = dbModule.ref(db, `games/${gameId}`);
    await dbModule.remove(gameRef);
}

/**
 * Get game data by ID
 * @param {string} gameId - Game code
 * @returns {Promise<object|null>} Game data or null if not found
 */
async function getGame(gameId) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const gameRef = dbModule.ref(db, `games/${gameId}`);
    const snapshot = await dbModule.get(gameRef);
    
    if (!snapshot.exists()) {
        return null;
    }
    
    return { id: gameId, ...snapshot.val() };
}

/**
 * Update game settings (host only)
 * @param {string} gameId - Game code
 * @param {object} newSettings - Settings to update
 * @returns {Promise<object>} Result
 */
async function updateGameSettings(gameId, newSettings) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const settingsRef = dbModule.ref(db, `games/${gameId}/settings`);
    await dbModule.update(settingsRef, newSettings);
    
    return { success: true };
}

/**
 * Update a player's data
 * @param {string} gameId - Game code
 * @param {string} username - Player username
 * @param {object} updates - Data to update
 */
async function updatePlayer(gameId, username, updates) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const playerRef = dbModule.ref(db, `games/${gameId}/players/${username}`);
    await dbModule.update(playerRef, updates);
}

/**
 * Set player ready status
 * @param {string} gameId - Game code
 * @param {string} username - Player username
 * @param {boolean} isReady - Ready status
 */
async function setPlayerReady(gameId, username, isReady) {
    await updatePlayer(gameId, username, { ready: isReady });
}

/**
 * Set player team
 * @param {string} gameId - Game code
 * @param {string} username - Player username
 * @param {string} team - 'hiders' | 'seekers' | null
 */
async function setPlayerTeam(gameId, username, team) {
    await updatePlayer(gameId, username, { team });
}

/**
 * Check if game can start
 * @param {object} game - Game data
 * @param {boolean} hostOnlyStart - If true, allows host to start without strict requirements
 * @returns {object} { canStart: boolean, reason: string }
 */
function canStartGame(game, hostOnlyStart = true) {
    if (!game) {
        return { canStart: false, reason: 'Game not found' };
    }
    
    if (game.status !== GameStatus.LOBBY) {
        return { canStart: false, reason: 'Game is not in lobby' };
    }
    
    const players = game.players ? Object.values(game.players) : [];
    
    // Check minimum players (default allows 1 for host-only start)
    const minPlayers = game.settings?.minPlayers || 1;
    if (players.length < minPlayers) {
        return { canStart: false, reason: `Need at least ${minPlayers} player(s)` };
    }

    // ALWAYS require locations for blue team (mandatory requirement)
    const locationList = game.locationList ? Object.keys(game.locationList) : [];
    const requiredCount = game.settings?.locationListSettings?.count || 0;
    if (locationList.length < requiredCount || requiredCount < 2) {
        return { canStart: false, reason: 'NO_LOCATIONS', errorType: 'locations' };
    }
    
    // ALWAYS require time limit (mandatory requirement)
    if (!game.settings?.timeLimit || !game.settings?.timeDuration) {
        return { canStart: false, reason: 'Time limit must be set (2 min - 2 hours)', errorType: 'timeLimit' };
    }
    
    const timeDuration = game.settings.timeDuration;
    if (timeDuration < 2 || timeDuration > 120) {
        return { canStart: false, reason: 'Time limit must be between 2 minutes and 2 hours', errorType: 'timeLimit' };
    }
    
    // For host-only start mode, we skip team/landmark requirements (but location list and time limit are still required above)
    if (hostOnlyStart) {
        // Just need at least one player (the host), location list, and time limit
        return { canStart: true, reason: 'Ready to start (host-only mode)' };
    }
    
    // === Strict mode checks below (for full multiplayer games) ===
    
    // Check all players ready
    const notReady = players.filter(p => !p.ready);
    if (notReady.length > 0) {
        return { canStart: false, reason: `${notReady.length} player(s) not ready` };
    }
    
    // Check teams assigned
    const hiders = players.filter(p => p.team === TeamType.HIDERS);
    const seekers = players.filter(p => p.team === TeamType.SEEKERS);
    const unassigned = players.filter(p => !p.team);
    
    if (unassigned.length > 0) {
        return { canStart: false, reason: `${unassigned.length} player(s) not assigned to a team` };
    }
    
    if (hiders.length < 1) {
        return { canStart: false, reason: 'Need at least 1 Hider' };
    }
    
    if (seekers.length < 1) {
        return { canStart: false, reason: 'Need at least 1 Seeker' };
    }
    
    // Check landmarks (only if not in locationList mode)
    if (gameMode === 'landmarks') {
        const landmarks = game.landmarks ? Object.values(game.landmarks) : [];
        if (landmarks.length < 1) {
            return { canStart: false, reason: 'Need at least 1 landmark' };
        }
    }
    
    return { canStart: true, reason: 'Ready to start' };
}

/**
 * Start the game
 * @param {string} gameId - Game code
 * @param {boolean} hostOnlyStart - If true, allows start without strict team/landmark requirements
 * @returns {Promise<object>} Result
 */
async function startGame(gameId, hostOnlyStart = true) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const game = await getGame(gameId);
    
    const { canStart, reason } = canStartGame(game, hostOnlyStart);
    if (!canStart) {
        return { success: false, error: reason };
    }
    
    const gameRef = dbModule.ref(db, `games/${gameId}`);
    await dbModule.update(gameRef, {
        status: GameStatus.IN_PROGRESS,
        startedAt: Date.now()
    });
    
    // Log event
    await logGameEvent(gameId, 'game_start', {
        playerCount: Object.keys(game.players || {}).length,
        landmarkCount: Object.keys(game.landmarks || {}).length
    });
    
    return { success: true };
}

/**
 * End the game
 * @param {string} gameId - Game code
 * @param {string} winner - 'hiders' | 'seekers'
 * @param {string} reason - Win reason
 */
async function endGame(gameId, winner, reason) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const gameRef = dbModule.ref(db, `games/${gameId}`);
    await dbModule.update(gameRef, {
        status: GameStatus.FINISHED,
        endedAt: Date.now(),
        winner: winner
    });
    
    // Log event
    await logGameEvent(gameId, 'game_end', {
        winner,
        reason
    });
}

/**
 * Add a landmark to the game
 * @param {string} gameId - Game code
 * @param {object} landmark - Landmark data
 */
async function addLandmark(gameId, landmark) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const landmarkId = landmark.id || `lm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const landmarkRef = dbModule.ref(db, `games/${gameId}/landmarks/${landmarkId}`);
    
    const landmarkData = {
        id: landmarkId,
        name: landmark.name,
        lat: landmark.lat,
        lng: landmark.lng,
        address: landmark.address || '',
        description: landmark.description || '',
        assignedTo: landmark.assignedTo || 'all',
        visitedBy: [],
        visibleToSeekers: landmark.visibleToSeekers || false,
        order: landmark.order || 0
    };
    
    await dbModule.set(landmarkRef, landmarkData);
    
    return { success: true, landmark: landmarkData };
}

/**
 * Remove a landmark from the game
 * @param {string} gameId - Game code
 * @param {string} landmarkId - Landmark ID
 */
async function removeLandmark(gameId, landmarkId) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const landmarkRef = dbModule.ref(db, `games/${gameId}/landmarks/${landmarkId}`);
    await dbModule.remove(landmarkRef);
    
    return { success: true };
}

/**
 * Update a landmark
 * @param {string} gameId - Game code
 * @param {string} landmarkId - Landmark ID
 * @param {object} updates - Data to update
 */
async function updateLandmark(gameId, landmarkId, updates) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const landmarkRef = dbModule.ref(db, `games/${gameId}/landmarks/${landmarkId}`);
    await dbModule.update(landmarkRef, updates);
}

/**
 * Mark a landmark as visited by a player
 * @param {string} gameId - Game code
 * @param {string} landmarkId - Landmark ID
 * @param {string} username - Player who visited
 */
async function visitLandmark(gameId, landmarkId, username) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const game = await getGame(gameId);
    const landmark = game.landmarks?.[landmarkId];
    
    if (!landmark) {
        return { success: false, error: 'Landmark not found' };
    }
    
    // Check if already visited
    const visitedBy = landmark.visitedBy || [];
    if (visitedBy.includes(username)) {
        return { success: false, error: 'Already visited this landmark' };
    }
    
    // Add to visited list
    visitedBy.push(username);
    await updateLandmark(gameId, landmarkId, { visitedBy });
    
    // Add to player's visited landmarks
    const player = game.players?.[username];
    const playerVisited = player?.visitedLandmarks || [];
    playerVisited.push(landmarkId);
    await updatePlayer(gameId, username, { visitedLandmarks: playerVisited });
    
    // Log event
    await logGameEvent(gameId, 'landmark_visited', {
        username,
        landmarkId,
        landmarkName: landmark.name
    });
    
    return { success: true };
}

/**
 * Log a game event
 * @param {string} gameId - Game code
 * @param {string} type - Event type
 * @param {object} data - Event data
 */
async function logGameEvent(gameId, type, data = {}) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const eventsRef = dbModule.ref(db, `games/${gameId}/events`);
    const newEventRef = dbModule.push(eventsRef);
    
    await dbModule.set(newEventRef, {
        type,
        timestamp: Date.now(),
        data
    });
}

/**
 * Listen to game updates in real-time
 * @param {string} gameId - Game code
 * @param {function} onUpdate - Callback when game updates
 * @returns {function} Unsubscribe function
 */
async function listenToGame(gameId, onUpdate) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    // Clean up existing listener
    if (currentGameListener) {
        currentGameListener();
        currentGameListener = null;
    }
    
    const gameRef = dbModule.ref(db, `games/${gameId}`);
    
    currentGameListener = dbModule.onValue(gameRef, (snapshot) => {
        if (snapshot.exists()) {
            onUpdate({ id: gameId, ...snapshot.val() });
        } else {
            onUpdate(null);
        }
    });
    
    return currentGameListener;
}

/**
 * Listen to players in a game
 * @param {string} gameId - Game code
 * @param {function} onAdd - Callback when player added
 * @param {function} onChange - Callback when player changes
 * @param {function} onRemove - Callback when player removed
 * @returns {Array<function>} Unsubscribe functions
 */
async function listenToPlayers(gameId, onAdd, onChange, onRemove) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const playersRef = dbModule.ref(db, `games/${gameId}/players`);
    const unsubscribes = [];
    
    if (onAdd) {
        const unsubAdd = dbModule.onChildAdded(playersRef, (snapshot) => {
            onAdd(snapshot.key, snapshot.val());
        });
        unsubscribes.push(unsubAdd);
    }
    
    if (onChange) {
        const unsubChange = dbModule.onChildChanged(playersRef, (snapshot) => {
            onChange(snapshot.key, snapshot.val());
        });
        unsubscribes.push(unsubChange);
    }
    
    if (onRemove) {
        const unsubRemove = dbModule.onChildRemoved(playersRef, (snapshot) => {
            onRemove(snapshot.key);
        });
        unsubscribes.push(unsubRemove);
    }
    
    return unsubscribes;
}

/**
 * Listen to chat messages
 * @param {string} gameId - Game code
 * @param {function} onMessage - Callback when new message
 * @returns {function} Unsubscribe function
 */
async function listenToChat(gameId, onMessage) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const chatRef = dbModule.ref(db, `games/${gameId}/chat`);
    
    return dbModule.onChildAdded(chatRef, (snapshot) => {
        onMessage(snapshot.key, snapshot.val());
    });
}

/**
 * Send a chat message
 * @param {string} gameId - Game code
 * @param {string} senderId - Sender username
 * @param {string} message - Message text
 * @param {string} team - 'hiders' | 'seekers' | 'all'
 * @param {string} type - 'text' | 'system' | 'found' | 'landmark_complete'
 */
async function sendChatMessage(gameId, senderId, message, team = 'all', type = 'text') {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const chatRef = dbModule.ref(db, `games/${gameId}/chat`);
    const newMessageRef = dbModule.push(chatRef);
    
    await dbModule.set(newMessageRef, {
        senderId,
        senderName: senderId,
        team,
        message,
        timestamp: Date.now(),
        type
    });
    
    return { success: true };
}

/**
 * Listen to game events
 * @param {string} gameId - Game code
 * @param {function} onEvent - Callback when new event
 * @returns {function} Unsubscribe function
 */
async function listenToEvents(gameId, onEvent) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const eventsRef = dbModule.ref(db, `games/${gameId}/events`);
    
    return dbModule.onChildAdded(eventsRef, (snapshot) => {
        onEvent(snapshot.key, snapshot.val());
    });
}

/**
 * Clean up all game listeners
 */
function cleanupGameListeners() {
    if (currentGameListener) {
        currentGameListener();
        currentGameListener = null;
    }
    if (currentPlayersListener) {
        currentPlayersListener();
        currentPlayersListener = null;
    }
    if (currentLandmarksListener) {
        currentLandmarksListener();
        currentLandmarksListener = null;
    }
    if (currentChatListener) {
        currentChatListener();
        currentChatListener = null;
    }
    if (currentEventsListener) {
        currentEventsListener();
        currentEventsListener = null;
    }
}

/**
 * Import landmarks from session POIs
 * @param {string} gameId - Game code
 * @param {Array} poiIds - Array of POI IDs to import
 */
async function importLandmarksFromPois(gameId, poiIds) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const poisRef = dbModule.ref(db, 'sessionPois');
    const snapshot = await dbModule.get(poisRef);
    
    if (!snapshot.exists()) {
        return { success: false, error: 'No POIs found' };
    }
    
    const pois = snapshot.val();
    let imported = 0;
    
    for (const poiId of poiIds) {
        const poi = pois[poiId];
        if (poi) {
            await addLandmark(gameId, {
                id: poiId,
                name: poi.name,
                lat: poi.lat,
                lng: poi.lng,
                address: poi.address || '',
                description: poi.description || ''
            });
            imported++;
        }
    }
    
    return { success: true, imported };
}

/**
 * Get all available POIs to import as landmarks
 */
async function getAvailablePois() {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const poisRef = dbModule.ref(db, 'sessionPois');
    const snapshot = await dbModule.get(poisRef);
    
    if (!snapshot.exists()) {
        return [];
    }
    
    return Object.entries(snapshot.val()).map(([id, poi]) => ({
        id,
        ...poi
    }));
}

/**
 * Set game mode (landmarks or locationList)
 * @param {string} gameId - Game code
 * @param {string} mode - 'landmarks' | 'locationList'
 */
async function setGameMode(gameId, mode) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    // Update game mode
    await updateGameSettings(gameId, { gameMode: mode });
    
    // Auto-clear the other mode's data
    if (mode === 'locationList') {
        // Clear landmarks
        const game = await getGame(gameId);
        if (game.landmarks) {
            const landmarksRef = dbModule.ref(db, `games/${gameId}/landmarks`);
            await dbModule.remove(landmarksRef);
        }
    } else {
        // Clear location list
        const game = await getGame(gameId);
        if (game.locationList) {
            const locationListRef = dbModule.ref(db, `games/${gameId}/locationList`);
            await dbModule.remove(locationListRef);
        }
        // Clear location list settings
        await updateGameSettings(gameId, {
            locationListSettings: {
                count: 0,
                visibleInLobby: false,
                selectedLocationIds: []
            }
        });
    }
    
    return { success: true };
}

/**
 * Set location list count
 * @param {string} gameId - Game code
 * @param {number} count - Number of locations (2-15)
 */
async function setLocationListCount(gameId, count) {
    if (count < 2 || count > 15) {
        return { success: false, error: 'Location count must be between 2 and 15' };
    }
    
    const game = await getGame(gameId);
    const currentSettings = game.settings?.locationListSettings || {};
    
    await updateGameSettings(gameId, {
        locationListSettings: {
            ...currentSettings,
            count: count
        }
    });
    
    return { success: true };
}

/**
 * Set location list - saves selected locations to game
 * @param {string} gameId - Game code
 * @param {Array<string>} locationIds - Array of location IDs (from POIs or landmarks)
 */
async function setLocationList(gameId, locationIds) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    // First, get all available locations (POIs + game landmarks)
    const pois = await getAvailablePois();
    const game = await getGame(gameId);
    const gameLandmarks = game.landmarks ? Object.values(game.landmarks) : [];
    
    // Build a map of all available locations
    const locationMap = new Map();
    
    // Add POIs
    pois.forEach(poi => {
        locationMap.set(poi.id, {
            id: poi.id,
            name: poi.name,
            lat: poi.lat,
            lng: poi.lng,
            address: poi.address || '',
            description: poi.description || '',
            source: 'poi'
        });
    });
    
    // Add game landmarks
    gameLandmarks.forEach(landmark => {
        locationMap.set(landmark.id, {
            id: landmark.id,
            name: landmark.name,
            lat: landmark.lat,
            lng: landmark.lng,
            address: landmark.address || '',
            description: landmark.description || '',
            source: 'landmark'
        });
    });
    
    // Clear existing location list
    const locationListRef = dbModule.ref(db, `games/${gameId}/locationList`);
    await dbModule.remove(locationListRef);
    
    // Add selected locations
    const locationListData = {};
    for (const locationId of locationIds) {
        const location = locationMap.get(locationId);
        if (location) {
            locationListData[locationId] = {
                id: location.id,
                name: location.name,
                lat: location.lat,
                lng: location.lng,
                address: location.address,
                description: location.description,
                source: location.source,
                visitedBy: []
            };
        }
    }
    
    await dbModule.set(locationListRef, locationListData);
    
    // Update settings with selected IDs
    await updateGameSettings(gameId, {
        locationListSettings: {
            ...game.settings?.locationListSettings,
            selectedLocationIds: locationIds
        }
    });
    
    // Set game mode to locationList
    await setGameMode(gameId, 'locationList');
    
    return { success: true, locations: locationListData };
}

/**
 * Get location list for a game
 * @param {string} gameId - Game code
 * @returns {Promise<object>} Location list object
 */
async function getLocationList(gameId) {
    const game = await getGame(gameId);
    return game.locationList || {};
}

/**
 * Mark a location as visited by a player
 * @param {string} gameId - Game code
 * @param {string} locationId - Location ID
 * @param {string} username - Player who visited
 */
async function visitLocation(gameId, locationId, username) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const game = await getGame(gameId);
    const location = game.locationList?.[locationId];
    
    if (!location) {
        return { success: false, error: 'Location not found' };
    }
    
    // Check if already visited
    const visitedBy = location.visitedBy || [];
    if (visitedBy.includes(username)) {
        return { success: false, error: 'Already visited this location' };
    }
    
    // Add to visited list
    visitedBy.push(username);
    await updateLocation(gameId, locationId, { visitedBy });
    
    // Add to player's visited locations
    const player = game.players?.[username];
    const playerVisited = player?.visitedLocations || [];
    if (!playerVisited.includes(locationId)) {
        playerVisited.push(locationId);
        await updatePlayer(gameId, username, { visitedLocations: playerVisited });
    }
    
    // Log event
    await logGameEvent(gameId, 'location_visited', {
        username,
        locationId,
        locationName: location.name
    });
    
    // Check win condition
    await checkLocationListWinCondition(gameId);
    
    return { success: true };
}

/**
 * Update a location in the location list
 * @param {string} gameId - Game code
 * @param {string} locationId - Location ID
 * @param {object} updates - Data to update
 */
async function updateLocation(gameId, locationId, updates) {
    const db = await getDb();
    const dbModule = await loadGameModule();
    
    const locationRef = dbModule.ref(db, `games/${gameId}/locationList/${locationId}`);
    await dbModule.update(locationRef, updates);
}

/**
 * Check if blue team has won by visiting all locations
 * @param {string} gameId - Game code
 */
async function checkLocationListWinCondition(gameId) {
    const game = await getGame(gameId);
    
    if (game.settings?.gameMode !== 'locationList') {
        return;
    }
    
    const locationList = game.locationList || {};
    const locationIds = Object.keys(locationList);
    
    if (locationIds.length === 0) {
        return;
    }
    
    // Get all blue team players
    const players = game.players || {};
    const blueTeamPlayers = Object.values(players).filter(p => p.team === TeamType.HIDERS);
    
    if (blueTeamPlayers.length === 0) {
        return;
    }
    
    // Check if all locations have been visited by at least one blue team player
    const allVisited = locationIds.every(locationId => {
        const location = locationList[locationId];
        const visitedBy = location.visitedBy || [];
        // Check if any blue team player has visited this location
        return blueTeamPlayers.some(player => visitedBy.includes(player.username));
    });
    
    if (allVisited) {
        await endGame(gameId, TeamType.HIDERS, 'Blue team visited all locations');
    }
}

/**
 * Get all available locations (POIs + game landmarks)
 * @param {string} gameId - Game code
 * @returns {Promise<Array>} Array of available locations
 */
async function getAllAvailableLocations(gameId) {
    const pois = await getAvailablePois();
    const game = await getGame(gameId);
    const gameLandmarks = game.landmarks ? Object.values(game.landmarks) : [];
    
    const locations = [];
    
    // Add POIs
    pois.forEach(poi => {
        locations.push({
            id: poi.id,
            name: poi.name,
            lat: poi.lat,
            lng: poi.lng,
            address: poi.address || '',
            description: poi.description || '',
            source: 'poi'
        });
    });
    
    // Add game landmarks
    gameLandmarks.forEach(landmark => {
        locations.push({
            id: landmark.id,
            name: landmark.name,
            lat: landmark.lat,
            lng: landmark.lng,
            address: landmark.address || '',
            description: landmark.description || '',
            source: 'landmark'
        });
    });
    
    return locations;
}

// Export to global scope
window.GameManager = {
    // Constants
    GameStatus,
    TeamType,
    DEFAULT_GAME_SETTINGS,
    
    // Game lifecycle
    createGame,
    joinGame,
    leaveGame,
    deleteGame,
    getGame,
    startGame,
    endGame,
    canStartGame,
    
    // Settings
    updateGameSettings,
    
    // Players
    updatePlayer,
    setPlayerReady,
    setPlayerTeam,
    
    // Landmarks
    addLandmark,
    removeLandmark,
    updateLandmark,
    visitLandmark,
    importLandmarksFromPois,
    getAvailablePois,
    
    // Location List
    setGameMode,
    setLocationListCount,
    setLocationList,
    getLocationList,
    visitLocation,
    updateLocation,
    checkLocationListWinCondition,
    getAllAvailableLocations,
    
    // Events & Chat
    logGameEvent,
    sendChatMessage,
    
    // Listeners
    listenToGame,
    listenToPlayers,
    listenToChat,
    listenToEvents,
    cleanupGameListeners,
    
    // Utilities
    generateGameCode
};

