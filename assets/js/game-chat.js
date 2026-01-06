// Game Chat - Team and cross-team messaging
// Handles real-time chat within games

/**
 * GameChat class
 * Manages chat functionality within a game
 */
class GameChat {
    /**
     * @param {string} gameId - Game code
     * @param {object} currentPlayer - Current player info
     */
    constructor(gameId, currentPlayer) {
        this.gameId = gameId;
        this.player = currentPlayer;
        this.listeners = [];
        this.messageHandlers = [];
    }
    
    /**
     * Update current player info
     * @param {object} player - New player data
     */
    updatePlayer(player) {
        this.player = player;
    }
    
    /**
     * Send a text message
     * @param {string} text - Message text
     * @param {string} targetAudience - 'team' | 'all'
     * @returns {Promise<object>} Result
     */
    async sendMessage(text, targetAudience = 'team') {
        if (!text || text.trim().length === 0) {
            return { success: false, error: 'Message cannot be empty' };
        }
        
        if (text.length > 500) {
            return { success: false, error: 'Message too long (max 500 characters)' };
        }
        
        if (!this.player) {
            return { success: false, error: 'Not logged in' };
        }
        
        let audience;
        
        if (targetAudience === 'team') {
            audience = this.player.team;
            if (!audience) {
                return { success: false, error: 'You are not on a team' };
            }
        } else if (targetAudience === 'all') {
            // Check if cross-team chat is enabled
            const game = await window.GameManager.getGame(this.gameId);
            if (!game?.settings?.interTeamChat) {
                return { success: false, error: 'Cross-team chat is disabled for this game' };
            }
            audience = 'all';
        } else {
            return { success: false, error: 'Invalid audience' };
        }
        
        return await window.GameManager.sendChatMessage(
            this.gameId,
            this.player.username,
            text.trim(),
            audience,
            'text'
        );
    }
    
    /**
     * Send a team-only message
     * @param {string} text - Message text
     * @returns {Promise<object>} Result
     */
    async sendTeamMessage(text) {
        return this.sendMessage(text, 'team');
    }
    
    /**
     * Send a message to all players (if allowed)
     * @param {string} text - Message text
     * @returns {Promise<object>} Result
     */
    async sendGlobalMessage(text) {
        return this.sendMessage(text, 'all');
    }
    
    /**
     * Listen to chat messages
     * Filters messages based on player's team
     * @param {function} onMessage - Callback for each message
     * @returns {Promise<function>} Unsubscribe function
     */
    async listenToMessages(onMessage) {
        const unsubscribe = await window.GameManager.listenToChat(
            this.gameId,
            (messageId, message) => {
                // Filter: only show messages for player's team or 'all'
                if (this.shouldShowMessage(message)) {
                    onMessage({
                        id: messageId,
                        ...message,
                        isOwnMessage: message.senderId === this.player?.username,
                        isSystem: message.type !== 'text'
                    });
                }
            }
        );
        
        this.listeners.push(unsubscribe);
        return unsubscribe;
    }
    
    /**
     * Check if a message should be shown to current player
     * @param {object} message - Message data
     * @returns {boolean}
     */
    shouldShowMessage(message) {
        if (!this.player) {
            return false;
        }
        
        // System messages to 'all' are always shown
        if (message.team === 'all') {
            return true;
        }
        
        // Team messages only shown to that team
        if (message.team === this.player.team) {
            return true;
        }
        
        return false;
    }
    
    /**
     * Get chat history (last N messages)
     * @param {number} limit - Max messages to return
     * @returns {Promise<Array>} Messages
     */
    async getChatHistory(limit = 50) {
        const game = await window.GameManager.getGame(this.gameId);
        
        if (!game?.chat) {
            return [];
        }
        
        const messages = Object.entries(game.chat)
            .map(([id, msg]) => ({ id, ...msg }))
            .filter(msg => this.shouldShowMessage(msg))
            .sort((a, b) => a.timestamp - b.timestamp)
            .slice(-limit)
            .map(msg => ({
                ...msg,
                isOwnMessage: msg.senderId === this.player?.username,
                isSystem: msg.type !== 'text'
            }));
        
        return messages;
    }
    
