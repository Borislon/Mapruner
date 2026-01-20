// Google Maps Integration Module

let map = null;
let currentUserMarker = null;
let userMarkers = new Map(); // Map of userId -> marker
let poiMarkers = new Map(); // Map of poiId -> marker
let mapInitialized = false;
const MAP_DEFAULT_AVATAR = '🙂';

// Debug metadata storage
let markerDebugMetadata = new Map(); // Map of userId -> { userId, username, markerType, createdAt, source, isAdmin, etc. }
let debugTooltip = null; // Tooltip element for hover
const DEBUG_MARKERS = window.DEBUG_MARKERS !== false; // Enable by default, can be disabled

/**
 * Initialize Google Map
 * @param {number} lat - Initial latitude
 * @param {number} lng - Initial longitude
 * @param {string} apiKey - Google Maps API key
 * @returns {Promise<Object>} Google Map instance
 */
async function initMap(lat, lng, apiKey) {
    if (mapInitialized && map) {
        return map;
    }
    
    try {
        const { Map } = await google.maps.importLibrary('maps');
        const { AdvancedMarkerElement } = await google.maps.importLibrary('marker');
        
        const mapElement = document.getElementById('map');
        if (!mapElement) {
            throw new Error('Map element not found');
        }
        
        // Remove placeholder overlay
        const overlay = mapElement.querySelector('.map-overlay');
        if (overlay) {
            overlay.remove();
        }
        
        map = new Map(mapElement, {
            center: { lat, lng },
            zoom: 15,
            mapId: 'DEMO_MAP_ID',
            disableDefaultUI: false,
            zoomControl: true,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true
        });
        
        mapInitialized = true;
        
        // Add click listener for map click to add POI feature
        map.addListener('click', (event) => {
            if (typeof window.handleMapClick === 'function') {
                window.handleMapClick(event.latLng.lat(), event.latLng.lng());
            }
        });
        
        // After map is initialized, recreate any POI markers that were added before map was ready
        // This is handled by the app.js calling upsertPoiMarker again when map is ready
        
        return map;
    } catch (error) {
        throw error;
    }
}

/**
 * Create or update current user's marker
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 */
async function updateCurrentUserMarker(lat, lng, options = {}) {
    if (!map) {
        return;
    }
    
    try {
        const { AdvancedMarkerElement } = await google.maps.importLibrary('marker');
        
        const avatar = options.avatar || MAP_DEFAULT_AVATAR;
        const label = options.label || 'You';
        
        // Get current user info for debug
        const currentUser = window.AppState?.currentUser;
        const currentUserId = window.AppState?.currentUserId;
        const isAdmin = currentUser?.isAdmin || false;
        const username = currentUser?.username || null;
        
        // Check for duplicate markers (admin-specific: check by username too)
        if (DEBUG_MARKERS) {
            if (isAdmin && username) {
                // Check if marker exists with same username but different userId
                for (const [uid, marker] of userMarkers.entries()) {
                    const meta = markerDebugMetadata.get(uid);
                    if (meta && meta.username === username && uid !== currentUserId) {
                        console.warn(`[DEBUG] Admin duplicate detected: Marker exists with username "${username}" but different UID: ${uid} vs ${currentUserId}`);
                    }
                }
            }
            
            // Check if currentUserId already has a marker in userMarkers (shouldn't happen)
            if (currentUserId && userMarkers.has(currentUserId)) {
                console.warn(`[DEBUG] Duplicate marker detected: currentUserId ${currentUserId} already exists in userMarkers`);
            }
        }
        
        // Create debug metadata
        const debugData = {
            userId: currentUserId || 'unknown',
            username: username,
            markerType: 'currentUser',
            createdAt: new Date().toISOString(),
            source: 'updateCurrentUserMarker',
            isAdmin: isAdmin,
            stackTrace: DEBUG_MARKERS ? new Error().stack : null
        };
        
        if (DEBUG_MARKERS) {
            console.group(`[DEBUG] updateCurrentUserMarker`);
            console.log('userId:', currentUserId);
            console.log('username:', username);
            console.log('isAdmin:', isAdmin);
            console.log('lat/lng:', lat, lng);
            console.groupEnd();
        }
        
        const pinElement = createAvatarMarkerElement(avatar, '#1a73e8', debugData);
        
        if (!currentUserMarker) {
            currentUserMarker = new AdvancedMarkerElement({
                map: map,
                position: { lat, lng },
                content: pinElement,
                title: label
            });
            
            // Store debug metadata
            if (currentUserId) {
                markerDebugMetadata.set('currentUser', debugData);
            }
        } else {
            currentUserMarker.position = { lat, lng };
            currentUserMarker.content = pinElement;
            currentUserMarker.title = label;
            
            // Update debug metadata
            if (currentUserId) {
                markerDebugMetadata.set('currentUser', debugData);
            }
        }
        
        // Center map on user's location (optional - can be toggled)
        // map.setCenter({ lat, lng });
    } catch (error) {
        if (DEBUG_MARKERS) {
            console.error('[DEBUG] Error in updateCurrentUserMarker:', error);
        }
    }
}

