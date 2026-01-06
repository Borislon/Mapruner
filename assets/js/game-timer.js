// Game Timer - Countdown timer for time-limited games
// Handles time tracking and time-based win conditions

/**
 * GameTimer class
 * Manages the countdown timer for games
 */
class GameTimer {
    /**
     * @param {string} gameId - Game code
     * @param {number} durationMinutes - Game duration in minutes
     * @param {function} onTick - Callback called every second with remaining time
     * @param {function} onEnd - Callback called when timer expires
     */
    constructor(gameId, durationMinutes, onTick, onEnd) {
        this.gameId = gameId;
        this.duration = durationMinutes * 60 * 1000; // Convert to milliseconds
        this.onTick = onTick;
        this.onEnd = onEnd;
        this.intervalId = null;
        this.startTime = null;
        this.endTime = null;
        this.isPaused = false;
        this.pausedAt = null;
        this.totalPausedTime = 0;
    }
    
    /**
     * Start the timer
     * @param {number} startedAt - Timestamp when game started (from Firebase)
     */
    start(startedAt = Date.now()) {
        if (this.intervalId) {
            // Already running
            return;
        }
        
        this.startTime = startedAt;
        this.endTime = startedAt + this.duration;
        
        this.intervalId = setInterval(() => {
            if (this.isPaused) {
                return;
            }
            
            const remaining = this.getRemainingTime();
            
            if (remaining <= 0) {
                this.stop();
                if (this.onEnd) {
                    this.onEnd();
                }
                return;
            }
            
            if (this.onTick) {
                this.onTick(remaining);
            }
        }, 1000);
        
        // Trigger initial tick
        if (this.onTick) {
            this.onTick(this.getRemainingTime());
        }
    }
    