    /**
     * Format message time for display
     * @param {number} timestamp - Message timestamp
     * @returns {string} Formatted time
     */
    formatTime(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        
        // If today, show time only
        if (date.toDateString() === now.toDateString()) {
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
        
        // Otherwise show date and time
        return date.toLocaleDateString([], { 
            month: 'short', 
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }
    
    /**
     * Get message type icon
     * @param {string} type - Message type
     * @returns {string} Icon emoji
     */
    getMessageIcon(type) {
        const icons = {
            'text': '',
            'system': '📢',
            'found': '🎯',
            'landmark_complete': '📍',
            'joker_used': '🃏'
        };
        return icons[type] || '';
    }
    
    /**
     * Get team badge for message
     * @param {string} team - Team name
     * @returns {object} Badge info
     */
    getTeamBadge(team) {
        const badges = {
            'hiders': { label: 'Hiders', color: '#ff7043', icon: '🏃' },
            'seekers': { label: 'Seekers', color: '#42a5f5', icon: '🔍' },
            'all': { label: 'Global', color: '#9e9e9e', icon: '🌍' }
        };
        return badges[team] || badges.all;
    }
    
    /**
     * Check if cross-team chat is available
     * @returns {Promise<boolean>}
     */
    async isCrossTeamChatEnabled() {
        const game = await window.GameManager.getGame(this.gameId);
        return game?.settings?.interTeamChat || false;
    }
    
    /**
     * Clean up all listeners
     */
    cleanup() {
        this.listeners.forEach(unsubscribe => {
            if (typeof unsubscribe === 'function') {
                unsubscribe();
            }
        });
        this.listeners = [];
    }
}

/**
 * Create a GameChat instance
 * @param {string} gameId - Game code
 * @param {object} currentPlayer - Current player
 * @returns {GameChat}
 */
function createGameChat(gameId, currentPlayer) {
    return new GameChat(gameId, currentPlayer);
}

/**
 * Send a system announcement to all players
 * @param {string} gameId - Game code
 * @param {string} message - Announcement text
 * @returns {Promise<object>} Result
 */
async function sendSystemAnnouncement(gameId, message) {
    return await window.GameManager.sendChatMessage(
        gameId,
        'system',
        message,
        'all',
        'system'
    );
}

/**
 * Send a team notification
 * @param {string} gameId - Game code
 * @param {string} team - Team to notify
 * @param {string} message - Notification text
 * @param {string} type - Message type
 * @returns {Promise<object>} Result
 */
async function sendTeamNotification(gameId, team, message, type = 'system') {
    return await window.GameManager.sendChatMessage(
        gameId,
        'system',
        message,
        team,
        type
    );
}

// Quick reply templates
const QUICK_REPLIES = {
    hiders: [
        { id: 'heading_north', text: 'Heading north' },
        { id: 'heading_south', text: 'Heading south' },
        { id: 'heading_east', text: 'Heading east' },
        { id: 'heading_west', text: 'Heading west' },
        { id: 'at_landmark', text: 'At the landmark!' },
        { id: 'need_help', text: 'Need backup!' },
        { id: 'seeker_nearby', text: '⚠️ Seeker nearby!' },
        { id: 'safe', text: 'All clear here' }
    ],
    seekers: [
        { id: 'spotted', text: 'I see someone!' },
        { id: 'checking_area', text: 'Checking this area' },
        { id: 'nothing_here', text: 'Nothing here' },
        { id: 'need_backup', text: 'Need backup!' },
        { id: 'going_north', text: 'Going north' },
        { id: 'going_south', text: 'Going south' },
        { id: 'going_east', text: 'Going east' },
        { id: 'going_west', text: 'Going west' }
    ]
};

/**
 * Get quick replies for a team
 * @param {string} team - Team name
 * @returns {Array} Quick reply options
 */
function getQuickReplies(team) {
    return QUICK_REPLIES[team] || [];
}

// Export to global scope
window.GameChat = GameChat;
window.Chat = {
    createChat: createGameChat,
    sendSystemAnnouncement,
    sendTeamNotification,
    getQuickReplies,
    QUICK_REPLIES
};

console.log('GameChat module loaded');