/**
 * Create or update marker for another user
 * @param {string} userId - User ID
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 */
async function updateUserMarker(userId, lat, lng, options = {}) {
    if (!map) {
        return;
    }
    
    try {
        const { AdvancedMarkerElement } = await google.maps.importLibrary('marker');
        
        const avatar = options.avatar || MAP_DEFAULT_AVATAR;
        const label = options.label || `User: ${userId.substring(0, 6)}...`;
        
        // Get user data from AppState for debug
        const userData = window.AppState?.otherUsers?.get(userId);
        const username = userData?.username || options.username || null;
        const currentUser = window.AppState?.currentUser;
        const currentUserId = window.AppState?.currentUserId;
        
        // Check if this is admin user's own marker (shouldn't happen)
        const isAdmin = currentUser?.isAdmin || false;
        const isOwnMarker = userId === currentUserId;
        const isAdminUsernameMatch = isAdmin && username && currentUser?.username === username;
        
        if (DEBUG_MARKERS) {
            // Admin-specific duplicate detection
            if (isAdminUsernameMatch && !isOwnMarker) {
                console.warn(`[DEBUG] Admin duplicate detected: Creating marker with username "${username}" but userId "${userId}" doesn't match currentUserId "${currentUserId}"`);
            }
            
            // Check for duplicate by username
            if (username) {
                for (const [uid, marker] of userMarkers.entries()) {
                    const meta = markerDebugMetadata.get(uid);
                    if (meta && meta.username === username && uid !== userId) {
                        console.warn(`[DEBUG] Duplicate username detected: Marker exists with username "${username}" but different userId: ${uid} vs ${userId}`);
                    }
                }
            }
        }
        
        // Create debug metadata
        const debugData = {
            userId: userId,
            username: username,
            markerType: 'otherUser',
            createdAt: new Date().toISOString(),
            source: 'updateUserMarker',
            isAdmin: false, // Will be determined from userData if available
            isInOtherUsers: !!userData,
            isInGamePlayers: false, // Will be updated if in game
            stackTrace: DEBUG_MARKERS ? new Error().stack : null
        };
        
        // Check if user is in game players
        if (window.AppState?.gameVisibility?.gamePlayers && username) {
            debugData.isInGamePlayers = window.AppState.gameVisibility.gamePlayers.has(username);
            const gamePlayerData = window.AppState.gameVisibility.gamePlayers.get(username);
            if (gamePlayerData) {
                debugData.gameTeam = gamePlayerData.team || null;
            }
        }
        
        if (DEBUG_MARKERS) {
            console.group(`[DEBUG] updateUserMarker`);
            console.log('userId:', userId);
            console.log('username:', username);
            console.log('isOwnMarker:', isOwnMarker);
            console.log('isAdminUsernameMatch:', isAdminUsernameMatch);
            console.log('lat/lng:', lat, lng);
            console.log('debugData:', debugData);
            console.groupEnd();
        }
        
        const pinElement = createAvatarMarkerElement(avatar, '#34a853', debugData);
        
        if (!userMarkers.has(userId)) {
            const marker = new AdvancedMarkerElement({
                map: map,
                position: { lat, lng },
                content: pinElement,
                title: label
            });
            
            userMarkers.set(userId, marker);
            markerDebugMetadata.set(userId, debugData);
            
            // Only adjust map bounds when a NEW marker is added, not on every position update
            // This allows users to zoom and pan without the map auto-resizing
            adjustMapBounds();
        } else {
            const marker = userMarkers.get(userId);
            if (marker) {
                marker.position = { lat, lng };
                marker.content = pinElement;
                marker.title = label;
                
                // Update debug metadata
                markerDebugMetadata.set(userId, debugData);
            }
            // Do NOT call adjustMapBounds() here - only update marker position
            // This prevents the map from auto-resizing on every player movement
        }
    } catch (error) {
        if (DEBUG_MARKERS) {
            console.error('[DEBUG] Error in updateUserMarker:', error);
        }
    }
}