    /**
     * Stop the timer
     */
    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }
    
    /**
     * Pause the timer
     */
    pause() {
        if (!this.isPaused) {
            this.isPaused = true;
            this.pausedAt = Date.now();
        }
    }
    
    /**
     * Resume the timer
     */
    resume() {
        if (this.isPaused && this.pausedAt) {
            this.totalPausedTime += Date.now() - this.pausedAt;
            this.isPaused = false;
            this.pausedAt = null;
        }
    }
    
    /**
     * Get remaining time in milliseconds
     * @returns {number} Remaining time in ms
     */
    getRemainingTime() {
        if (!this.endTime) {
            return this.duration;
        }
        
        let now = Date.now();
        
        // Account for paused time
        if (this.isPaused && this.pausedAt) {
            now = this.pausedAt;
        }
        
        const adjustedNow = now - this.totalPausedTime;
        const remaining = this.endTime - adjustedNow;
        
        return Math.max(0, remaining);
    }
    
    /**
     * Get elapsed time in milliseconds
     * @returns {number} Elapsed time in ms
     */
    getElapsedTime() {
        return this.duration - this.getRemainingTime();
    }
    
    /**
     * Get progress percentage (0-100)
     * @returns {number} Progress percentage
     */
    getProgress() {
        const elapsed = this.getElapsedTime();
        return Math.min(100, Math.round((elapsed / this.duration) * 100));
    }
    
    /**
     * Check if more than half the time has passed
     * @returns {boolean}
     */
    isPastHalfTime() {
        return this.getElapsedTime() > this.duration / 2;
    }
    
    /**
     * Check if timer is in final minutes (for urgency UI)
     * @param {number} threshold - Minutes to consider "final"
     * @returns {boolean}
     */
    isInFinalMinutes(threshold = 5) {
        const remaining = this.getRemainingTime();
        return remaining <= threshold * 60 * 1000;
    }
    
    /**
     * Check if timer is expired
     * @returns {boolean}
     */
    isExpired() {
        return this.getRemainingTime() <= 0;
    }
    
    /**
     * Format remaining time for display
     * @param {number} ms - Milliseconds (optional, uses current remaining if not provided)
     * @returns {string} Formatted time string
     */
    formatTime(ms = null) {
        const remaining = ms !== null ? ms : this.getRemainingTime();
        
        if (remaining <= 0) {
            return '0:00';
        }
        
        const totalSeconds = Math.floor(remaining / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        
        if (hours > 0) {
            return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        }
        
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }
    
    /**
     * Format time with descriptive text
     * @returns {string} Formatted time with context
     */
    formatTimeVerbose() {
        const remaining = this.getRemainingTime();
        
        if (remaining <= 0) {
            return 'Time\'s up!';
        }
        
        const totalSeconds = Math.floor(remaining / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        
        if (minutes > 1) {
            return `${minutes} minutes remaining`;
        } else if (minutes === 1) {
            return `1 minute ${seconds} seconds remaining`;
        } else {
            return `${seconds} seconds remaining!`;
        }
    }
    
    /**
     * Get urgency level for UI styling
     * @returns {string} 'normal' | 'warning' | 'critical'
     */
    getUrgencyLevel() {
        const remaining = this.getRemainingTime();
        const remainingMinutes = remaining / 60000;
        
        if (remainingMinutes <= 1) {
            return 'critical';
        } else if (remainingMinutes <= 5) {
            return 'warning';
        }
        
        return 'normal';
    }
    
    /**
     * Clean up timer
     */
    destroy() {
        this.stop();
        this.onTick = null;
        this.onEnd = null;
    }
}

/**
 * Create a GameTimer instance
 * @param {string} gameId - Game code
 * @param {number} durationMinutes - Duration in minutes
 * @param {function} onTick - Tick callback
 * @param {function} onEnd - End callback
 * @returns {GameTimer}
 */
function createGameTimer(gameId, durationMinutes, onTick, onEnd) {
    return new GameTimer(gameId, durationMinutes, onTick, onEnd);
}

/**
 * Create timer from game settings
 * @param {object} game - Game data
 * @param {function} onTick - Tick callback
 * @param {function} onEnd - End callback
 * @returns {GameTimer|null}
 */
function createTimerFromGame(game, onTick, onEnd) {
    if (!game?.settings?.timeLimit) {
        return null;
    }
    
    const timer = new GameTimer(
        game.id,
        game.settings.timeDuration || 60,
        onTick,
        onEnd
    );
    
    // If game has started, sync timer
    if (game.startedAt) {
        timer.start(game.startedAt);
    }
    
    return timer;
}

/**
 * Check if time is up for a game (without needing active timer)
 * @param {object} game - Game data
 * @returns {boolean}
 */
function isTimeUp(game) {
    if (!game?.settings?.timeLimit || !game.startedAt) {
        return false;
    }
    
    const duration = (game.settings.timeDuration || 60) * 60 * 1000;
    const elapsed = Date.now() - game.startedAt;
    
    return elapsed >= duration;
}

/**
 * Get remaining time for a game (without active timer)
 * @param {object} game - Game data
 * @returns {number} Remaining time in ms
 */
function getRemainingGameTime(game) {
    if (!game?.settings?.timeLimit || !game.startedAt) {
        return Infinity;
    }
    
    const duration = (game.settings.timeDuration || 60) * 60 * 1000;
    const elapsed = Date.now() - game.startedAt;
    
    return Math.max(0, duration - elapsed);
}

/**
 * Format a duration in minutes for display
 * @param {number} minutes - Duration in minutes
 * @returns {string} Formatted string
 */
function formatDuration(minutes) {
    if (minutes < 60) {
        return `${minutes} min`;
    }
    
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    
    if (remainingMinutes === 0) {
        return `${hours} hr`;
    }
    
    return `${hours} hr ${remainingMinutes} min`;
}

// Export to global scope
window.GameTimer = GameTimer;
window.Timer = {
    createTimer: createGameTimer,
    createFromGame: createTimerFromGame,
    isTimeUp,
    getRemainingGameTime,
    formatDuration
};

console.log('GameTimer module loaded');

