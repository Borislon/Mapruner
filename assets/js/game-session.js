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
        gameStatus: null,    // 'lobby' | 'in_progress' | 'finished'
        // Team state
        teamAssignmentMode: 'manual', // 'manual' | 'random'
        teamsHidden: false,
        draggedPlayer: null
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
        joinError: null,
        // Team UI elements
        teamControls: null,
        manualTeamBtn: null,
        randomTeamBtn: null,
        hideTeamsToggle: null,
        teamsContainer: null,
        bluePlayersList: null,
        redPlayersList: null,
        unassignedPlayersList: null,
        teamsHiddenOverlay: null,
        teamsHiddenBadge: null,
        blueTeamCount: null,
        redTeamCount: null,
        unassignedCount: null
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
        
        // Team UI elements
        ui.teamControls = document.getElementById('gameSettingsSection');
        ui.manualTeamBtn = document.getElementById('manualTeamBtn');
        ui.randomTeamBtn = document.getElementById('randomTeamBtn');
        ui.hideTeamsToggle = document.getElementById('hideTeamsToggle');
        ui.teamsContainer = document.getElementById('teamsContainer');
        ui.bluePlayersList = document.getElementById('bluePlayersList');
        ui.redPlayersList = document.getElementById('redPlayersList');
        ui.unassignedPlayersList = document.getElementById('unassignedPlayersList');
        ui.teamsHiddenOverlay = document.getElementById('teamsHiddenOverlay');
        ui.teamsHiddenBadge = document.getElementById('teamsHiddenBadge');
        ui.blueTeamCount = document.getElementById('blueTeamCount');
        ui.redTeamCount = document.getElementById('redTeamCount');
        ui.unassignedCount = document.getElementById('unassignedCount');
        
        // Location controls
        ui.locationsBtn = document.getElementById('locationsBtn');
        ui.locationSetsBtn = document.getElementById('locationSetsBtn');
        ui.showLocationListToggle = document.getElementById('showLocationListToggle');
        
        // Location Sets modal UI elements
        ui.locationSetsModal = document.getElementById('locationSetsModal');
        ui.locationSetsList = document.getElementById('locationSetsList');
        ui.addLocationSetBtn = document.getElementById('addLocationSetBtn');
        ui.closeLocationSetsBtn = document.getElementById('closeLocationSetsBtn');
        
        // Add Location Set modals
        ui.addLocationSetCountModal = document.getElementById('addLocationSetCountModal');
        ui.addLocationSetCountInput = document.getElementById('addLocationSetCountInput');
        ui.addLocationSetCountValue = document.getElementById('addLocationSetCountValue');
        ui.addLocationSetCountForm = document.getElementById('addLocationSetCountForm');
        ui.locationSetNameInput = document.getElementById('locationSetNameInput');
        ui.cancelAddLocationSetCountBtn = document.getElementById('cancelAddLocationSetCountBtn');
        ui.continueAddLocationSetCountBtn = document.getElementById('continueAddLocationSetCountBtn');
        
        ui.addLocationSetSelectionModal = document.getElementById('addLocationSetSelectionModal');
        ui.addLocationSetSelectionList = document.getElementById('addLocationSetSelectionList');
        ui.addLocationSetSelectionCount = document.getElementById('addLocationSetSelectionCount');
        ui.addLocationSetSelectionRequired = document.getElementById('addLocationSetSelectionRequired');
        ui.addLocationSetRandomBtn = document.getElementById('addLocationSetRandomBtn');
        ui.addLocationSetClearBtn = document.getElementById('addLocationSetClearBtn');
        ui.addLocationSetCustomBtn = document.getElementById('addLocationSetCustomBtn');
        ui.cancelAddLocationSetSelectionBtn = document.getElementById('cancelAddLocationSetSelectionBtn');
        ui.doneAddLocationSetSelectionBtn = document.getElementById('doneAddLocationSetSelectionBtn');
        
        // Location modal UI elements
        ui.locationCountModal = document.getElementById('locationCountModal');
        ui.locationCountInput = document.getElementById('locationCountInput');
        ui.locationCountValue = document.getElementById('locationCountValue');
        ui.locationCountForm = document.getElementById('locationCountForm');
        ui.cancelLocationCountBtn = document.getElementById('cancelLocationCountBtn');
        ui.continueLocationCountBtn = document.getElementById('continueLocationCountBtn');
        
        ui.locationSelectionModal = document.getElementById('locationSelectionModal');
        ui.locationSelectionList = document.getElementById('locationSelectionList');
        ui.locationSelectionCount = document.getElementById('locationSelectionCount');
        ui.locationSelectionRequired = document.getElementById('locationSelectionRequired');
        ui.randomLocationBtn = document.getElementById('randomLocationBtn');
        ui.clearLocationBtn = document.getElementById('clearLocationBtn');
        ui.customLocationBtn = document.getElementById('customLocationBtn');
        ui.cancelLocationSelectionBtn = document.getElementById('cancelLocationSelectionBtn');
        ui.doneLocationSelectionBtn = document.getElementById('doneLocationSelectionBtn');
        
        // Custom location modal UI elements
        ui.customLocationModal = document.getElementById('customLocationModal');
        ui.customLocationForm = document.getElementById('customLocationForm');
        ui.closeCustomLocationBtn = document.getElementById('closeCustomLocationBtn');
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
        
        // Team control event listeners
        if (ui.manualTeamBtn) {
            ui.manualTeamBtn.addEventListener('click', () => setTeamMode('manual'));
        }
        
        if (ui.randomTeamBtn) {
            ui.randomTeamBtn.addEventListener('click', handleRandomTeamAssignment);
        }
        
        if (ui.hideTeamsToggle) {
            ui.hideTeamsToggle.addEventListener('change', handleHideTeamsToggle);
        }
        
        if (ui.locationsBtn) {
            ui.locationsBtn.addEventListener('click', showLocationCountModal);
        }
        
        if (ui.locationSetsBtn) {
            ui.locationSetsBtn.addEventListener('click', showLocationSetsModal);
        }
        
        if (ui.showLocationListToggle) {
            ui.showLocationListToggle.addEventListener('change', handleShowLocationListToggle);
        }
        
        // Location Sets modal events
        if (ui.addLocationSetBtn) {
            ui.addLocationSetBtn.addEventListener('click', showAddLocationSetCountModal);
        }
        
        if (ui.closeLocationSetsBtn) {
            ui.closeLocationSetsBtn.addEventListener('click', hideLocationSetsModal);
        }
        
        // Add Location Set count modal events
        if (ui.addLocationSetCountInput) {
            ui.addLocationSetCountInput.addEventListener('input', (e) => {
                if (ui.addLocationSetCountValue) {
                    ui.addLocationSetCountValue.textContent = e.target.value;
                }
            });
        }
        
        if (ui.addLocationSetCountForm) {
            ui.addLocationSetCountForm.addEventListener('submit', handleAddLocationSetCountSubmit);
        }
        
        if (ui.cancelAddLocationSetCountBtn) {
            ui.cancelAddLocationSetCountBtn.addEventListener('click', hideAddLocationSetCountModal);
        }
        
        // Add Location Set selection modal events
        if (ui.addLocationSetRandomBtn) {
            ui.addLocationSetRandomBtn.addEventListener('click', handleAddLocationSetRandom);
        }
        
        if (ui.addLocationSetClearBtn) {
            ui.addLocationSetClearBtn.addEventListener('click', handleAddLocationSetClear);
        }
        
        if (ui.addLocationSetCustomBtn) {
            ui.addLocationSetCustomBtn.addEventListener('click', () => {
                if (ui.customLocationModal) {
                    ui.customLocationModal.classList.add('active');
                    ui.customLocationModal.setAttribute('aria-hidden', 'false');
                }
            });
        }
        
        if (ui.cancelAddLocationSetSelectionBtn) {
            ui.cancelAddLocationSetSelectionBtn.addEventListener('click', hideAddLocationSetSelectionModal);
        }
        
        if (ui.doneAddLocationSetSelectionBtn) {
            ui.doneAddLocationSetSelectionBtn.addEventListener('click', handleAddLocationSetDone);
        }
        
        // Setup drag and drop for team columns
        setupTeamDragAndDrop();
        
        // Location modal event listeners
        if (ui.locationCountInput) {
            ui.locationCountInput.addEventListener('input', (e) => {
                if (ui.locationCountValue) {
                    ui.locationCountValue.textContent = e.target.value;
                }
            });
        }
        
        if (ui.locationCountForm) {
            ui.locationCountForm.addEventListener('submit', handleLocationCountSubmit);
        }
        
        if (ui.cancelLocationCountBtn) {
            ui.cancelLocationCountBtn.addEventListener('click', hideLocationCountModal);
        }
        
        if (ui.randomLocationBtn) {
            ui.randomLocationBtn.addEventListener('click', handleRandomLocationSelection);
        }
        
        if (ui.clearLocationBtn) {
            ui.clearLocationBtn.addEventListener('click', handleClearLocationSelection);
        }
        
        if (ui.customLocationBtn) {
            ui.customLocationBtn.addEventListener('click', showCustomLocationModal);
        }
        
        if (ui.cancelLocationSelectionBtn) {
            ui.cancelLocationSelectionBtn.addEventListener('click', hideLocationSelectionModal);
        }
        
        // Custom location modal event listeners
        if (ui.closeCustomLocationBtn) {
            ui.closeCustomLocationBtn.addEventListener('click', hideCustomLocationModal);
        }
        
        if (ui.customLocationForm) {
            ui.customLocationForm.addEventListener('submit', handleCustomLocationSubmit);
        }
        
        if (ui.doneLocationSelectionBtn) {
            ui.doneLocationSelectionBtn.addEventListener('click', handleLocationListDone);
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

        // Get Firebase UID - use currentUserId which is the actual anonymous auth UID
        const firebaseUid = window.AppState?.currentUserId || 'anonymous';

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
            
            // Cache hostId for rendering
            setCachedHostId(currentUser.username);

            // Setup realtime listeners via GameManager
            await setupGameListeners(gameId);

            // Show lobby with the game code
            showLobbyModal(gameId);
            // Dispatch gameJoined event for visibility updates
            const gameData = await window.GameManager.getGame(gameId);
            window.dispatchEvent(new CustomEvent('gameJoined', {
                detail: { gameId, gameData }
            }));

        } catch (error) {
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

        // SECRET CODE VALIDATION: Check if code is the secret number
        const SECRET_CODE = '170225';
        if (gameId === SECRET_CODE) {
            const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
            
            if (isMobile) {
                // For mobile, write HTML directly to current window to bypass service worker routing
                // This prevents the service worker from serving index.html instead of secret-game.html
                hideJoinModal();
                
                const secretGameHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <meta name="description" content="Secret game with riddles and live location challenges">
    <title>Secret Game</title>
    <base href="${window.location.origin}/">
    <link rel="stylesheet" href="assets/css/secret-game.css?v=2.5">
</head>
<body>
    <div class="secret-game" id="secretGame">
        <header class="secret-header">
            <h1>Secret Game</h1>
            <div class="timer-display" id="timerDisplay">00:00</div>
        </header>

        <main class="secret-main">
            <section class="screen screen-home active" id="screenHome">
                <div class="card">
                    <h2>Secret Game Overview</h2>
                    <p class="body-text">Text text text. Describe the secret game content here.</p>
                    <p class="body-text">Text text text. Add extra context or rules here.</p>
                    <button class="btn btn-primary" id="startGameBtn" type="button">Start</button>
                </div>
            </section>

            <section class="screen screen-riddle" id="screenRiddle" aria-hidden="true">
                <div class="card">
                    <div class="riddle-progress-container" id="riddleProgressContainer">
                        <div class="riddle-progress-bar" id="riddleProgressBar"></div>
                    </div>
                    <div class="riddle-part" id="riddlePart1">Riddle riddle riddle</div>
                    <div class="riddle-part riddle-part-secondary" id="riddlePart2">Riddle riddle riddle</div>
                    <img class="riddle-image" id="riddleImage" alt="" style="display: none;">

                    <div class="riddle-action riddle-action-location" id="locationAction">
                        <div class="location-status" id="locationStatus">Press check to see how far you are.</div>
                        <button class="btn btn-secondary" id="checkLocationBtn" type="button">Check distance</button>
                        <button class="btn btn-primary" id="requestPermissionBtn" type="button" style="display: none;">Enable Location Access</button>
                        <button class="btn btn-skip" id="skipLocationBtn" type="button">Skip (Testing)</button>
                    </div>

                    <div class="riddle-action riddle-action-word" id="wordAction">
                        <input class="text-input" id="wordInput" type="text" autocomplete="off" placeholder="Type your answer..." />
                        <div class="input-hint" id="wordHint">Letters: 0</div>
                        <button class="btn btn-secondary" id="submitWordBtn" type="button">Next</button>
                    </div>

                    <div class="riddle-action riddle-action-puzzle" id="puzzleAction">
                        <div class="puzzle-grid" id="puzzleGrid"></div>
                        <div class="puzzle-pieces-row" id="puzzlePiecesRow"></div>
                        <button class="btn btn-secondary" id="checkPuzzleBtn" type="button">Check puzzle</button>
                    </div>

                    <div class="riddle-feedback" id="riddleFeedback" aria-live="polite"></div>
                </div>
            </section>

            <section class="screen screen-end" id="screenEnd" aria-hidden="true">
                <div class="card">
                    <h2 id="endScreenTitle">WAAA</h2>
                    <div class="results-summary" id="resultsSummary">
                        <div class="result-box" id="totalTimeBox">
                            <div class="result-label">Total Time (with penalties)</div>
                            <div class="result-value" id="totalTimeValue">00:00</div>
                        </div>
                        <div class="result-box" id="totalMistakesBox">
                            <div class="result-label">Total Mistakes</div>
                            <div class="result-value" id="totalMistakesValue">0</div>
                        </div>
                    </div>
                    <p class="body-text end-message" id="endMessage">Поздравления, ти усилено се бори и успя да се справиш с предизвикателствата изпречили се пред теб. Но небой се, след тази дълга рзхода идва време и за заслужена почивка сега вече можеш да се отдадеш на вкусотиите на Прясна Паста (без различни поръчки)</p>
                    <button class="btn btn-primary" id="backToGameBtn" type="button">Back to the game</button>
                </div>
            </section>
        </main>
    </div>

    <script src="assets/js/distance.js"></script>
    <script src="assets/js/geolocation.js"></script>
    <script src="assets/js/secret-game.js"></script>
    <script>
        // Auto-start the game when page loads
        window.addEventListener('DOMContentLoaded', function() {
            setTimeout(function() {
                const startBtn = document.getElementById('startGameBtn');
                if (startBtn) {
                    startBtn.click();
                }
            }, 100);
        });
    </script>
</body>
</html>`;
                
                // Write HTML directly to current document to bypass service worker routing
                document.open();
                document.write(secretGameHtml);
                document.close();
                
                return;
            }

            const secretWindow = window.open('about:blank', '_blank', 'width=1200,height=800');
            if (!secretWindow) {
                showJoinError('Please allow popups to access the secret game.');
            } else {
                const secretGameHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <meta name="description" content="Secret game overview and start screen">
    <title>Secret Game</title>
    <base href="${window.location.origin}/">
    <link rel="stylesheet" href="assets/css/secret-game.css?v=2.5">
</head>
<body>
    <div class="secret-game" id="secretGameHome">
        <header class="secret-header">
            <h1>Secret Game</h1>
            <div class="timer-display" id="timerDisplay">00:00</div>
        </header>

        <main class="secret-main">
            <section class="screen screen-home active" id="screenHome">
                <div class="card">
                    <h2>Secret Game Overview</h2>
                    <p class="body-text">Text text text. Describe the secret game content here.</p>
                    <p class="body-text">Text text text. Add rules or hints for players here.</p>
                    <button class="btn btn-primary" id="startGameBtn" type="button">Start</button>
                </div>
            </section>

            <section class="screen screen-riddle" id="screenRiddle" aria-hidden="true">
                <div class="card">
                    <div class="riddle-progress-container" id="riddleProgressContainer">
                        <div class="riddle-progress-bar" id="riddleProgressBar"></div>
                    </div>
                    <div class="riddle-part" id="riddlePart1">Riddle riddle riddle</div>
                    <div class="riddle-part riddle-part-secondary" id="riddlePart2">Riddle riddle riddle</div>
                    <img class="riddle-image" id="riddleImage" alt="" style="display: none;">

                    <div class="riddle-action riddle-action-location" id="locationAction">
                        <div class="location-status" id="locationStatus">Press check to see how far you are.</div>
                        <button class="btn btn-secondary" id="checkLocationBtn" type="button">Check distance</button>
                        <button class="btn btn-primary" id="requestPermissionBtn" type="button" style="display: none;">Enable Location Access</button>
                        <button class="btn btn-skip" id="skipLocationBtn" type="button">Skip (Testing)</button>
                    </div>

                    <div class="riddle-action riddle-action-word" id="wordAction">
                        <input class="text-input" id="wordInput" type="text" autocomplete="off" placeholder="Type your answer..." />
                        <div class="input-hint" id="wordHint">Letters: 0</div>
                        <button class="btn btn-secondary" id="submitWordBtn" type="button">Next</button>
                    </div>

                    <div class="riddle-action riddle-action-puzzle" id="puzzleAction">
                        <div class="puzzle-grid" id="puzzleGrid"></div>
                        <div class="puzzle-pieces-row" id="puzzlePiecesRow"></div>
                        <button class="btn btn-secondary" id="checkPuzzleBtn" type="button">Check puzzle</button>
                    </div>

                    <div class="riddle-feedback" id="riddleFeedback" aria-live="polite"></div>
                </div>
            </section>

            <section class="screen screen-end" id="screenEnd" aria-hidden="true">
                <div class="card">
                    <h2 id="endScreenTitle">WAAA</h2>
                    <div class="results-summary" id="resultsSummary">
                        <div class="result-box" id="totalTimeBox">
                            <div class="result-label">Total Time (with penalties)</div>
                            <div class="result-value" id="totalTimeValue">00:00</div>
                        </div>
                        <div class="result-box" id="totalMistakesBox">
                            <div class="result-label">Total Mistakes</div>
                            <div class="result-value" id="totalMistakesValue">0</div>
                        </div>
                    </div>
                    <p class="body-text end-message" id="endMessage">Поздравления, ти усилено се бори и успя да се справиш с предизвикателствата изпречили се пред теб. Но небой се, след тази дълга рзхода идва време и за заслужена почивка сега вече можеш да се отдадеш на вкусотиите на Прясна Паста (без различни поръчки)</p>
                    <button class="btn btn-primary" id="backToGameBtn" type="button">Back to the game</button>
                </div>
            </section>
        </main>
    </div>

    <script src="assets/js/distance.js"></script>
    <script src="assets/js/geolocation.js"></script>
    <script src="assets/js/secret-game.js"></script>
    <script>
        // Auto-start the game when page loads
        window.addEventListener('DOMContentLoaded', function() {
            setTimeout(function() {
                const startBtn = document.getElementById('startGameBtn');
                if (startBtn) {
                    startBtn.click();
                }
            }, 100);
        });
    </script>
</body>
</html>`;
                secretWindow.document.write(secretGameHtml);
                secretWindow.document.close();
                hideJoinModal();
            }
            return;
        }

        // Get Firebase UID - use currentUserId which is the actual anonymous auth UID
        const firebaseUid = window.AppState?.currentUserId || 'anonymous';

        try {
            const submitBtn = document.getElementById('joinSubmitBtn');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Joining...';
            }

            // Debug: fetch game data before attempting to join
            const gamePreCheck = await window.GameManager.getGame(gameId);
            if (gamePreCheck) {
            }

            // Join via GameManager
            const result = await window.GameManager.joinGame(gameId, currentUser.username, firebaseUid);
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
            state.teamsHidden = game.settings?.teamsHidden || false;
            state.players.clear();
            
            // Cache hostId for rendering
            setCachedHostId(game.hostId);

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
            // Dispatch gameJoined event for visibility updates
            window.dispatchEvent(new CustomEvent('gameJoined', {
                detail: { gameId, gameData: game }
            }));

        } catch (error) {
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
    async function showLobbyModal(gameId) {
        if (ui.lobbyModal) {
            ui.lobbyModal.classList.add('active');
            ui.lobbyModal.setAttribute('aria-hidden', 'false');
        }

        if (ui.roomCodeText) {
            ui.roomCodeText.textContent = gameId;
        }

        updateLobbyReadyButton();
        renderPlayersList();
        
        // Initialize team UI
        updateTeamControlsVisibility();
        setTeamMode('manual'); // Default to manual
        renderTeamPlayers();
        updateTeamsVisibility();
        
        // Initialize location list settings
        try {
            const game = await window.GameManager.getGame(gameId);
            if (game && game.settings?.locationListSettings) {
                const visibleInLobby = game.settings.locationListSettings.visibleInLobby || false;
                if (ui.showLocationListToggle) {
                    ui.showLocationListToggle.checked = visibleInLobby;
                }
            }
            renderLocationListButton();
        } catch (error) {
        }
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
                
                // Cache hostId for rendering
                setCachedHostId(gameData.hostId);
                
                // Update teamsHidden state from game settings
                if (gameData.settings?.teamsHidden !== undefined) {
                    state.teamsHidden = gameData.settings.teamsHidden;
                    if (ui.hideTeamsToggle) {
                        ui.hideTeamsToggle.checked = state.teamsHidden;
                    }
                    updateTeamsVisibility();
                }

                // If game transitioned to in_progress, handle game start
                if (gameData.status === 'in_progress') {
                    handleGameStarted(gameData);
                }
                
                // Dispatch gameDataUpdated for visibility updates (status, settings changes)
                window.dispatchEvent(new CustomEvent('gameDataUpdated', {
                    detail: { gameId, gameData }
                }));
                
                // Update location list button if settings changed
                if (gameData.settings?.locationListSettings) {
                    const visibleInLobby = gameData.settings.locationListSettings.visibleInLobby || false;
                    if (ui.showLocationListToggle) {
                        ui.showLocationListToggle.checked = visibleInLobby;
                    }
                    renderLocationListButton();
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
                    renderTeamPlayers();
                    // Dispatch visibility update for new player
                    dispatchPlayersUpdated(gameId);
                },
                // onPlayerChanged
                (username, playerData) => {
                    state.players.set(username, playerData);
                    renderPlayersList();
                    renderTeamPlayers();
                    // Dispatch visibility update (team might have changed)
                    dispatchPlayersUpdated(gameId);
                },
                // onPlayerRemoved
                (username) => {
                    state.players.delete(username);
                    renderPlayersList();
                    renderTeamPlayers();
                    // Dispatch visibility update for removed player
                    dispatchPlayersUpdated(gameId);
                    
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
        }
    }
    
    /**
     * Dispatch players updated event for visibility updates
     * Constructs gameData from current state
     */
    function dispatchPlayersUpdated(gameId) {
        // Build players object from state.players Map
        const playersObj = {};
        state.players.forEach((playerData, username) => {
            playersObj[username] = playerData;
        });
        
        // Construct minimal gameData for visibility updates
        const gameData = {
            status: state.gameStatus,
            players: playersObj
        };
        
        window.dispatchEvent(new CustomEvent('gameDataUpdated', {
            detail: { gameId, gameData }
        }));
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
     * Render players into team columns (Blue, Unassigned, Red)
     */
    function renderTeamPlayers() {
        const playerCount = state.players.size;
        
        // Update total player count
        if (ui.playerCount) {
            ui.playerCount.textContent = `(${playerCount}/${MAX_PLAYERS})`;
        }

        // Get current user for highlighting
        const currentUser = window.AppState?.currentUser;
        
        // Categorize players by team
        const bluePlayers = [];
        const redPlayers = [];
        const unassignedPlayers = [];
        
        state.players.forEach((player, username) => {
            const playerData = { ...player, username };
            if (player.team === 'hiders') {
                bluePlayers.push(playerData);
            } else if (player.team === 'seekers') {
                redPlayers.push(playerData);
            } else {
                unassignedPlayers.push(playerData);
            }
        });
        
        // Update team counts
        if (ui.blueTeamCount) ui.blueTeamCount.textContent = `(${bluePlayers.length})`;
        if (ui.redTeamCount) ui.redTeamCount.textContent = `(${redPlayers.length})`;
        if (ui.unassignedCount) ui.unassignedCount.textContent = `(${unassignedPlayers.length})`;
        
        // Render each column
        renderTeamColumn(ui.bluePlayersList, bluePlayers, currentUser, 'Drop players here');
        renderTeamColumn(ui.redPlayersList, redPlayers, currentUser, 'Drop players here');
        renderTeamColumn(ui.unassignedPlayersList, unassignedPlayers, currentUser, 'Waiting for players...');
        
        // Show/hide unassigned column based on if there are unassigned players
        const unassignedCol = document.getElementById('unassignedColumn');
        if (unassignedCol) {
            unassignedCol.style.display = unassignedPlayers.length > 0 || state.teamAssignmentMode === 'manual' ? '' : 'none';
        }
    }
    
    /**
     * Render a single team column
     */
    function renderTeamColumn(container, players, currentUser, emptyMessage) {
        if (!container) return;
        
        if (players.length === 0) {
            container.innerHTML = `<p class="empty-team">${emptyMessage}</p>`;
            return;
        }
        
        const fragment = document.createDocumentFragment();
        const hostId = getCachedHostId();
        
        players.forEach(player => {
            const isCurrentUser = currentUser && currentUser.username === player.username;
            const isPlayerHost = player.username === hostId;
            
            const playerItem = document.createElement('div');
            playerItem.className = 'team-player-item' + (isCurrentUser ? ' is-you' : '');
            playerItem.draggable = state.isHost; // Only host can drag
            playerItem.dataset.username = player.username;
            
            const hostBadge = isPlayerHost ? '<span class="host-badge">👑</span>' : '';
            const youBadge = isCurrentUser ? '<span class="you-badge">You</span>' : '';
            
            playerItem.innerHTML = `
                <span class="player-avatar">${escapeHtml(player.avatar || '🙂')}</span>
                <span class="player-name">${escapeHtml(player.username)}</span>
                <div class="player-badges">
                    ${hostBadge}
                    ${youBadge}
                </div>
            `;
            
            // Add drag event listeners if host
            if (state.isHost) {
                playerItem.addEventListener('dragstart', handleDragStart);
                playerItem.addEventListener('dragend', handleDragEnd);
            }
            
            fragment.appendChild(playerItem);
        });
        
        container.innerHTML = '';
        container.appendChild(fragment);
    }
    
    /**
     * Cache for host ID to avoid async lookups during rendering
     */
    let cachedHostId = null;
    
    function getCachedHostId() {
        return cachedHostId;
    }
    
    function setCachedHostId(hostId) {
        cachedHostId = hostId;
    }
    
    /**
     * Setup drag and drop for team assignment
     */
    function setupTeamDragAndDrop() {
        const dropZones = [ui.bluePlayersList, ui.redPlayersList, ui.unassignedPlayersList];
        
        dropZones.forEach(zone => {
            if (!zone) return;
            
            zone.addEventListener('dragover', handleDragOver);
            zone.addEventListener('dragenter', handleDragEnter);
            zone.addEventListener('dragleave', handleDragLeave);
            zone.addEventListener('drop', handleDrop);
        });
    }
    
    /**
     * Drag start handler
     */
    function handleDragStart(e) {
        if (!state.isHost) return;
        
        state.draggedPlayer = e.target.dataset.username;
        e.target.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', state.draggedPlayer);
    }
    
    /**
     * Drag end handler
     */
    function handleDragEnd(e) {
        e.target.classList.remove('dragging');
        state.draggedPlayer = null;
        
        // Remove drag-over class from all zones
        [ui.bluePlayersList, ui.redPlayersList, ui.unassignedPlayersList].forEach(zone => {
            if (zone) {
                zone.parentElement?.classList.remove('drag-over');
            }
        });
    }
    
    /**
     * Drag over handler
     */
    function handleDragOver(e) {
        if (!state.isHost) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    }
    
    /**
     * Drag enter handler
     */
    function handleDragEnter(e) {
        if (!state.isHost) return;
        e.preventDefault();
        e.currentTarget.parentElement?.classList.add('drag-over');
    }
    
    /**
     * Drag leave handler
     */
    function handleDragLeave(e) {
        if (!state.isHost) return;
        // Only remove if we're leaving the container entirely
        if (!e.currentTarget.contains(e.relatedTarget)) {
            e.currentTarget.parentElement?.classList.remove('drag-over');
        }
    }
    
    /**
     * Drop handler - assigns player to team
     */
    async function handleDrop(e) {
        if (!state.isHost) return;
        e.preventDefault();
        
        const username = e.dataTransfer.getData('text/plain') || state.draggedPlayer;
        const targetTeam = e.currentTarget.dataset.team;
        
        e.currentTarget.parentElement?.classList.remove('drag-over');
        
        if (!username || !state.currentRoom) return;
        
        // Map 'none' to null for unassigned
        const team = targetTeam === 'none' ? null : targetTeam;
        
        try {
            await window.GameManager.setPlayerTeam(state.currentRoom, username, team);
            // UI will update via the game listener
        } catch (error) {
        }
    }
    
    /**
     * Set team assignment mode (manual/random)
     */
    function setTeamMode(mode) {
        state.teamAssignmentMode = mode;
        
        // Update button states
        if (ui.manualTeamBtn) {
            ui.manualTeamBtn.classList.toggle('active', mode === 'manual');
            ui.manualTeamBtn.classList.toggle('btn-primary', mode === 'manual');
        }
        if (ui.randomTeamBtn) {
            ui.randomTeamBtn.classList.toggle('active', mode === 'random');
            ui.randomTeamBtn.classList.toggle('btn-primary', mode === 'random');
        }
        
        // Re-render to show/hide unassigned column appropriately
        renderTeamPlayers();
    }
    
    /**
     * Handle random team assignment button click
     */
    async function handleRandomTeamAssignment() {
        if (!state.isHost || !state.currentRoom) return;
        
        const players = Array.from(state.players.values());
        
        if (players.length < 2) {
            showError('Need at least 2 players to assign teams randomly.');
            return;
        }
        
        try {
            if (ui.randomTeamBtn) {
                ui.randomTeamBtn.disabled = true;
                ui.randomTeamBtn.textContent = 'Assigning...';
            }
            
            // Use TeamManager to assign randomly
            const result = await window.TeamManager.assignTeamsRandomly(
                state.currentRoom,
                players.map(p => ({ username: p.username }))
            );
            
            if (!result.success) {
                showError(result.error || 'Failed to assign teams.');
                return;
            }
            
            setTeamMode('random');
            
        } catch (error) {
            showError('Failed to assign teams: ' + error.message);
        } finally {
            if (ui.randomTeamBtn) {
                ui.randomTeamBtn.disabled = false;
                ui.randomTeamBtn.textContent = 'Random';
            }
        }
    }
    
    /**
     * Handle hide teams toggle change
     */
    async function handleHideTeamsToggle() {
        if (!state.isHost || !state.currentRoom) return;
        
        state.teamsHidden = ui.hideTeamsToggle?.checked || false;
        
        // Update UI
        updateTeamsVisibility();
        
        // Save to Firebase so other players get the setting
        try {
            await window.GameManager.updateGameSettings(state.currentRoom, {
                teamsHidden: state.teamsHidden
            });
        } catch (error) {
        }
    }
    
    /**
     * Handle show location list toggle change
     */
    async function handleShowLocationListToggle() {
        if (!state.isHost || !state.currentRoom) return;
        
        const visibleInLobby = ui.showLocationListToggle?.checked || false;
        
        // Save to Firebase
        try {
            const game = await window.GameManager.getGame(state.currentRoom);
            const currentSettings = game.settings?.locationListSettings || {};
            
            await window.GameManager.updateGameSettings(state.currentRoom, {
                locationListSettings: {
                    ...currentSettings,
                    visibleInLobby: visibleInLobby
                }
            });
            // Update UI for all players
            renderLocationListButton();
        } catch (error) {
        }
    }
    
    /**
     * Update teams visibility based on state
     */
    function updateTeamsVisibility() {
        const shouldHide = state.teamsHidden && !state.isHost;
        
        if (ui.teamsHiddenOverlay) {
            ui.teamsHiddenOverlay.style.display = shouldHide ? 'flex' : 'none';
        }
        
        if (ui.teamsHiddenBadge) {
            ui.teamsHiddenBadge.style.display = state.teamsHidden ? '' : 'none';
        }
    }
    
    /**
     * Update team controls visibility (host only)
     */
    function updateTeamControlsVisibility() {
        if (ui.teamControls) {
            ui.teamControls.style.display = state.isHost ? '' : 'none';
        }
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
                    
                    // Check if error is about missing locations
                    if (result.error === 'NO_LOCATIONS' || (result.error && result.error.includes('location'))) {
                        showLocationRequiredMessage();
                    } else {
                        showError('Failed to start game: ' + (result.error || 'Unknown error'));
                    }
                    return;
                }

                // Game started successfully - the listenToGame callback will handle UI transition
            } else {
                // Non-host: just toggle ready status
                state.isReady = !state.isReady;
                updateLobbyReadyButton();

                await window.GameManager.setPlayerReady(state.currentRoom, currentUser.username, state.isReady);
            }
        } catch (error) {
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
            // Dispatch gameLeft event for visibility updates
            window.dispatchEvent(new CustomEvent('gameLeft'));
            return;
        }

        try {
            // Use GameManager to leave (handles host leaving = delete game)
            await window.GameManager.leaveGame(state.currentRoom, currentUser.username);
        } catch (error) {
        }

        resetState();
        hideLobbyModal();
        
        // Dispatch gameLeft event for visibility updates
        window.dispatchEvent(new CustomEvent('gameLeft'));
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
        // Dispatch gameLeft event for visibility updates
        window.dispatchEvent(new CustomEvent('gameLeft'));
    }

    /**
     * Handle game being deleted
     */
    function handleGameDeleted() {
        resetState();
        hideLobbyModal();
        showError('The game has been closed by the host.');
        // Dispatch gameLeft event for visibility updates
        window.dispatchEvent(new CustomEvent('gameLeft'));
    }

    /**
     * Handle game transitioning to in_progress
     */
    function handleGameStarted(gameData) {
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
     * Show location required message above locations button
     */
    function showLocationRequiredMessage() {
        const locationsBtn = ui.locationsBtn;
        if (!locationsBtn) return;

        // Remove existing message if any
        const existingMessage = document.getElementById('locationRequiredMessage');
        if (existingMessage) {
            existingMessage.remove();
        }

        // Create message element
        const messageDiv = document.createElement('div');
        messageDiv.id = 'locationRequiredMessage';
        messageDiv.className = 'location-required-message';
        messageDiv.textContent = 'You need to chose locations before starting';
        
        // Position above the locations button
        const buttonContainer = locationsBtn.closest('.location-buttons-group') || locationsBtn.parentElement;
        if (buttonContainer) {
            // Insert before the button container
            buttonContainer.parentElement.insertBefore(messageDiv, buttonContainer);
        } else {
            // Fallback: append to settings square
            const settingsSquare = locationsBtn.closest('.settings-square');
            if (settingsSquare) {
                settingsSquare.insertBefore(messageDiv, settingsSquare.firstChild);
            }
        }

        // Auto-hide after 5 seconds
        setTimeout(() => {
            if (messageDiv && messageDiv.parentElement) {
                messageDiv.style.opacity = '0';
                messageDiv.style.transform = 'translateY(-10px)';
                setTimeout(() => {
                    if (messageDiv && messageDiv.parentElement) {
                        messageDiv.remove();
                    }
                }, 300);
            }
        }, 5000);
    }

    /**
     * Hide location required message
     */
    function hideLocationRequiredMessage() {
        const messageDiv = document.getElementById('locationRequiredMessage');
        if (messageDiv) {
            messageDiv.style.opacity = '0';
            messageDiv.style.transform = 'translateY(-10px)';
            setTimeout(() => {
                if (messageDiv && messageDiv.parentElement) {
                    messageDiv.remove();
                }
            }, 300);
        }
    }

    /**
     * Show error message or success message
     * @param {string} message - Message to display
     * @param {string} [type='error'] - Type of message ('error' or 'success')
     */
    function showError(message, type = 'error') {
        if (typeof window.showError === 'function') {
            window.showError(message, type);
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
    
    // Location modal state
    let locationSelectionState = {
        requiredCount: 0,
        selectedIds: new Set(),
        availableLocations: []
    };
    
    let addLocationSetState = {
        name: '',
        requiredCount: 0,
        selectedIds: new Set(),
        availableLocations: []
    };
    
    /**
     * Show location count selection modal
     */
    function showLocationCountModal() {
        if (!state.isHost || !state.currentRoom) return;
        
        if (ui.locationCountModal) {
            ui.locationCountModal.classList.add('active');
            ui.locationCountModal.setAttribute('aria-hidden', 'false');
            
            // Reset to default value
            if (ui.locationCountInput) {
                ui.locationCountInput.value = 5;
                if (ui.locationCountValue) {
                    ui.locationCountValue.textContent = '5';
                }
            }
        }
    }
    
    /**
     * Hide location count selection modal
     */
    function hideLocationCountModal() {
        if (ui.locationCountModal) {
            ui.locationCountModal.classList.remove('active');
            ui.locationCountModal.setAttribute('aria-hidden', 'true');
        }
    }
    
    /**
     * Handle location count form submission
     */
    async function handleLocationCountSubmit(event) {
        event.preventDefault();
        
        if (!state.isHost || !state.currentRoom) return;
        
        const count = parseInt(ui.locationCountInput?.value || 5);
        
        if (count < 2 || count > 15) {
            showError('Location count must be between 2 and 15');
            return;
        }
        
        try {
            // Save count
            await window.GameManager.setLocationListCount(state.currentRoom, count);
            
            // Hide count modal and show selection modal
            hideLocationCountModal();
            await showLocationSelectionModal(count);
        } catch (error) {
            showError('Failed to set location count: ' + error.message);
        }
    }
    
    /**
     * Show location selection modal
     */
    async function showLocationSelectionModal(requiredCount) {
        if (!state.isHost || !state.currentRoom) return;
        
        locationSelectionState.requiredCount = requiredCount;
        locationSelectionState.selectedIds.clear();
        
        // Update required count display
        if (ui.locationSelectionRequired) {
            ui.locationSelectionRequired.textContent = requiredCount;
        }
        updateLocationSelectionCount();
        
        // Load available locations
        try {
            locationSelectionState.availableLocations = await window.GameManager.getAllAvailableLocations(state.currentRoom);
            renderLocationSelectionList();
        } catch (error) {
            showError('Failed to load locations: ' + error.message);
            return;
        }
        
        if (ui.locationSelectionModal) {
            ui.locationSelectionModal.classList.add('active');
            ui.locationSelectionModal.setAttribute('aria-hidden', 'false');
        }
    }
    
    /**
     * Hide location selection modal
     */
    function hideLocationSelectionModal() {
        if (ui.locationSelectionModal) {
            ui.locationSelectionModal.classList.remove('active');
            ui.locationSelectionModal.setAttribute('aria-hidden', 'true');
        }
        locationSelectionState.selectedIds.clear();
        locationSelectionState.availableLocations = [];
    }
    
    /**
     * Render location selection list
     */
    function renderLocationSelectionList() {
        if (!ui.locationSelectionList) return;
        
        if (locationSelectionState.availableLocations.length === 0) {
            ui.locationSelectionList.innerHTML = '<p class="empty-state">No locations available. Add POIs or landmarks first.</p>';
            return;
        }
        
        const fragment = document.createDocumentFragment();
        
        locationSelectionState.availableLocations.forEach(location => {
            const isSelected = locationSelectionState.selectedIds.has(location.id);
            
            const locationItem = document.createElement('div');
            locationItem.className = `location-item ${isSelected ? 'selected' : ''}`;
            locationItem.dataset.locationId = location.id;
            
            locationItem.innerHTML = `
                <input type="checkbox" ${isSelected ? 'checked' : ''} data-location-id="${escapeHtml(location.id)}">
                <div class="location-item-info">
                    <div class="location-item-name">${escapeHtml(location.name)}</div>
                    <div class="location-item-details">
                        ${location.address ? `<span>${escapeHtml(location.address)}</span>` : ''}
                        <span class="location-item-source">${location.source === 'poi' ? 'POI' : 'Landmark'}</span>
                    </div>
                </div>
            `;
            
            // Add click handler
            const checkbox = locationItem.querySelector('input[type="checkbox"]');
            checkbox.addEventListener('change', () => handleLocationToggle(location.id));
            locationItem.addEventListener('click', (e) => {
                if (e.target !== checkbox) {
                    checkbox.checked = !checkbox.checked;
                    handleLocationToggle(location.id);
                }
            });
            
            fragment.appendChild(locationItem);
        });
        
        ui.locationSelectionList.innerHTML = '';
        ui.locationSelectionList.appendChild(fragment);
    }
    
    /**
     * Handle location toggle
     */
    function handleLocationToggle(locationId) {
        if (locationSelectionState.selectedIds.has(locationId)) {
            locationSelectionState.selectedIds.delete(locationId);
        } else {
            // Check if we've reached the required count
            if (locationSelectionState.selectedIds.size >= locationSelectionState.requiredCount) {
                showError(`You can only select ${locationSelectionState.requiredCount} locations`);
                // Re-render to uncheck the checkbox
                renderLocationSelectionList();
                return;
            }
            locationSelectionState.selectedIds.add(locationId);
        }
        
        updateLocationSelectionCount();
        renderLocationSelectionList();
    }
    
    /**
     * Update location selection count display
     */
    function updateLocationSelectionCount() {
        const selectedCount = locationSelectionState.selectedIds.size;
        const requiredCount = locationSelectionState.requiredCount;
        
        if (ui.locationSelectionCount) {
            ui.locationSelectionCount.textContent = selectedCount;
        }
        
        if (ui.doneLocationSelectionBtn) {
            ui.doneLocationSelectionBtn.disabled = selectedCount !== requiredCount;
        }
    }
    
    /**
     * Handle random location selection
     */
    function handleRandomLocationSelection() {
        const available = locationSelectionState.availableLocations;
        const required = locationSelectionState.requiredCount;
        
        if (available.length < required) {
            showError(`Not enough locations available. Need ${required}, but only ${available.length} available.`);
            return;
        }
        
        // Shuffle and select
        const shuffled = [...available].sort(() => Math.random() - 0.5);
        locationSelectionState.selectedIds.clear();
        
        for (let i = 0; i < required; i++) {
            locationSelectionState.selectedIds.add(shuffled[i].id);
        }
        
        updateLocationSelectionCount();
        renderLocationSelectionList();
    }
    
    /**
     * Handle clear location selection
     */
    function handleClearLocationSelection() {
        locationSelectionState.selectedIds.clear();
        updateLocationSelectionCount();
        renderLocationSelectionList();
    }
    
    /**
     * Handle location list done
     */
    async function handleLocationListDone() {
        if (!state.isHost || !state.currentRoom) return;
        
        const selectedIds = Array.from(locationSelectionState.selectedIds);
        
        if (selectedIds.length !== locationSelectionState.requiredCount) {
            showError(`Please select exactly ${locationSelectionState.requiredCount} locations`);
            return;
        }
        
        try {
            if (ui.doneLocationSelectionBtn) {
                ui.doneLocationSelectionBtn.disabled = true;
                ui.doneLocationSelectionBtn.textContent = 'Saving...';
            }
            
            await window.GameManager.setLocationList(state.currentRoom, selectedIds);
            
            hideLocationSelectionModal();
            hideLocationRequiredMessage(); // Hide the message when locations are selected
            showError('Location list saved successfully!', 'success');
            
            // Refresh lobby to show location list button for blue team
            if (state.currentRoom) {
                const game = await window.GameManager.getGame(state.currentRoom);
                if (game) {
                    renderLocationListButton();
                }
            }
        } catch (error) {
            showError('Failed to save location list: ' + error.message);
        } finally {
            if (ui.doneLocationSelectionBtn) {
                ui.doneLocationSelectionBtn.disabled = false;
                ui.doneLocationSelectionBtn.textContent = 'Done';
            }
        }
    }
    
    /**
     * Render location list button for blue team (in lobby)
     */
    async function renderLocationListButton() {
        if (!state.currentRoom) return;
        
        // Find or create location list button container
        let locationListBtnContainer = document.getElementById('locationListBtnContainer');
        if (!locationListBtnContainer) {
            // Create container if it doesn't exist
            locationListBtnContainer = document.createElement('div');
            locationListBtnContainer.id = 'locationListBtnContainer';
            locationListBtnContainer.className = 'location-list-btn-container';
            
            // Insert after teams section
            const teamsSection = document.querySelector('.lobby-teams-section');
            if (teamsSection && teamsSection.parentNode) {
                teamsSection.parentNode.insertBefore(locationListBtnContainer, teamsSection.nextSibling);
            }
        }
        
        try {
            const game = await window.GameManager.getGame(state.currentRoom);
            const currentUser = window.AppState?.currentUser;
            
            if (!game || !currentUser) return;
            
            const gameMode = game.settings?.gameMode || 'landmarks';
            const locationList = game.locationList || {};
            const visibleInLobby = game.settings?.locationListSettings?.visibleInLobby || false;
            
            // Check if user is on blue team
            const player = game.players?.[currentUser.username];
            const isBlueTeam = player?.team === 'hiders';
            
            // Only show if location list mode is active, has locations, and user is blue team
            if (gameMode === 'locationList' && Object.keys(locationList).length > 0 && isBlueTeam && visibleInLobby) {
                locationListBtnContainer.innerHTML = `
                    <button type="button" class="btn btn-primary" id="viewLocationListBtn">
                        📍 View Location List
                    </button>
                `;
                
                const viewBtn = document.getElementById('viewLocationListBtn');
                if (viewBtn) {
                    viewBtn.addEventListener('click', () => showLocationListViewModal());
                }
                
                locationListBtnContainer.style.display = 'block';
            } else {
                locationListBtnContainer.style.display = 'none';
            }
        } catch (error) {
        }
    }
    
    /**
     * Show location list view modal (for blue team in lobby)
     */
    async function showLocationListViewModal() {
        if (!state.currentRoom) return;
        
        try {
            const game = await window.GameManager.getGame(state.currentRoom);
            const locationList = game.locationList || {};
            
            if (Object.keys(locationList).length === 0) {
                showError('No locations in the list');
                return;
            }
            
            // Create or get modal
            let viewModal = document.getElementById('locationListViewModal');
            if (!viewModal) {
                viewModal = document.createElement('div');
                viewModal.id = 'locationListViewModal';
                viewModal.className = 'modal-overlay';
                viewModal.setAttribute('aria-hidden', 'true');
                viewModal.innerHTML = `
                    <div class="modal-card location-list-view-modal">
                        <div class="modal-header">
                            <h2>📍 Location List</h2>
                            <button type="button" class="modal-close-btn" id="closeLocationListViewBtn">✕</button>
                        </div>
                        <div class="location-list-view-content" id="locationListViewContent">
                            <p class="empty-state">Loading...</p>
                        </div>
                        <div class="location-list-view-actions">
                            <button type="button" class="btn btn-primary" id="closeLocationListViewBtn2">Close</button>
                        </div>
                    </div>
                `;
                document.body.appendChild(viewModal);
                
                // Add close handlers
                const closeBtn1 = document.getElementById('closeLocationListViewBtn');
                const closeBtn2 = document.getElementById('closeLocationListViewBtn2');
                if (closeBtn1) closeBtn1.addEventListener('click', () => hideLocationListViewModal());
                if (closeBtn2) closeBtn2.addEventListener('click', () => hideLocationListViewModal());
            }
            
            // Render location list
            const content = document.getElementById('locationListViewContent');
            if (content) {
                const locations = Object.values(locationList);
                content.innerHTML = `
                    <div class="location-list-progress">
                        <p>You must visit all ${locations.length} locations to win</p>
                    </div>
                    <div class="location-list-items">
                        ${locations.map((loc, index) => `
                            <div class="location-list-item">
                                <span class="location-number">${index + 1}</span>
                                <div class="location-info">
                                    <div class="location-name">${escapeHtml(loc.name)}</div>
                                    ${loc.address ? `<div class="location-address">${escapeHtml(loc.address)}</div>` : ''}
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `;
            }
            
            viewModal.classList.add('active');
            viewModal.setAttribute('aria-hidden', 'false');
        } catch (error) {
            showError('Failed to load location list: ' + error.message);
        }
    }
    
    /**
     * Hide location list view modal
     */
    function hideLocationListViewModal() {
        const viewModal = document.getElementById('locationListViewModal');
        if (viewModal) {
            viewModal.classList.remove('active');
            viewModal.setAttribute('aria-hidden', 'true');
        }
    }

    /**
     * Show custom location modal
     */
    function showCustomLocationModal() {
        if (!state.isHost || !state.currentRoom) return;
        
        if (ui.customLocationModal) {
            ui.customLocationModal.classList.add('active');
            ui.customLocationModal.setAttribute('aria-hidden', 'false');
            
            // Enable map clicks for custom location
            window.customLocationModalOpen = true;
            
            // Initialize custom location form if needed
            initializeCustomLocationForm();
        }
    }
    
    /**
     * Hide custom location modal
     */
    function hideCustomLocationModal() {
        if (ui.customLocationModal) {
            ui.customLocationModal.classList.remove('active');
            ui.customLocationModal.setAttribute('aria-hidden', 'true');
            
            // Disable map clicks for custom location
            window.customLocationModalOpen = false;
            
            // Reset form
            if (ui.customLocationForm) {
                ui.customLocationForm.reset();
            }
        }
    }
    
    /**
     * Initialize custom location form handlers
     */
    function initializeCustomLocationForm() {
        if (!ui.customLocationForm) return;
        
        const nameInput = document.getElementById('customLocationName');
        const searchInput = document.getElementById('customLocationSearch');
        const latInput = document.getElementById('customLocationLat');
        const lngInput = document.getElementById('customLocationLng');
        const useCurrentBtn = document.getElementById('customLocationUseCurrent');
        const searchResults = document.getElementById('customLocationSearchResults');
        
        // Use current location button
        if (useCurrentBtn) {
            useCurrentBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (AppState.currentLocation) {
                    if (latInput) latInput.value = AppState.currentLocation.lat;
                    if (lngInput) lngInput.value = AppState.currentLocation.lng;
                }
            });
        }
        
        // Search input handler (reuse POI search logic)
        if (searchInput) {
            let searchTimeout;
            searchInput.addEventListener('input', (e) => {
                clearTimeout(searchTimeout);
                const query = e.target.value.trim();
                
                if (query.length < 3) { // Minimum characters for search
                    if (searchResults) {
                        searchResults.innerHTML = '';
                        searchResults.classList.remove('visible');
                    }
                    return;
                }
                
                searchTimeout = setTimeout(() => {
                    if (typeof window.requestPlacePredictions === 'function' && searchResults) {
                        window.requestPlacePredictions(query, searchResults);
                    }
                }, 250); // POI_PREDICTION_DEBOUNCE
            });
        }
        
        // Handle search result clicks
        if (searchResults) {
            searchResults.addEventListener('click', (e) => {
                const option = e.target.closest('[data-poi-prediction]');
                if (!option) return;
                e.preventDefault();
                const { placeId, description } = option.dataset;
                if (placeId && typeof window.fetchPoiDetails === 'function') {
                    window.fetchPoiDetails(placeId, description || option.textContent, {
                        targetForm: 'customLocation'
                    });
                }
            });
        }
    }
    
    /**
     * Handle custom location form submission
     */
    async function handleCustomLocationSubmit(event) {
        event.preventDefault();
        
        // Check if we're in location set creation mode (doesn't require current room)
        const isLocationSetMode = ui.addLocationSetSelectionModal && 
            ui.addLocationSetSelectionModal.classList.contains('active');
        
        // For regular location selection, require host and current room
        if (!isLocationSetMode && (!state.isHost || !state.currentRoom)) return;
        
        const nameInput = document.getElementById('customLocationName');
        const latInput = document.getElementById('customLocationLat');
        const lngInput = document.getElementById('customLocationLng');
        
        const name = nameInput?.value.trim();
        const lat = parseFloat(latInput?.value);
        const lng = parseFloat(lngInput?.value);
        
        if (!name || isNaN(lat) || isNaN(lng)) {
            showError('Please fill in all required fields');
            return;
        }
        
        try {
            // Create custom location data
            const customLocation = {
                name: name,
                lat: lat,
                lng: lng,
                address: '', // Can be enhanced later
                source: 'custom',
                id: `custom_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
            };
            
            // Check if we're in location set creation mode
            const isLocationSetMode = ui.addLocationSetSelectionModal && 
                ui.addLocationSetSelectionModal.classList.contains('active');
            
            if (isLocationSetMode) {
                // Add to location set available locations
                addLocationSetState.availableLocations.push(customLocation);
                renderAddLocationSetSelectionList();
            } else {
                // Add to regular location selection available locations
                locationSelectionState.availableLocations.push(customLocation);
                renderLocationSelectionList();
            }
            
            // Reset form
            if (ui.customLocationForm) {
                ui.customLocationForm.reset();
            }
            
            // Hide custom location modal
            if (ui.customLocationModal) {
                ui.customLocationModal.classList.remove('active');
                ui.customLocationModal.setAttribute('aria-hidden', 'true');
            }
            
            // Show success message
            showError('Custom location added!', 'success');
            
        } catch (error) {
            showError('Failed to add custom location: ' + error.message);
        }
    }
    
    // ==================== LOCATION SETS ====================
    
    /**
     * Show location sets modal
     */
    async function showLocationSetsModal() {
        if (!state.isHost) return;
        
        try {
            const locationSets = await window.LocationSetsManager.getAllLocationSets();
            renderLocationSetsList(locationSets);
            
            if (ui.locationSetsModal) {
                ui.locationSetsModal.classList.add('active');
                ui.locationSetsModal.setAttribute('aria-hidden', 'false');
            }
        } catch (error) {
            showError('Failed to load location sets: ' + error.message);
        }
    }
    
    /**
     * Hide location sets modal
     */
    function hideLocationSetsModal() {
        if (ui.locationSetsModal) {
            ui.locationSetsModal.classList.remove('active');
            ui.locationSetsModal.setAttribute('aria-hidden', 'true');
        }
    }
    
    /**
     * Render location sets list
     */
    function renderLocationSetsList(locationSets) {
        if (!ui.locationSetsList) return;
        
        if (!locationSets || Object.keys(locationSets).length === 0) {
            ui.locationSetsList.innerHTML = '<p class="empty-state">No location sets saved. Click "Add Location Set" to create one.</p>';
            return;
        }
        
        const fragment = document.createDocumentFragment();
        
        Object.entries(locationSets).forEach(([setId, setData]) => {
            const setItem = document.createElement('div');
            setItem.className = 'location-set-item';
            setItem.dataset.setId = setId;
            
            const locationCount = setData.locations ? Object.keys(setData.locations).length : 0;
            
            setItem.innerHTML = `
                <div class="location-set-info">
                    <div class="location-set-name">${escapeHtml(setData.name || 'Unnamed Set')}</div>
                    <div class="location-set-details">${locationCount} location${locationCount !== 1 ? 's' : ''} • Created ${setData.createdAt ? new Date(setData.createdAt).toLocaleDateString() : 'Unknown'}</div>
                </div>
                <div class="location-set-actions">
                    <button type="button" class="btn btn-primary btn-sm use-set-btn" data-set-id="${escapeHtml(setId)}">Use</button>
                    <button type="button" class="btn btn-danger btn-sm delete-set-btn" data-set-id="${escapeHtml(setId)}">Delete</button>
                </div>
            `;
            
            // Add event listeners
            const useBtn = setItem.querySelector('.use-set-btn');
            const deleteBtn = setItem.querySelector('.delete-set-btn');
            
            if (useBtn) {
                useBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    handleUseLocationSet(setId);
                });
            }
            
            if (deleteBtn) {
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    handleDeleteLocationSet(setId);
                });
            }
            
            fragment.appendChild(setItem);
        });
        
        ui.locationSetsList.innerHTML = '';
        ui.locationSetsList.appendChild(fragment);
    }
    
    /**
     * Use a location set in the current game
     */
    async function handleUseLocationSet(setId) {
        if (!state.isHost || !state.currentRoom) return;
        
        try {
            const locationSet = await window.LocationSetsManager.getLocationSet(setId);
            if (!locationSet || !locationSet.locations) {
                showError('Location set not found or empty');
                return;
            }
            
            const locationIds = Object.keys(locationSet.locations);
            if (locationIds.length === 0) {
                showError('Location set is empty');
                return;
            }
            
            // Set the location count and location list for the game
            await window.GameManager.setLocationListCount(state.currentRoom, locationIds.length);
            await window.GameManager.setLocationList(state.currentRoom, locationIds);
            
            hideLocationSetsModal();
            showError('Location set applied successfully!', 'success');
            
        } catch (error) {
            showError('Failed to use location set: ' + error.message);
        }
    }
    
    /**
     * Delete a location set
     */
    async function handleDeleteLocationSet(setId) {
        if (!confirm('Are you sure you want to delete this location set? This action cannot be undone.')) {
            return;
        }
        
        try {
            await window.LocationSetsManager.deleteLocationSet(setId);
            
            // Reload the list
            const locationSets = await window.LocationSetsManager.getAllLocationSets();
            renderLocationSetsList(locationSets);
            
            showError('Location set deleted successfully', 'success');
        } catch (error) {
            showError('Failed to delete location set: ' + error.message);
        }
    }
    
    /**
     * Show add location set count modal
     */
    function showAddLocationSetCountModal() {
        if (ui.addLocationSetCountModal) {
            ui.addLocationSetCountModal.classList.add('active');
            ui.addLocationSetCountModal.setAttribute('aria-hidden', 'false');
            
            // Reset form
            if (ui.addLocationSetCountInput) {
                ui.addLocationSetCountInput.value = 5;
                if (ui.addLocationSetCountValue) {
                    ui.addLocationSetCountValue.textContent = '5';
                }
            }
            if (ui.locationSetNameInput) {
                ui.locationSetNameInput.value = '';
            }
        }
    }
    
    /**
     * Hide add location set count modal
     */
    function hideAddLocationSetCountModal() {
        if (ui.addLocationSetCountModal) {
            ui.addLocationSetCountModal.classList.remove('active');
            ui.addLocationSetCountModal.setAttribute('aria-hidden', 'true');
        }
    }
    
    /**
     * Handle add location set count form submission
     */
    async function handleAddLocationSetCountSubmit(event) {
        event.preventDefault();
        
        const count = parseInt(ui.addLocationSetCountInput?.value || 5);
        const name = (ui.locationSetNameInput?.value || '').trim();
        
        if (count < 2 || count > 15) {
            showError('Location count must be between 2 and 15');
            return;
        }
        
        if (!name) {
            showError('Please enter a name for the location set');
            return;
        }
        
        addLocationSetState.name = name;
        addLocationSetState.requiredCount = count;
        addLocationSetState.selectedIds.clear();
        
        try {
            hideAddLocationSetCountModal();
            await showAddLocationSetSelectionModal(count);
        } catch (error) {
            showError('Failed to start location selection: ' + error.message);
        }
    }
    
    /**
     * Show add location set selection modal
     */
    async function showAddLocationSetSelectionModal(requiredCount) {
        addLocationSetState.requiredCount = requiredCount;
        addLocationSetState.selectedIds.clear();
        
        // Update required count display
        if (ui.addLocationSetSelectionRequired) {
            ui.addLocationSetSelectionRequired.textContent = requiredCount;
        }
        updateAddLocationSetSelectionCount();
        
        // Load available locations from current game or all POIs
        try {
            if (state.currentRoom) {
                addLocationSetState.availableLocations = await window.GameManager.getAllAvailableLocations(state.currentRoom);
            } else {
                // If no game, load from POIs only
                addLocationSetState.availableLocations = await window.LocationSetsManager.getAllAvailablePois();
            }
            renderAddLocationSetSelectionList();
        } catch (error) {
            showError('Failed to load locations: ' + error.message);
            return;
        }
        
        if (ui.addLocationSetSelectionModal) {
            ui.addLocationSetSelectionModal.classList.add('active');
            ui.addLocationSetSelectionModal.setAttribute('aria-hidden', 'false');
        }
    }
    
    /**
     * Hide add location set selection modal
     */
    function hideAddLocationSetSelectionModal() {
        if (ui.addLocationSetSelectionModal) {
            ui.addLocationSetSelectionModal.classList.remove('active');
            ui.addLocationSetSelectionModal.setAttribute('aria-hidden', 'true');
        }
        addLocationSetState.selectedIds.clear();
        addLocationSetState.availableLocations = [];
    }
    
    /**
     * Render add location set selection list
     */
    function renderAddLocationSetSelectionList() {
        if (!ui.addLocationSetSelectionList) return;
        
        if (addLocationSetState.availableLocations.length === 0) {
            ui.addLocationSetSelectionList.innerHTML = '<p class="empty-state">No locations available. Add POIs first.</p>';
            return;
        }
        
        const fragment = document.createDocumentFragment();
        
        addLocationSetState.availableLocations.forEach(location => {
            const isSelected = addLocationSetState.selectedIds.has(location.id);
            
            const locationItem = document.createElement('div');
            locationItem.className = `location-item ${isSelected ? 'selected' : ''}`;
            locationItem.dataset.locationId = location.id;
            
            locationItem.innerHTML = `
                <input type="checkbox" ${isSelected ? 'checked' : ''} data-location-id="${escapeHtml(location.id)}">
                <div class="location-item-info">
                    <div class="location-item-name">${escapeHtml(location.name)}</div>
                    <div class="location-item-details">
                        ${location.address ? `<span>${escapeHtml(location.address)}</span>` : ''}
                        <span class="location-item-source">${location.source === 'poi' ? 'POI' : 'Landmark'}</span>
                    </div>
                </div>
            `;
            
            // Add click handler
            const checkbox = locationItem.querySelector('input[type="checkbox"]');
            checkbox.addEventListener('change', () => handleAddLocationSetToggle(location.id));
            locationItem.addEventListener('click', (e) => {
                if (e.target !== checkbox) {
                    checkbox.checked = !checkbox.checked;
                    handleAddLocationSetToggle(location.id);
                }
            });
            
            fragment.appendChild(locationItem);
        });
        
        ui.addLocationSetSelectionList.innerHTML = '';
        ui.addLocationSetSelectionList.appendChild(fragment);
    }
    
    /**
     * Handle add location set toggle
     */
    function handleAddLocationSetToggle(locationId) {
        if (addLocationSetState.selectedIds.has(locationId)) {
            addLocationSetState.selectedIds.delete(locationId);
        } else {
            // Check if we've reached the required count
            if (addLocationSetState.selectedIds.size >= addLocationSetState.requiredCount) {
                showError(`You can only select ${addLocationSetState.requiredCount} locations`);
                renderAddLocationSetSelectionList();
                return;
            }
            addLocationSetState.selectedIds.add(locationId);
        }
        
        updateAddLocationSetSelectionCount();
        renderAddLocationSetSelectionList();
    }
    
    /**
     * Update add location set selection count display
     */
    function updateAddLocationSetSelectionCount() {
        const selectedCount = addLocationSetState.selectedIds.size;
        const requiredCount = addLocationSetState.requiredCount;
        
        if (ui.addLocationSetSelectionCount) {
            ui.addLocationSetSelectionCount.textContent = selectedCount;
        }
        
        if (ui.doneAddLocationSetSelectionBtn) {
            ui.doneAddLocationSetSelectionBtn.disabled = selectedCount !== requiredCount;
        }
    }
    
    /**
     * Handle add location set random selection
     */
    function handleAddLocationSetRandom() {
        const available = addLocationSetState.availableLocations;
        const required = addLocationSetState.requiredCount;
        
        if (available.length < required) {
            showError(`Not enough locations available. Need ${required}, but only ${available.length} available.`);
            return;
        }
        
        // Shuffle and select
        const shuffled = [...available].sort(() => Math.random() - 0.5);
        addLocationSetState.selectedIds.clear();
        
        for (let i = 0; i < required; i++) {
            addLocationSetState.selectedIds.add(shuffled[i].id);
        }
        
        updateAddLocationSetSelectionCount();
        renderAddLocationSetSelectionList();
    }
    
    /**
     * Handle add location set clear
     */
    function handleAddLocationSetClear() {
        addLocationSetState.selectedIds.clear();
        updateAddLocationSetSelectionCount();
        renderAddLocationSetSelectionList();
    }
    
    /**
     * Handle add location set done
     */
    async function handleAddLocationSetDone() {
        const selectedIds = Array.from(addLocationSetState.selectedIds);
        
        if (selectedIds.length !== addLocationSetState.requiredCount) {
            showError(`Please select exactly ${addLocationSetState.requiredCount} locations`);
            return;
        }
        
        if (!addLocationSetState.name) {
            showError('Location set name is required');
            return;
        }
        
        try {
            if (ui.doneAddLocationSetSelectionBtn) {
                ui.doneAddLocationSetSelectionBtn.disabled = true;
                ui.doneAddLocationSetSelectionBtn.textContent = 'Saving...';
            }
            
            // Get location data for selected IDs
            const locationData = {};
            addLocationSetState.availableLocations.forEach(location => {
                if (addLocationSetState.selectedIds.has(location.id)) {
                    locationData[location.id] = {
                        id: location.id,
                        name: location.name,
                        address: location.address || null,
                        lat: location.lat,
                        lng: location.lng,
                        source: location.source || 'poi'
                    };
                }
            });
            
            await window.LocationSetsManager.saveLocationSet(addLocationSetState.name, locationData);
            
            hideAddLocationSetSelectionModal();
            hideLocationSetsModal();
            
            // Reload and show location sets modal
            await showLocationSetsModal();
            showError('Location set saved successfully!', 'success');
            
        } catch (error) {
            showError('Failed to save location set: ' + error.message);
            if (ui.doneAddLocationSetSelectionBtn) {
                ui.doneAddLocationSetSelectionBtn.disabled = false;
                ui.doneAddLocationSetSelectionBtn.textContent = 'Save Set';
            }
        }
    }
    
    /**
     * Initialize the game session module
     */
    function init() {
        cacheUIElements();
        setupEventListeners();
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