function createAvatarMarkerElement(avatar, borderColor, debugData = null) {
    const wrapper = document.createElement('div');
    wrapper.style.width = '40px';
    wrapper.style.height = '40px';
    wrapper.style.borderRadius = '50%';
    wrapper.style.border = `3px solid ${borderColor}`;
    wrapper.style.backgroundColor = '#ffffff';
    wrapper.style.display = 'flex';
    wrapper.style.alignItems = 'center';
    wrapper.style.justifyContent = 'center';
    wrapper.style.fontSize = '24px';
    wrapper.style.boxShadow = '0 2px 6px rgba(0,0,0,0.25)';
    wrapper.style.position = 'relative';
    wrapper.style.cursor = DEBUG_MARKERS ? 'help' : 'default';
    wrapper.textContent = avatar || MAP_DEFAULT_AVATAR;
    
    // Add debug badge if enabled
    if (DEBUG_MARKERS && debugData) {
        const debugBadge = document.createElement('div');
        debugBadge.className = 'marker-debug-badge';
        debugBadge.style.position = 'absolute';
        debugBadge.style.top = '-4px';
        debugBadge.style.right = '-4px';
        debugBadge.style.width = '12px';
        debugBadge.style.height = '12px';
        debugBadge.style.borderRadius = '50%';
        debugBadge.style.backgroundColor = debugData.markerType === 'currentUser' ? '#1a73e8' : '#34a853';
        debugBadge.style.border = '2px solid white';
        debugBadge.style.boxShadow = '0 1px 3px rgba(0,0,0,0.3)';
        debugBadge.style.zIndex = '1000';
        if (debugData.isAdmin) {
            debugBadge.style.backgroundColor = '#ea4335';
            debugBadge.title = 'Admin User';
        }
        wrapper.appendChild(debugBadge);
        
        // Store debug data on wrapper for tooltip
        wrapper.dataset.debugUserId = debugData.userId || '';
        wrapper.dataset.debugUsername = debugData.username || '';
        
        // Add hover listeners for tooltip
        if (DEBUG_MARKERS) {
            wrapper.addEventListener('mouseenter', (e) => showDebugTooltip(e, debugData));
            wrapper.addEventListener('mouseleave', hideDebugTooltip);
            wrapper.addEventListener('mousemove', (e) => updateTooltipPosition(e));
        }
    }
    
    return wrapper;
}

/**
 * Remove marker for a user
 * @param {string} userId - User ID
 */
function removeUserMarker(userId) {
    if (DEBUG_MARKERS) {
        const meta = markerDebugMetadata.get(userId);
        console.group(`[DEBUG] removeUserMarker`);
        console.log('userId:', userId);
        console.log('username:', meta?.username || 'unknown');
        console.log('metadata:', meta);
        console.groupEnd();
    }
    
    const marker = userMarkers.get(userId);
    if (marker) {
        marker.map = null; // Remove from map
        userMarkers.delete(userId);
        markerDebugMetadata.delete(userId);
    }
    
    // Do NOT call adjustMapBounds() here - only adjust when adding new markers
    // This prevents the camera from moving when markers are removed during
    // game start or visibility updates, allowing players to maintain their
    // current view (zoom/pan) without interruption
}

/**
 * Adjust map bounds to show all markers
 */
