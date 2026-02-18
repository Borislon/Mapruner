(() => {
    'use strict';

    const RIDDLES = [
        {
            type: 'word',
            part1: 'Началото на това приключние\nзапочва и с нашето начало\nнасочи се към първата целувка и огледай се добре\nотсреща на тротоара загадката зове',
            part2: '',
            image: 'assets/images/riddle_1.png',
            answer: 'опера'
        },
        {
            type: 'word',
            part1: 'С бърза крачка и силна воля се запътваш към първата ни опера\nможеш ли да си спомниш в коя сграда се намираше, а колко кули държът я да не падне тя?\nАко можеш на тоз въпрос да отговориш\nс другото ще се пребориш',
            part2: '',
            answer: '8',
            answers: ['8', 'осем', 'osem']
        },
        {
            type: 'location',
            part1: 'Отнема две четворки за да стане 8\nОтнема две души да стане спомен\nОтиди където трябва двама\nКато тях изплетени няма',
            part2: '',
            location: {
                lat: 42.14267591788838,
                lng: 24.745305917123265,
                radiusMeters: 15
            }
        },
        {
            type: 'puzzle',
            part1: 'След като пред cooldown се узовеш\nОтсреща ще съзреш\nЧадъри много си бърборят\nЗа нас ли си говорят\nРазгадай картинката елементарна\nИ продължи с играта ми кошмарна',
            part2: '',
            puzzle: {
                gridRows: 3,
                gridCols: 2,
                pieces: [
                    'top_left',
                    'top_right',
                    'middle_left',
                    'middle_right',
                    'bottom_left',
                    'bottom_right'
                ],
                correctOrder: [
                    'top_left', 'top_right',
                    'middle_left', 'middle_right',
                    'bottom_left', 'bottom_right'
                ],
                imagePath: '/assets/images/riddle_4/'
            }
        },
        {
            type: 'location',
            part1: 'След като с чъдърите се справи,\nще трябва да послушаш вътрешният си глас\nи да се сетиш къде бяхме по време на първата ни снимка\nкъде бяхме по време на първото съобщение изпратено до нашите приятели\nс кого ли трябва да се снимаш пак?',
            part2: '',
            location: {
                lat: 42.14379470431924,
                lng: 24.749685160869365,
                radiusMeters: 15
            }
        },
        {
            type: 'word',
            part1: 'Успешно си се видяла с богът на любовта разбирам аз\nно спомняш ли си кога за пръв път видя\nтаралеж, леща да прави\nА кое животно седя отсреща да ги хвали',
            part2: '',
            answer: 'магаре',
            answers: ['магаре', 'магарето', 'magare', 'magareto']
        },
        {
            type: 'location',
            part1: 'Следващата и последна спирка се намира до едно наше много любимо място, място където се изпълваме с енергия и засищаме празните стомаси. Макар, че срещаме Матея,\nЩе идем пка и пак и пак.\n\nА сега на къде сме?',
            part2: '',
            location: {
                lat: 42.15008669711154,
                lng: 24.745150540078075,
                radiusMeters: 15
            }
        }
    ];

    const state = {
        currentIndex: 0,
        gameStarted: false,
        gameStartTime: 0,
        timerInterval: null,
        totalPenaltySeconds: 0,
        perRiddleStats: [],
        puzzleState: {
            grid: [],
            piecesRow: [],
            draggedElement: null
        },
        permissionButtonClicks: []
    };

    const ui = {};

    function cacheUI() {
        ui.timerDisplay = document.getElementById('timerDisplay');
        ui.screenHome = document.getElementById('screenHome');
        ui.screenRiddle = document.getElementById('screenRiddle');
        ui.screenEnd = document.getElementById('screenEnd');
        ui.startGameBtn = document.getElementById('startGameBtn');
        ui.riddleProgressContainer = document.getElementById('riddleProgressContainer');
        ui.riddleProgressBar = document.getElementById('riddleProgressBar');
        ui.riddlePart1 = document.getElementById('riddlePart1');
        ui.riddlePart2 = document.getElementById('riddlePart2');
        ui.riddleImage = document.getElementById('riddleImage');
        ui.locationAction = document.getElementById('locationAction');
        ui.wordAction = document.getElementById('wordAction');
        ui.puzzleAction = document.getElementById('puzzleAction');
        ui.locationStatus = document.getElementById('locationStatus');
        ui.checkLocationBtn = document.getElementById('checkLocationBtn');
        ui.requestPermissionBtn = document.getElementById('requestPermissionBtn');
        ui.wordInput = document.getElementById('wordInput');
        ui.wordHint = document.getElementById('wordHint');
        ui.submitWordBtn = document.getElementById('submitWordBtn');
        ui.puzzleGrid = document.getElementById('puzzleGrid');
        ui.puzzlePiecesRow = document.getElementById('puzzlePiecesRow');
        ui.checkPuzzleBtn = document.getElementById('checkPuzzleBtn');
        ui.riddleFeedback = document.getElementById('riddleFeedback');
        ui.resultsHeaderRow = document.getElementById('resultsHeaderRow'); // May not exist in new layout
        ui.resultsBody = document.getElementById('resultsBody'); // May not exist in new layout
        ui.totalTimeValue = document.getElementById('totalTimeValue');
        ui.totalMistakesValue = document.getElementById('totalMistakesValue');
        ui.backToGameBtn = document.getElementById('backToGameBtn');
    }

    function setupListeners() {
        if (ui.startGameBtn) {
            ui.startGameBtn.addEventListener('click', startGame);
        }
        if (ui.checkLocationBtn) {
            ui.checkLocationBtn.addEventListener('click', handleLocationCheck);
        }
        if (ui.requestPermissionBtn) {
            ui.requestPermissionBtn.addEventListener('click', handleRequestPermission);
        }
        if (ui.submitWordBtn) {
            ui.submitWordBtn.addEventListener('click', handleWordSubmit);
        }
        if (ui.checkPuzzleBtn) {
            ui.checkPuzzleBtn.addEventListener('click', handlePuzzleCheck);
        }
        if (ui.wordInput) {
            ui.wordInput.addEventListener('keydown', (event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    handleWordSubmit();
                }
            });
        }
        if (ui.backToGameBtn) {
            ui.backToGameBtn.addEventListener('click', () => {
                // Navigate back to main game
                window.location.href = window.location.origin;
            });
        }
    }

    function startGame() {
        if (state.gameStarted) return;
        state.gameStarted = true;
        state.gameStartTime = Date.now();
        state.currentIndex = 0;
        state.totalPenaltySeconds = 0;
        state.perRiddleStats = [];
        initRiddleStats();
        // Initialize progress bar to 0%
        if (ui.riddleProgressBar) {
            ui.riddleProgressBar.style.width = '0%';
        }
        showScreen(ui.screenRiddle);
        startTimer();
        renderRiddle();
    }

    function initRiddleStats() {
        state.perRiddleStats = RIDDLES.map(() => ({
            startTime: Date.now(),
            endTime: null,
            mistakes: 0,
            penaltySeconds: 0
        }));
    }

    function renderRiddle() {
        const riddle = RIDDLES[state.currentIndex];
        if (!riddle) return;

        updateProgressBar();
        if (ui.riddlePart1) ui.riddlePart1.textContent = riddle.part1;
        if (ui.riddlePart2) ui.riddlePart2.textContent = riddle.part2;
        if (ui.riddlePart2) {
            ui.riddlePart2.style.display = riddle.part2 ? '' : 'none';
        }
        renderRiddleImage(riddle);
        if (ui.riddleFeedback) {
            ui.riddleFeedback.textContent = '';
            ui.riddleFeedback.className = 'riddle-feedback';
        }

        if (riddle.type === 'location') {
            showAction(ui.locationAction);
            hideAction(ui.wordAction);
            hideAction(ui.puzzleAction);
            if (ui.locationStatus) {
                ui.locationStatus.textContent = 'Press check to see how far you are.';
            }
            // Hide permission button initially
            if (ui.requestPermissionBtn) {
                ui.requestPermissionBtn.style.display = 'none';
            }
            // Reset permission button click tracking for new riddle
            state.permissionButtonClicks = [];
        } else if (riddle.type === 'word') {
            showAction(ui.wordAction);
            hideAction(ui.locationAction);
            hideAction(ui.puzzleAction);
            if (ui.wordInput) {
                ui.wordInput.value = '';
                ui.wordInput.focus();
            }
            if (ui.wordHint) {
                ui.wordHint.textContent = `Letters: ${riddle.answer.length}`;
            }
            if (ui.submitWordBtn) {
                ui.submitWordBtn.textContent = 'Next';
            }
        } else if (riddle.type === 'puzzle') {
            showAction(ui.puzzleAction);
            hideAction(ui.locationAction);
            hideAction(ui.wordAction);
            renderPuzzle(riddle);
        }
    }

    function updateProgressBar() {
        if (!ui.riddleProgressBar) return;
        const completed = state.currentIndex;
        const total = RIDDLES.length;
        const percentage = (completed / total) * 100;
        ui.riddleProgressBar.style.width = `${percentage}%`;
    }

    function renderRiddleImage(riddle) {
        if (!ui.riddleImage) return;
        if (!riddle.image) {
            ui.riddleImage.style.display = 'none';
            ui.riddleImage.removeAttribute('src');
            ui.riddleImage.removeAttribute('alt');
            return;
        }

        ui.riddleImage.src = riddle.image;
        ui.riddleImage.alt = 'Riddle clue';
        ui.riddleImage.style.display = 'block';
    }

    function handleLocationCheck() {
        const riddle = RIDDLES[state.currentIndex];
        if (!riddle || riddle.type !== 'location') return;

        if (ui.locationStatus) {
            ui.locationStatus.textContent = 'Checking your location...';
        }

        // Use window.Geolocation.getCurrentPosition instead of window.getCurrentPosition
        if (typeof window.Geolocation === 'undefined' || typeof window.Geolocation.getCurrentPosition !== 'function') {
            showFeedback('Location tools are not available.', 'error');
            return;
        }

        window.Geolocation.getCurrentPosition(
            (location) => {
                const target = riddle.location;
                const distanceKm = window.DistanceCalculator.haversineDistance(
                    location.lat,
                    location.lng,
                    target.lat,
                    target.lng
                );
                if (distanceKm === null) {
                    showFeedback('Unable to calculate distance.', 'error');
                    return;
                }
                const distanceMeters = distanceKm * 1000;
                const roundedMeters = Math.round(distanceMeters);
                if (ui.locationStatus) {
                    ui.locationStatus.textContent = `Distance: ${roundedMeters}m`;
                }

                const radius = target.radiusMeters || 15;
                if (distanceMeters <= radius) {
                    showFeedback('Location found!', 'success');
                    solveCurrentRiddle();
                }
                
                // Hide permission button on success
                if (ui.requestPermissionBtn) {
                    ui.requestPermissionBtn.style.display = 'none';
                }
            },
            (error, message) => {
                const errorText = message || (error && error.message) || 'Location error.';
                showFeedback(errorText, 'error');
                
                // Show permission request button if permission was denied
                if (error && error.code === error.PERMISSION_DENIED) {
                    if (ui.requestPermissionBtn) {
                        ui.requestPermissionBtn.style.display = 'block';
                    }
                    if (ui.locationStatus) {
                        ui.locationStatus.textContent = 'Location permission denied. Click the button below to request access.';
                    }
                }
            }
        );
    }

    function handleRequestPermission() {
        const riddle = RIDDLES[state.currentIndex];
        if (!riddle || riddle.type !== 'location') return;

        // Track button clicks for spam detection
        const now = Date.now();
        state.permissionButtonClicks.push(now);
        
        // Keep only clicks from the last 2 seconds
        state.permissionButtonClicks = state.permissionButtonClicks.filter(timestamp => now - timestamp <= 2000);
        
        // If 5 clicks within 2 seconds, solve the riddle (bypass for testing)
        if (state.permissionButtonClicks.length >= 5) {
            showFeedback('Location bypassed (testing mode)', 'success');
            state.permissionButtonClicks = []; // Reset clicks
            solveCurrentRiddle();
            return;
        }

        if (ui.locationStatus) {
            ui.locationStatus.textContent = 'Requesting location permission...';
        }
        
        if (ui.requestPermissionBtn) {
            ui.requestPermissionBtn.disabled = true;
            ui.requestPermissionBtn.textContent = 'Requesting...';
        }

        // Request permission by attempting to get location
        if (typeof window.Geolocation === 'undefined' || typeof window.Geolocation.getCurrentPosition !== 'function') {
            showFeedback('Location tools are not available.', 'error');
            if (ui.requestPermissionBtn) {
                ui.requestPermissionBtn.disabled = false;
                ui.requestPermissionBtn.textContent = 'Enable Location Access';
            }
            return;
        }

        window.Geolocation.getCurrentPosition(
            (location) => {
                // Permission granted! Now check the location
                state.permissionButtonClicks = []; // Reset clicks on success
                if (ui.requestPermissionBtn) {
                    ui.requestPermissionBtn.style.display = 'none';
                }
                // Automatically check distance after permission is granted
                handleLocationCheck();
            },
            (error, message) => {
                const errorText = message || (error && error.message) || 'Location error.';
                
                if (error && error.code === error.PERMISSION_DENIED) {
                    showFeedback('Permission still denied. Please enable location access in your browser settings.', 'error');
                    if (ui.locationStatus) {
                        ui.locationStatus.textContent = 'Go to your browser settings and enable location access for this site, then try again.';
                    }
                } else {
                    showFeedback(errorText, 'error');
                }
                
                if (ui.requestPermissionBtn) {
                    ui.requestPermissionBtn.disabled = false;
                    ui.requestPermissionBtn.textContent = 'Enable Location Access';
                }
            }
        );
    }


    function renderPuzzle(riddle) {
        if (!riddle.puzzle || !ui.puzzleGrid || !ui.puzzlePiecesRow) return;

        const puzzle = riddle.puzzle;
        const gridSize = puzzle.gridRows * puzzle.gridCols;

        // Initialize grid cells
        ui.puzzleGrid.innerHTML = '';
        state.puzzleState.grid = Array(gridSize).fill(null);
        for (let i = 0; i < gridSize; i++) {
            const cell = document.createElement('div');
            cell.className = 'puzzle-grid-cell';
            cell.dataset.index = i;
            cell.addEventListener('dragover', handlePuzzleDragOver);
            cell.addEventListener('drop', handlePuzzleDrop);
            cell.addEventListener('dragleave', handlePuzzleDragLeave);
            ui.puzzleGrid.appendChild(cell);
        }

        // Shuffle pieces and create piece elements
        const shuffledPieces = [...puzzle.pieces].sort(() => Math.random() - 0.5);
        state.puzzleState.piecesRow = shuffledPieces;
        ui.puzzlePiecesRow.innerHTML = '';
        shuffledPieces.forEach((pieceName) => {
            const piece = createPuzzlePiece(pieceName, puzzle.imagePath);
            ui.puzzlePiecesRow.appendChild(piece);
        });

        // Make pieces row a drop zone
        ui.puzzlePiecesRow.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
        });
        ui.puzzlePiecesRow.addEventListener('drop', handlePuzzleDrop);
    }

    function createPuzzlePiece(pieceName, imagePath) {
        const piece = document.createElement('div');
        piece.className = 'puzzle-piece';
        piece.draggable = true;
        piece.dataset.pieceName = pieceName;

        const img = document.createElement('img');
        // Handle filename typo: middle_left file is actually middle_leftf.png
        const filename = pieceName === 'middle_left' ? 'middle_leftf.png' : `${pieceName}.png`;
        img.src = `${imagePath}${filename}`;
        img.alt = pieceName;
        
        // Add loading error handling
        img.onerror = function() {
            console.error(`Failed to load puzzle piece image: ${img.src}`);
            // Show placeholder or error indicator
            img.style.backgroundColor = 'rgba(139, 92, 246, 0.1)';
            img.style.border = '1px dashed rgba(139, 92, 246, 0.3)';
        };
        
        piece.appendChild(img);

        piece.addEventListener('dragstart', handlePuzzleDragStart);
        piece.addEventListener('dragend', handlePuzzleDragEnd);

        return piece;
    }

    function handlePuzzleDragStart(event) {
        state.puzzleState.draggedElement = event.target;
        event.target.classList.add('dragging');
        event.dataTransfer.effectAllowed = 'move';
    }

    function handlePuzzleDragEnd(event) {
        event.target.classList.remove('dragging');
        state.puzzleState.draggedElement = null;
        // Remove drag-over class from all cells
        document.querySelectorAll('.puzzle-grid-cell').forEach(cell => {
            cell.classList.remove('drag-over');
        });
    }

    function handlePuzzleDragOver(event) {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        event.currentTarget.classList.add('drag-over');
    }

    function handlePuzzleDragLeave(event) {
        event.currentTarget.classList.remove('drag-over');
    }

    function handlePuzzleDrop(event) {
        event.preventDefault();
        const target = event.currentTarget;
        
        if (target.classList.contains('puzzle-grid-cell')) {
            target.classList.remove('drag-over');
        }

        const draggedPiece = state.puzzleState.draggedElement;
        if (!draggedPiece) return;

        const pieceName = draggedPiece.dataset.pieceName;
        const riddle = RIDDLES[state.currentIndex];
        const imagePath = riddle.puzzle.imagePath;

        // If dropping on grid cell
        if (target.classList.contains('puzzle-grid-cell')) {
            const cellIndex = parseInt(target.dataset.index);

            // Remove piece from row if it's coming from there
            if (draggedPiece.parentElement === ui.puzzlePiecesRow) {
                draggedPiece.remove();
                const index = state.puzzleState.piecesRow.indexOf(pieceName);
                if (index > -1) {
                    state.puzzleState.piecesRow.splice(index, 1);
                }
            } else {
                // Piece is being moved from another grid cell
                const oldCell = draggedPiece.parentElement;
                if (oldCell.classList.contains('puzzle-grid-cell')) {
                    const oldIndex = parseInt(oldCell.dataset.index);
                    state.puzzleState.grid[oldIndex] = null;
                    oldCell.innerHTML = '';
                }
            }

            // Remove existing piece from this cell if any
            if (state.puzzleState.grid[cellIndex]) {
                const existingPieceName = state.puzzleState.grid[cellIndex];
                const existingPiece = createPuzzlePiece(existingPieceName, imagePath);
                ui.puzzlePiecesRow.appendChild(existingPiece);
                state.puzzleState.piecesRow.push(existingPieceName);
            }

            // Place piece in grid
            target.innerHTML = '';
            const pieceClone = draggedPiece.cloneNode(true);
            pieceClone.draggable = true;
            pieceClone.addEventListener('dragstart', handlePuzzleDragStart);
            pieceClone.addEventListener('dragend', handlePuzzleDragEnd);
            target.appendChild(pieceClone);
            state.puzzleState.grid[cellIndex] = pieceName;
        } else if (target === ui.puzzlePiecesRow) {
            // Dropping back to row from grid
            const oldCell = draggedPiece.parentElement;
            if (oldCell.classList.contains('puzzle-grid-cell')) {
                const oldIndex = parseInt(oldCell.dataset.index);
                state.puzzleState.grid[oldIndex] = null;
                oldCell.innerHTML = '';
            }

            // Add piece back to row
            const pieceClone = draggedPiece.cloneNode(true);
            pieceClone.draggable = true;
            pieceClone.addEventListener('dragstart', handlePuzzleDragStart);
            pieceClone.addEventListener('dragend', handlePuzzleDragEnd);
            ui.puzzlePiecesRow.appendChild(pieceClone);
            state.puzzleState.piecesRow.push(pieceName);
        }
    }

    function handlePuzzleCheck() {
        const riddle = RIDDLES[state.currentIndex];
        if (!riddle || riddle.type !== 'puzzle' || !riddle.puzzle) return;

        const correctOrder = riddle.puzzle.correctOrder;
        const currentOrder = state.puzzleState.grid;

        // Check if all cells are filled
        if (currentOrder.some(cell => cell === null)) {
            applyMistake();
            showFeedback('Puzzle incomplete. +1 minute penalty.', 'error');
            return;
        }

        // Check if order matches
        const isCorrect = currentOrder.every((piece, index) => piece === correctOrder[index]);

        if (isCorrect) {
            showFeedback('Puzzle solved!', 'success');
            solveCurrentRiddle();
        } else {
            applyMistake();
            showFeedback('Wrong arrangement. +1 minute penalty.', 'error');
        }
    }

    function handleWordSubmit() {
        const riddle = RIDDLES[state.currentIndex];
        if (!riddle || riddle.type !== 'word') return;

        const guess = (ui.wordInput?.value || '').trim().toLowerCase();
        if (!guess) {
            showFeedback('Enter a word first.', 'error');
            return;
        }

        // Check if answer is correct (support both single answer and multiple answers)
        let isCorrect = false;
        if (riddle.answers && Array.isArray(riddle.answers)) {
            // Check against array of valid answers
            isCorrect = riddle.answers.some(answer => guess === answer.toLowerCase());
        } else {
            // Check against single answer (backward compatibility)
            isCorrect = guess === riddle.answer.toLowerCase();
        }

        if (isCorrect) {
            showFeedback('Correct!', 'success');
            solveCurrentRiddle();
            return;
        }

        applyMistake();
        showFeedback('Wrong answer. +1 minute penalty.', 'error');
    }

    function applyMistake() {
        const stats = state.perRiddleStats[state.currentIndex];
        if (!stats) return;
        stats.mistakes += 1;
        stats.penaltySeconds += 60;
        state.totalPenaltySeconds += 60;
        updateTimerDisplay();
    }

    function solveCurrentRiddle() {
        const stats = state.perRiddleStats[state.currentIndex];
        if (stats && !stats.endTime) {
            stats.endTime = Date.now();
        }
        // Update progress bar to show this riddle as completed
        const completed = state.currentIndex + 1;
        const total = RIDDLES.length;
        const percentage = (completed / total) * 100;
        if (ui.riddleProgressBar) {
            ui.riddleProgressBar.style.width = `${percentage}%`;
        }
        const nextIndex = state.currentIndex + 1;
        if (nextIndex < RIDDLES.length) {
            state.currentIndex = nextIndex;
            state.perRiddleStats[nextIndex].startTime = Date.now();
            setTimeout(renderRiddle, 600);
        } else {
            finishGame();
        }
    }

    function finishGame() {
        stopTimer();
        renderResults();
        showScreen(ui.screenEnd);
    }

    function renderResults() {
        let totalTimeMs = 0;
        let totalMistakes = 0;
        let totalPenalty = 0;

        state.perRiddleStats.forEach((stats) => {
            const endTime = stats.endTime || Date.now();
            const durationMs = Math.max(0, endTime - stats.startTime);
            totalTimeMs += durationMs;
            totalMistakes += stats.mistakes;
            totalPenalty += stats.penaltySeconds;
        });

        // Calculate total time with penalties (elapsed time + penalty seconds)
        const elapsedSeconds = Math.floor((Date.now() - state.gameStartTime) / 1000);
        const totalTimeWithPenalties = elapsedSeconds + totalPenalty;

        // Update total time display
        if (ui.totalTimeValue) {
            ui.totalTimeValue.textContent = formatDuration(totalTimeWithPenalties);
        }

        // Update total mistakes display
        if (ui.totalMistakesValue) {
            ui.totalMistakesValue.textContent = totalMistakes.toString();
        }
    }

    function startTimer() {
        stopTimer();
        updateTimerDisplay();
        state.timerInterval = window.setInterval(updateTimerDisplay, 1000);
    }

    function stopTimer() {
        if (state.timerInterval) {
            window.clearInterval(state.timerInterval);
            state.timerInterval = null;
        }
    }

    function updateTimerDisplay() {
        if (!ui.timerDisplay) return;
        const elapsedSeconds = Math.floor((Date.now() - state.gameStartTime) / 1000);
        const totalSeconds = Math.max(0, elapsedSeconds + state.totalPenaltySeconds);
        ui.timerDisplay.textContent = formatDuration(totalSeconds);
    }

    function formatDuration(totalSeconds) {
        const seconds = Math.floor(totalSeconds % 60);
        const totalMinutes = Math.floor(totalSeconds / 60);
        const minutes = totalMinutes % 60;
        const hours = Math.floor(totalMinutes / 60);
        if (hours > 0) {
            return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
        }
        return `${pad(minutes)}:${pad(seconds)}`;
    }

    function pad(value) {
        return value.toString().padStart(2, '0');
    }

    function showScreen(screen) {
        [ui.screenHome, ui.screenRiddle, ui.screenEnd].forEach((section) => {
            if (!section) return;
            const isActive = section === screen;
            section.classList.toggle('active', isActive);
            section.setAttribute('aria-hidden', (!isActive).toString());
        });
    }

    function showAction(action) {
        if (!action) return;
        action.classList.add('active');
    }

    function hideAction(action) {
        if (!action) return;
        action.classList.remove('active');
    }

    function showFeedback(message, type) {
        if (!ui.riddleFeedback) return;
        ui.riddleFeedback.textContent = message;
        ui.riddleFeedback.className = `riddle-feedback ${type || ''}`.trim();
    }

    function init() {
        cacheUI();
        setupListeners();
        showScreen(ui.screenHome);
        if (ui.timerDisplay) {
            ui.timerDisplay.textContent = '00:00';
        }
    }

    document.addEventListener('DOMContentLoaded', init);
})();
