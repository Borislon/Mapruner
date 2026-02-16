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
            answer: '8'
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
        }
    ];

    const state = {
        currentIndex: 0,
        gameStarted: false,
        gameStartTime: 0,
        timerInterval: null,
        totalPenaltySeconds: 0,
        perRiddleStats: []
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
        ui.locationStatus = document.getElementById('locationStatus');
        ui.checkLocationBtn = document.getElementById('checkLocationBtn');
        ui.skipLocationBtn = document.getElementById('skipLocationBtn');
        ui.wordInput = document.getElementById('wordInput');
        ui.wordHint = document.getElementById('wordHint');
        ui.submitWordBtn = document.getElementById('submitWordBtn');
        ui.riddleFeedback = document.getElementById('riddleFeedback');
        ui.resultsHeaderRow = document.getElementById('resultsHeaderRow');
        ui.resultsBody = document.getElementById('resultsBody');
    }

    function setupListeners() {
        if (ui.startGameBtn) {
            ui.startGameBtn.addEventListener('click', startGame);
        }
        if (ui.checkLocationBtn) {
            ui.checkLocationBtn.addEventListener('click', handleLocationCheck);
        }
        if (ui.skipLocationBtn) {
            ui.skipLocationBtn.addEventListener('click', handleLocationSkip);
        }
        if (ui.submitWordBtn) {
            ui.submitWordBtn.addEventListener('click', handleWordSubmit);
        }
        if (ui.wordInput) {
            ui.wordInput.addEventListener('keydown', (event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    handleWordSubmit();
                }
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
            if (ui.locationStatus) {
                ui.locationStatus.textContent = 'Press check to see how far you are.';
            }
        } else if (riddle.type === 'word') {
            showAction(ui.wordAction);
            hideAction(ui.locationAction);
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

        if (typeof window.getCurrentPosition !== 'function') {
            showFeedback('Location tools are not available.', 'error');
            return;
        }

        window.getCurrentPosition(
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
            },
            (error, message) => {
                const errorText = message || (error && error.message) || 'Location error.';
                showFeedback(errorText, 'error');
            }
        );
    }

    function handleLocationSkip() {
        const riddle = RIDDLES[state.currentIndex];
        if (!riddle || riddle.type !== 'location') return;
        showFeedback('Location skipped (testing mode)', 'success');
        solveCurrentRiddle();
    }

    function handleWordSubmit() {
        const riddle = RIDDLES[state.currentIndex];
        if (!riddle || riddle.type !== 'word') return;

        const guess = (ui.wordInput?.value || '').trim().toLowerCase();
        if (!guess) {
            showFeedback('Enter a word first.', 'error');
            return;
        }

        if (guess === riddle.answer.toLowerCase()) {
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
        if (!ui.resultsHeaderRow || !ui.resultsBody) return;
        ui.resultsHeaderRow.innerHTML = '<th>Riddles</th>';
        ui.resultsBody.innerHTML = '';

        const timeRow = document.createElement('tr');
        timeRow.innerHTML = '<th>Time</th>';

        const mistakesRow = document.createElement('tr');
        mistakesRow.innerHTML = '<th>Mistakes</th>';

        const penaltyRow = document.createElement('tr');
        penaltyRow.innerHTML = '<th>Penalty</th>';

        let totalTimeMs = 0;
        let totalMistakes = 0;
        let totalPenalty = 0;

        state.perRiddleStats.forEach((stats, index) => {
            const endTime = stats.endTime || Date.now();
            const durationMs = Math.max(0, endTime - stats.startTime);
            totalTimeMs += durationMs;
            totalMistakes += stats.mistakes;
            totalPenalty += stats.penaltySeconds;

            ui.resultsHeaderRow.insertAdjacentHTML('beforeend', `<th>R${index + 1}</th>`);
            timeRow.insertAdjacentHTML('beforeend', `<td>${formatDuration(durationMs / 1000)}</td>`);
            mistakesRow.insertAdjacentHTML('beforeend', `<td>${stats.mistakes}</td>`);
            penaltyRow.insertAdjacentHTML('beforeend', `<td>${formatDuration(stats.penaltySeconds)}</td>`);
        });

        ui.resultsHeaderRow.insertAdjacentHTML('beforeend', '<th>Total</th>');
        timeRow.insertAdjacentHTML('beforeend', `<td>${formatDuration(totalTimeMs / 1000)}</td>`);
        mistakesRow.insertAdjacentHTML('beforeend', `<td>${totalMistakes}</td>`);
        penaltyRow.insertAdjacentHTML('beforeend', `<td>${formatDuration(totalPenalty)}</td>`);

        ui.resultsBody.appendChild(timeRow);
        ui.resultsBody.appendChild(mistakesRow);
        ui.resultsBody.appendChild(penaltyRow);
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
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('start') === '1') {
            startGame();
        }
    }

    document.addEventListener('DOMContentLoaded', init);
})();