function adjustMapBounds() {
    if (!map || userMarkers.size === 0) {
        return;
    }
    
    try {
        const { LatLngBounds } = google.maps;
        const bounds = new LatLngBounds();
        
        // Add current user marker if exists
        if (currentUserMarker && currentUserMarker.position) {
            bounds.extend(currentUserMarker.position);
        }
        
        // Add all user markers
        userMarkers.forEach(marker => {
            if (marker && marker.position) {
                bounds.extend(marker.position);
            }
        });
        
        // Only adjust if we have multiple markers
        if (userMarkers.size > 0 && currentUserMarker) {
            map.fitBounds(bounds, { padding: 50 });
        }
    } catch (error) {
    }
}

/**
 * Center map on specific location
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @param {number} zoom - Zoom level (optional)
 */
function centerMapOnLocation(lat, lng, zoom = null) {
    if (!map) return;
    
    map.setCenter({ lat, lng });
    if (zoom !== null) {
        map.setZoom(zoom);
    }
}

/**
 * Handle map resize (e.g., on orientation change)
 */
function handleMapResize() {
    if (map) {
        setTimeout(() => {
            google.maps.event.trigger(map, 'resize');
        }, 100);
    }
}

/**
 * Clear all markers
 */
function clearAllMarkers() {
    if (currentUserMarker) {
        currentUserMarker.map = null;
        currentUserMarker = null;
    }
    
    userMarkers.forEach(marker => {
        if (marker) {
            marker.map = null;
        }
    });
    
    userMarkers.clear();

    poiMarkers.forEach(marker => {
        if (marker) {
            marker.map = null;
        }
    });
    poiMarkers.clear();
}

/**
 * Create or update a POI marker
 */
async function upsertPoiMarker(poi) {
    if (!poi || typeof poi.lat !== 'number' || typeof poi.lng !== 'number') {
        return;
    }

    if (!map) {
        // Map not initialized yet, will be handled by ensureMapInitialized
        return;
    }

    try {
        // Use standard Marker instead of AdvancedMarkerElement to avoid Map ID requirement
        let marker = poiMarkers.get(poi.id);
        
        if (!marker) {
            // Create new marker
            const markerOptions = {
                map: map,
                position: { lat: poi.lat, lng: poi.lng },
                title: poi.name || 'Point of interest',
                icon: {
                    path: google.maps.SymbolPath.CIRCLE,
                    scale: 12, // Increased from 8 to 12 for larger visibility
                    fillColor: '#ff7043',
                    fillOpacity: 1,
                    strokeColor: '#fff',
                    strokeWeight: 3 // Thicker border
                },
                label: {
                    text: poi.name ? poi.name.substring(0, 2).toUpperCase() : 'PO',
                    color: '#fff',
                    fontSize: '12px', // Increased font size
                    fontWeight: 'bold'
                }
            };
            
            marker = new google.maps.Marker(markerOptions);
            
            poiMarkers.set(poi.id, marker);
        } else {
            // Update existing marker
            marker.setPosition({ lat: poi.lat, lng: poi.lng });
            marker.setTitle(poi.name || 'Point of interest');
            if (marker.getLabel()) {
                marker.setLabel({
                    text: poi.name ? poi.name.substring(0, 2).toUpperCase() : 'PO',
                    color: '#fff',
                    fontSize: '10px',
                    fontWeight: 'bold'
                });
            }
            
            // Ensure map is set (in case it was detached)
            if (marker.getMap() !== map) {
                marker.setMap(map);
            }
        }
    } catch (error) {
    }
}

function removePoiMarker(poiId) {
    const marker = poiMarkers.get(poiId);
    if (marker) {
        marker.setMap(null);
        poiMarkers.delete(poiId);
    }
}

function getMapInstance() {
    return map;
}

// ==================== DEBUG TOOLTIP FUNCTIONS ====================

/**
 * Show debug tooltip on marker hover
 */
