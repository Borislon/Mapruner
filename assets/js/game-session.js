// Game Session Module - Handles game room creation, joining, and player management
// Now uses GameManager as the single source of truth for game state

const GameSession = (function() {
    'use strict';

    // Constants
    const ROOM_CODE_LENGTH = 6;
    const MAX_PLAYERS = 10;

    // State
    const state = {
        currentRoom: null,  // gameId from GameManager
        isHost: false,
        players: new Map(),
        unsubscribeFunctions: [],
        isReady: false,
        gameStatus: null    // 'lobby' | 'in_progress' | 'finished'
    };

    // UI Elements Cache
    const ui = {
        createBtn: null,
        joinBtn: null,
        lobbyModal: null,
        joinModal: null,
        roomCodeText: null,
        playersList: null,
        playerCount: null,
        lobbyReadyBtn: null,
        joinCodeInput: null,
        joinError: null
    };

    /**
     * Initialize UI element references
     */
    function cacheUIElements() {
        ui.createBtn = document.getElementById('createGameBtn');
        ui.joinBtn = document.getElementById('joinGameBtn');
        ui.lobbyModal = document.getElementById('gameLobbyModal');
        ui.joinModal = document.getElementById('joinGameModal');
        ui.roomCodeText = document.getElementById('roomCodeText');
        ui.playersList = document.getElementById('lobbyPlayersList');
        ui.playerCount = document.getElementById('playerCount');
        ui.lobbyReadyBtn = document.getElementById('lobbyReadyBtn');
        ui.leaveBtn = document.getElementById('leaveGameBtn');
        ui.closeLobbyBtn = document.getElementById('closeLobbyBtn');
        ui.copyCodeBtn = document.getElementById('copyCodeBtn');
        ui.joinCodeInput = document.getElementById('joinCodeInput');
        ui.joinError = document.getElementById('joinError');
        ui.joinForm = document.getElementById('joinGameForm');
        ui.cancelJoinBtn = document.getElementById('cancelJoinBtn');
    }

    /**
     * Setup event listeners
     */
    function setupEventListeners() {
        if (ui.createBtn) {
            ui.createBtn.addEventListener('click', handleCreateGame);
        }

        if (ui.joinBtn) {
            ui.joinBtn.addEventListener('click', showJoinModal);
        }

        if (ui.lobbyReadyBtn) {
            ui.lobbyReadyBtn.addEventListener('click', handleReadyClick);
        }

        if (ui.leaveBtn) {
            ui.leaveBtn.addEventListener('click', leaveGame);
        }

        // Close button now just hides the modal (does NOT leave the game)
        if (ui.closeLobbyBtn) {
            ui.closeLobbyBtn.addEventListener('click', hideLobbyModal);
        }

        if (ui.copyCodeBtn) {
            ui.copyCodeBtn.addEventListener('click', copyRoomCode);
        }

        if (ui.joinForm) {
            ui.joinForm.addEventListener('submit', handleJoinSubmit);
        }

        if (ui.cancelJoinBtn) {
            ui.cancelJoinBtn.addEventListener('click', hideJoinModal);
        }

        // Auto-uppercase room code input
        if (ui.joinCodeInput) {
            ui.joinCodeInput.addEventListener('input', (e) => {
                e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
            });
        }
    }

    /**
     * Create a new game using GameManager
     */
    async function handleCreateGame() {
        const currentUser = window.AppState?.currentUser;
        if (!currentUser) {
            showError('Please login first to create a game.');
            return;
        }

        // Get Firebase UID
        const firebaseUid = window.AppState?.firebaseUid || currentUser.odeid || 'anonymous';

        try {
            // Safely disable button if it exists
            if (ui.createBtn) {
                ui.createBtn.disabled = true;
                ui.createBtn.textContent = 'Creating...';
            }

            // Create game via GameManager (uses /games/{gameId})
            const result = await window.GameManager.createGame(
                currentUser.username,
                firebaseUid,
                null, // gameName - auto-generated
                { minPlayers: 1 } // Allow single player for host-only start
            );

            const gameId = result.gameId;

            // Update local state
            state.currentRoom = gameId;
            state.isHost = true;
            state.isReady = false;
            state.gameStatus = 'lobby';
            state.players.clear();

            // Setup realtime listeners via GameManager
            await setupGameListeners(gameId);

            // Show lobby with the game code
            showLobbyModal(gameId);

            console.log(`Game created via GameManager: ${gameId}`);

        } catch (error) {
            console.error('Error creating game:', error);
            showError('Failed to create game: ' + (error.message || 'Unknown error'));
        } finally {
            // Safely re-enable button if it exists
            if (ui.createBtn) {
                ui.createBtn.disabled = false;
                ui.createBtn.innerHTML = '<span class="game-btn-icon">🎮</span> Create Game';
            }
        }
    }

    /**
     * Show join game modal
     */
    function showJoinModal() {
        const currentUser = window.AppState?.currentUser;
        if (!currentUser) {
            showError('Please login first to join a game.');
            return;
        }

        if (ui.joinModal) {
            ui.joinModal.classList.add('active');
            ui.joinModal.setAttribute('aria-hidden', 'false');
            if (ui.joinCodeInput) {
                ui.joinCodeInput.value = '';
                ui.joinCodeInput.focus();
            }
            if (ui.joinError) {
                ui.joinError.style.display = 'none';
            }
        }
    }

    /**
     * Hide join game modal
     */
    function hideJoinModal() {
        if (ui.joinModal) {
            ui.joinModal.classList.remove('active');
            ui.joinModal.setAttribute('aria-hidden', 'true');
        }
    }

    /**
     * Handle join form submission - uses GameManager.joinGame
     */
    async function handleJoinSubmit(event) {
        event.preventDefault();

        const currentUser = window.AppState?.currentUser;
        if (!currentUser) {
            showJoinError('Please login first.');
            return;
        }

        const gameId = ui.joinCodeInput?.value.trim().toUpperCase();
        if (!gameId || gameId.length !== ROOM_CODE_LENGTH) {
            showJoinError('Please enter a valid 6-character game code.');
            return;
        }

        const firebaseUid = window.AppState?.firebaseUid || currentUser.odeid || 'anonymous';

        try {
            const submitBtn = document.getElementById('joinSubmitBtn');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Joining...';
            }

            // Debug: fetch game data before attempting to join
            const gamePreCheck = await window.GameManager.getGame(gameId);
            console.log(`[handleJoinSubmit] Pre-check game ${gameId}:`, gamePreCheck);
            if (gamePreCheck) {
                console.log(`[handleJoinSubmit] Game status: "${gamePreCheck.status}", type: ${typeof gamePreCheck.status}`);
            }

            // Join via GameManager
            const result = await window.GameManager.joinGame(gameId, currentUser.username, firebaseUid);
            console.log(`[handleJoinSubmit] Join result:`, result);
            
            if (!result.success) {
                showJoinError(result.error || 'Failed to join game.');
                return;
            }

            // Get game data to check host status
            const game = await window.GameManager.getGame(gameId);
            
            if (!game) {
                showJoinError('Game not found after joining.');
                return;
            }

            // Update local state
            state.currentRoom = gameId;
            state.isHost = game.hostId === currentUser.username;
            state.isReady = game.players?.[currentUser.username]?.ready || false;
            state.gameStatus = game.status;
            state.players.clear();

            // Populate players from game data
            if (game.players) {
                Object.entries(game.players).forEach(([username, data]) => {
                    state.players.set(username, data);
                });
            }

            // Setup listeners
            await setupGameListeners(gameId);

            // Hide join modal, show lobby
            hideJoinModal();
            showLobbyModal(gameId);

            console.log(`Joined game via GameManager: ${gameId}`);

        } catch (error) {
            console.error('Error joining game:', error);
            showJoinError('Failed to join game. Please try again.');
        } finally {
            const submitBtn = document.getElementById('joinSubmitBtn');
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Join Game';
            }
        }
    }

    /**
     * Show join error
     */
    function showJoinError(message) {
        if (ui.joinError) {
            ui.joinError.textContent = message;
            ui.joinError.style.display = 'block';
        }
    }

    /**
     * Show lobby modal
     */
    function showLobbyModal(gameId) {
        if (ui.lobbyModal) {
            ui.lobbyModal.classList.add('active');
            ui.lobbyModal.setAttribute('aria-hidden', 'false');
        }

        if (ui.roomCodeText) {
            ui.roomCodeText.textContent = gameId;
        }

        updateLobbyReadyButton();
        renderPlayersList();
    }

    /**
     * Hide lobby modal (does NOT leave the game)
     */
    function hideLobbyModal() {
        if (ui.lobbyModal) {
            ui.lobbyModal.classList.remove('active');
            ui.lobbyModal.setAttribute('aria-hidden', 'true');
        }
    }

    /**
     * Setup realtime listeners for game via GameManager
     */
    async function setupGameListeners(gameId) {
        // Clean up existing listeners
        cleanupListeners();

        try {
            // Listen to game state changes (including status transitions)
            const gameUnsub = await window.GameManager.listenToGame(gameId, (gameData) => {
                if (!gameData) {
                    // Game was deleted
                    handleGameDeleted();
                    return;
                }

                state.gameStatus = gameData.status;

                // If game transitioned to in_progress, handle game start
                if (gameData.status === 'in_progress') {
                    handleGameStarted(gameData);
                }
            });
            if (gameUnsub) {
                state.unsubscribeFunctions.push(gameUnsub);
            }

            // Listen to player changes
            const playerUnsubs = await window.GameManager.listenToPlayers(
                gameId,
                // onPlayerAdded
                (username, playerData) => {
                    state.players.set(username, playerData);
                    renderPlayersList();
                },
                // onPlayerChanged
                (username, playerData) => {
                    state.players.set(username, playerData);
                    renderPlayersList();
                },
                // onPlayerRemoved
                (username) => {
                    state.players.delete(username);
                    renderPlayersList();
                    
                    // Check if current user was removed
                    const currentUser = window.AppState?.currentUser;
                    if (currentUser && username === currentUser.username) {
                        handleKickedFromGame();
                    }
                }
            );

            if (Array.isArray(playerUnsubs)) {
                state.unsubscribeFunctions.push(...playerUnsubs);
            }
        } catch (error) {
            console.error('Error setting up game listeners:', error);
        }
    }

    /**
     * Clean up listeners
     */
    function cleanupListeners() {
        state.unsubscribeFunctions.forEach(unsub => {
            if (typeof unsub === 'function') {
                unsub();
            }
        });
        state.unsubscribeFunctions = [];
        
        // Also cleanup GameManager's internal listeners
        window.GameManager?.cleanupGameListeners?.();
    }

    /**
     * Render players list
     */
    function renderPlayersList() {
        if (!ui.playersList) return;

        const playerCount = state.players.size;
        
        if (ui.playerCount) {
            ui.playerCount.textContent = `(${playerCount}/${MAX_PLAYERS})`;
        }

        if (playerCount === 0) {
            ui.playersList.innerHTML = '<p class="empty-state">Waiting for players...</p>';
            return;
        }

        const currentUser = window.AppState?.currentUser;
        const fragment = document.createDocumentFragment();

        // Sort: host first, then by join time
        const sortedPlayers = Array.from(state.players.entries())
            .sort((a, b) => {
                // Check if player is host by comparing username to hostId
                const aIsHost = a[0] === getHostId();
                const bIsHost = b[0] === getHostId();
                if (aIsHost) return -1;
                if (bIsHost) return 1;
                return (a[1].joinedAt || 0) - (b[1].joinedAt || 0);
            });

        sortedPlayers.forEach(([username, player]) => {
            const isCurrentUser = currentUser && currentUser.username === username;
            const isPlayerHost = username === getHostId();
            
            const playerItem = document.createElement('div');
            playerItem.className = 'lobby-player-item' + (isCurrentUser ? ' is-you' : '');

            // GameManager uses 'ready' not 'isReady'
            const isReady = player.ready || player.isReady;
            const readyClass = isReady ? 'ready' : '';
            const readyText = isReady ? '✓ Ready' : 'Not Ready';
            const hostBadge = isPlayerHost ? '<span class="host-badge">👑 Host</span>' : '';
            const youBadge = isCurrentUser ? '<span class="you-badge">You</span>' : '';

            playerItem.innerHTML = `
                <div class="lobby-player-info">
                    <span class="lobby-player-avatar">${escapeHtml(player.avatar || '🙂')}</span>
                    <span class="lobby-player-name">${escapeHtml(username)}</span>
                    ${hostBadge}
                    ${youBadge}
                </div>
                <div class="lobby-player-status ${readyClass}">${readyText}</div>
            `;

            fragment.appendChild(playerItem);
        });

        ui.playersList.innerHTML = '';
        ui.playersList.appendChild(fragment);
    }

    /**
     * Get the host ID from game data (cached or fetched)
     */
    function getHostId() {
        // We could cache this, but for now just check AppState
        // The host is whoever created the game
        return state.isHost ? window.AppState?.currentUser?.username : null;
    }

    /**
     * Handle Ready button click
     * For host: sets ready and immediately starts the game
     * For non-host: just toggles ready status
     */
    async function handleReadyClick() {
        if (!state.currentRoom) return;

        const currentUser = window.AppState?.currentUser;
        if (!currentUser) return;

        try {
            // Disable button during operation
            if (ui.lobbyReadyBtn) {
                ui.lobbyReadyBtn.disabled = true;
            }

            if (state.isHost) {
                // Host clicking ready = start the game immediately
                state.isReady = true;
                updateLobbyReadyButton();

                // Set ready status first
                await window.GameManager.setPlayerReady(state.currentRoom, currentUser.username, true);

                // Then start the game
                const result = await window.GameManager.startGame(state.currentRoom);
                
                if (!result.success) {
                    // Revert ready status on failure
                    state.isReady = false;
                    updateLobbyReadyButton();
                    showError('Failed to start game: ' + (result.error || 'Unknown error'));
                    return;
                }

                // Game started successfully - the listenToGame callback will handle UI transition
                console.log('Game started by host!');

            } else {
                // Non-host: just toggle ready status
                state.isReady = !state.isReady;
                updateLobbyReadyButton();

                await window.GameManager.setPlayerReady(state.currentRoom, currentUser.username, state.isReady);
            }
        } catch (error) {
            console.error('Error handling ready click:', error);
            // Revert on error
            state.isReady = !state.isReady;
            updateLobbyReadyButton();
            showError('Failed to update status: ' + error.message);
        } finally {
            if (ui.lobbyReadyBtn) {
                ui.lobbyReadyBtn.disabled = false;
            }
        }
    }

    /**
     * Update lobby ready button UI
     */
    function updateLobbyReadyButton() {
        if (!ui.lobbyReadyBtn) return;

        if (state.isHost) {
            // Host button says "Start Game" instead of "I'm Ready"
            if (state.isReady) {
                ui.lobbyReadyBtn.textContent = 'Starting...';
                ui.lobbyReadyBtn.classList.add('ready');
            } else {
                ui.lobbyReadyBtn.textContent = "🚀 Start Game";
                ui.lobbyReadyBtn.classList.remove('ready');
            }
        } else {
            // Non-host sees regular ready toggle
            if (state.isReady) {
                ui.lobbyReadyBtn.textContent = '✓ Ready';
                ui.lobbyReadyBtn.classList.add('ready');
            } else {
                ui.lobbyReadyBtn.textContent = "I'm Ready";
                ui.lobbyReadyBtn.classList.remove('ready');
            }
        }
    }

    /**
     * Leave the current game (uses GameManager.leaveGame)
     */
    async function leaveGame() {
        if (!state.currentRoom) {
            hideLobbyModal();
            return;
        }

        const currentUser = window.AppState?.currentUser;
        if (!currentUser) {
            resetState();
            hideLobbyModal();
            return;
        }

        try {
            // Use GameManager to leave (handles host leaving = delete game)
            await window.GameManager.leaveGame(state.currentRoom, currentUser.username);
        } catch (error) {
            console.error('Error leaving game:', error);
        }

        resetState();
        hideLobbyModal();
    }

    /**
     * Copy room code to clipboard
     */
    async function copyRoomCode() {
        if (!state.currentRoom) return;

        try {
            await navigator.clipboard.writeText(state.currentRoom);
            
            // Visual feedback
            if (ui.copyCodeBtn) {
                const originalText = ui.copyCodeBtn.textContent;
                ui.copyCodeBtn.textContent = '✓';
                setTimeout(() => {
                    ui.copyCodeBtn.textContent = originalText;
                }, 1500);
            }
        } catch (error) {
            console.error('Failed to copy room code:', error);
            // Fallback for older browsers
            const textArea = document.createElement('textarea');
            textArea.value = state.currentRoom;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
        }
    }

    /**
     * Handle being kicked from game
     */
    function handleKickedFromGame() {
        resetState();
        hideLobbyModal();
        showError('You have been removed from the game.');
    }

    /**
     * Handle game being deleted
     */
    function handleGameDeleted() {
        resetState();
        hideLobbyModal();
        showError('The game has been closed by the host.');
    }

    /**
     * Handle game transitioning to in_progress
     */
    function handleGameStarted(gameData) {
        console.log('Game started! Transitioning to play mode...', gameData);
        
        // Hide the lobby modal
        hideLobbyModal();

        // Notify app that game has started
        if (typeof window.onGameStarted === 'function') {
            window.onGameStarted(state.currentRoom, gameData);
        }

        // Dispatch custom event for other modules to listen
        window.dispatchEvent(new CustomEvent('gameStarted', { 
            detail: { 
                gameId: state.currentRoom, 
                gameData: gameData 
            } 
        }));
    }

    /**
     * Reset state
     */
    function resetState() {
        cleanupListeners();
        state.currentRoom = null;
        state.isHost = false;
        state.isReady = false;
        state.gameStatus = null;
        state.players.clear();
    }

    /**
     * Show error message
     */
    function showError(message) {
        if (typeof window.showError === 'function') {
            window.showError(message);
        } else {
            alert(message);
        }
    }

    /**
     * Escape HTML to prevent XSS
     */
    function escapeHtml(text) {
        if (typeof text !== 'string') return '';
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        };
        return text.replace(/[&<>"']/g, (char) => map[char]);
    }

    /**
     * Get current game ID
     */
    function getCurrentRoom() {
        return state.currentRoom;
    }

    /**
     * Check if user is currently in a game
     */
    function isInGame() {
        return state.currentRoom !== null;
    }

    /**
     * Get current game status
     */
    function getGameStatus() {
        return state.gameStatus;
    }

    /**
     * Re-open the lobby modal if in a game
     */
    function reopenLobby() {
        if (state.currentRoom && state.gameStatus === 'lobby') {
            showLobbyModal(state.currentRoom);
        }
    }

    /**
     * Initialize the game session module
     */
    function init() {
        cacheUIElements();
        setupEventListeners();
        console.log('GameSession module initialized (using GameManager)');
    }

    // Public API
    return {
        init,
        getCurrentRoom,
        isInGame,
        getGameStatus,
        leaveGame,
        resetState,
        reopenLobby,
        hideLobbyModal,
        // Expose these for external callers (e.g., Game Choice Modal)
        createGame: handleCreateGame,
        showJoinModal: showJoinModal
    };

})();

// Export to global scope
window.GameSession = GameSession;

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => GameSession.init());
} else {
    GameSession.init();
}
