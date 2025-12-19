// Mockup JavaScript - Simulates real-time location tracking

// State
let isTracking = false;
let watchId = null;
let currentUserId = null;
let currentLocation = null;
let otherUsers = new Map();
let distances = new Map();

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
    setupEventListeners();
});

// Initialize app state
function initializeApp() {
    // Generate a mock user ID (simulating Firebase Anonymous Auth)
    currentUserId = 'user_' + Math.random().toString(36).substr(2, 9);
    document.getElementById('currentUserId').textContent = currentUserId;
    
    updateStatus('ready', 'Ready to track');
    
    // Simulate other users joining
    setTimeout(() => {
        addMockUser('user_abc123', 40.7128, -74.0060); // NYC
    }, 2000);
    
    setTimeout(() => {
        addMockUser('user_xyz789', 34.0522, -118.2437); // LA
    }, 4000);
}

// Setup event listeners
function setupEventListeners() {
    const toggleBtn = document.getElementById('toggleTracking');
    toggleBtn.addEventListener('click', toggleTracking);
}

// Toggle tracking
function toggleTracking() {
    if (isTracking) {
        stopTracking();
    } else {
        startTracking();
    }
}

// Start tracking
function startTracking() {
    isTracking = true;
    const btn = document.getElementById('toggleTracking');
    btn.textContent = 'Stop Tracking';
    btn.classList.add('stop');
    
    updateStatus('tracking', 'Tracking location...');
    
    // Simulate geolocation watchPosition
    simulateLocationTracking();
    
    // Update UI periodically
    setInterval(updateUI, 1000);
}

// Stop tracking
function stopTracking() {
    isTracking = false;
    const btn = document.getElementById('toggleTracking');
    btn.textContent = 'Start Tracking';
    btn.classList.remove('stop');
    
    updateStatus('ready', 'Tracking stopped');
    
    if (watchId) {
        clearInterval(watchId);
        watchId = null;
    }
}

// Simulate location tracking
function simulateLocationTracking() {
    // Start with a mock location (San Francisco)
    let lat = 37.7749;
    let lng = -122.4194;
    
    watchId = setInterval(() => {
        // Simulate small movements
        lat += (Math.random() - 0.5) * 0.001;
        lng += (Math.random() - 0.5) * 0.001;
        
        currentLocation = { lat, lng };
        
        // Update current user location display
        document.getElementById('currentLat').textContent = lat.toFixed(6);
        document.getElementById('currentLng').textContent = lng.toFixed(6);
        
        // Simulate updating Firebase (in real app)
        // firebase.database().ref(`locations/${currentUserId}`).set({ lat, lng, timestamp: Date.now() });
        
        // Update distances
        calculateDistances();
    }, 2000);
}

// Add mock user
function addMockUser(userId, lat, lng) {
    otherUsers.set(userId, {
        lat,
        lng,
        timestamp: Date.now()
    });
    
    // Simulate user movement
    setInterval(() => {
        if (otherUsers.has(userId)) {
            const user = otherUsers.get(userId);
            user.lat += (Math.random() - 0.5) * 0.001;
            user.lng += (Math.random() - 0.5) * 0.001;
            user.timestamp = Date.now();
            calculateDistances();
            updateUsersList();
        }
    }, 3000);
    
    updateUsersList();
    calculateDistances();
}

// Update users list UI
function updateUsersList() {
    const usersList = document.getElementById('usersList');
    
    if (otherUsers.size === 0) {
        usersList.innerHTML = '<p class="empty-state">No other users connected</p>';
        return;
    }
    
    usersList.innerHTML = '';
    
    otherUsers.forEach((user, userId) => {
        const userItem = document.createElement('div');
        userItem.className = 'user-item';
        
        const timeAgo = Math.floor((Date.now() - user.timestamp) / 1000);
        const timeText = timeAgo < 60 ? `${timeAgo}s ago` : `${Math.floor(timeAgo / 60)}m ago`;
        
        userItem.innerHTML = `
            <div class="user-item-header">
                <span class="user-item-id">${userId}</span>
                <span class="user-item-time">${timeText}</span>
            </div>
            <div class="user-item-location">
                Lat: ${user.lat.toFixed(6)}, Lng: ${user.lng.toFixed(6)}
            </div>
        `;
        
        usersList.appendChild(userItem);
    });
}

// Calculate distances using Haversine formula
function calculateDistances() {
    if (!currentLocation || otherUsers.size === 0) {
        return;
    }
    
    distances.clear();
    
    otherUsers.forEach((user, userId) => {
        const distance = haversineDistance(
            currentLocation.lat,
            currentLocation.lng,
            user.lat,
            user.lng
        );
        distances.set(userId, distance);
    });
    
    updateDistancesList();
}

// Haversine formula implementation
function haversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in kilometers
    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    
    return distance;
}

// Convert degrees to radians
function toRadians(degrees) {
    return degrees * (Math.PI / 180);
}

// Update distances list UI
function updateDistancesList() {
    const distancesList = document.getElementById('distancesList');
    
    if (distances.size === 0) {
        distancesList.innerHTML = '<p class="empty-state">Calculate distances when users connect</p>';
        return;
    }
    
    distancesList.innerHTML = '';
    
    distances.forEach((distance, userId) => {
        const distanceItem = document.createElement('div');
        distanceItem.className = 'distance-item';
        
        let distanceText = distance.toFixed(2);
        let unit = 'km';
        
        // Convert to meters if less than 1km
        if (distance < 1) {
            distanceText = (distance * 1000).toFixed(0);
            unit = 'm';
        }
        
        distanceItem.innerHTML = `
            <div class="distance-item-header">
                <span class="distance-item-users">You ↔ ${userId}</span>
            </div>
            <div>
                <span class="distance-item-value">${distanceText}</span>
                <span class="distance-item-unit">${unit}</span>
            </div>
        `;
        
        distancesList.appendChild(distanceItem);
    });
}

// Update status indicator
function updateStatus(type, text) {
    const statusDot = document.getElementById('statusDot');
    const statusText = document.getElementById('statusText');
    
    statusDot.className = 'status-dot';
    
    if (type === 'tracking') {
        statusDot.classList.add('tracking');
    } else if (type === 'ready') {
        statusDot.classList.add('active');
    }
    
    statusText.textContent = text;
}

// Update UI periodically
function updateUI() {
    if (isTracking) {
        updateUsersList();
        calculateDistances();
    }
}