function showDebugTooltip(event, debugData) {
    if (!DEBUG_MARKERS || !debugData) return;
    
    // Create tooltip if it doesn't exist
    if (!debugTooltip) {
        debugTooltip = document.createElement('div');
        debugTooltip.className = 'marker-debug-tooltip';
        debugTooltip.style.cssText = `
            position: absolute;
            background: rgba(0, 0, 0, 0.9);
            color: white;
            padding: 8px 12px;
            border-radius: 4px;
            font-size: 12px;
            font-family: monospace;
            z-index: 10000;
            pointer-events: none;
            white-space: pre;
            line-height: 1.4;
            max-width: 300px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        `;
        document.body.appendChild(debugTooltip);
    }
    
    // Get current user info for admin-specific checks
    const currentUser = window.AppState?.currentUser;
    const currentUserId = window.AppState?.currentUserId;
    const isAdmin = currentUser?.isAdmin || false;
    const adminUsername = currentUser?.username || null;
    
    // Build tooltip content
    let content = `Player Marker Debug Info\n`;
    content += `━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    content += `User ID: ${debugData.userId || 'unknown'}\n`;
    content += `Username: ${debugData.username || 'N/A'}\n`;
    content += `Is Admin: ${debugData.isAdmin ? 'Yes' : 'No'}\n`;
    content += `Marker Type: ${debugData.markerType || 'unknown'}\n`;
    content += `Created: ${debugData.createdAt ? new Date(debugData.createdAt).toLocaleString() : 'N/A'}\n`;
    content += `Source: ${debugData.source || 'unknown'}\n`;
    content += `In otherUsers: ${debugData.isInOtherUsers ? 'Yes' : 'No'}\n`;
    content += `In Game Players: ${debugData.isInGamePlayers ? 'Yes' : 'No'}\n`;
    if (debugData.gameTeam) {
        content += `Game Team: ${debugData.gameTeam}\n`;
    }
    
    // Admin-specific debug info
    if (isAdmin && adminUsername) {
        content += `\n**ADMIN DEBUG:**\n`;
        const isOwnMarker = debugData.userId === currentUserId;
        const isUsernameMatch = debugData.username === adminUsername;
        content += `Is Own Marker: ${isOwnMarker ? 'Yes' : 'No'}\n`;
        content += `Username Match: ${isUsernameMatch ? 'Yes' : 'No'}\n`;
        
        // Check for duplicate markers
        let duplicateCount = 0;
        for (const [uid, meta] of markerDebugMetadata.entries()) {
            if (meta && meta.username === adminUsername && uid !== debugData.userId) {
                duplicateCount++;
            }
        }
        if (duplicateCount > 0) {
            content += `⚠️ Duplicate markers: ${duplicateCount} found\n`;
        }
    }
    
    debugTooltip.textContent = content;
    debugTooltip.style.display = 'block';
    updateTooltipPosition(event);
}

/**
 * Update tooltip position based on mouse
 */
function updateTooltipPosition(event) {
    if (!debugTooltip || !event) return;
    
    const x = event.clientX + 10;
    const y = event.clientY + 10;
    
    debugTooltip.style.left = `${x}px`;
    debugTooltip.style.top = `${y}px`;
    
    // Adjust if tooltip goes off screen
    const rect = debugTooltip.getBoundingClientRect();
    if (rect.right > window.innerWidth) {
        debugTooltip.style.left = `${event.clientX - rect.width - 10}px`;
    }
    if (rect.bottom > window.innerHeight) {
        debugTooltip.style.top = `${event.clientY - rect.height - 10}px`;
    }
}

/**
 * Hide debug tooltip
 */
function hideDebugTooltip() {
    if (debugTooltip) {
        debugTooltip.style.display = 'none';
    }
}

// Listen for orientation changes
window.addEventListener('orientationchange', () => {
    handleMapResize();
});

window.addEventListener('resize', () => {
    handleMapResize();
});

// Export to global scope
window.Maps = {
    initMap,
    updateCurrentUserMarker,
    updateUserMarker,
    removeUserMarker,
    centerMapOnLocation,
    handleMapResize,
    clearAllMarkers,
    upsertPoiMarker,
    removePoiMarker,
    getMapInstance,
    // Debug functions
    getMarkerDebugMetadata: () => markerDebugMetadata,
    getUserMarkers: () => userMarkers
};

