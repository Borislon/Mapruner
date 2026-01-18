// Google Maps Integration Module

let map = null;
let currentUserMarker = null;
let userMarkers = new Map(); // Map of userId -> marker
let poiMarkers = new Map(); // Map of poiId -> marker
let mapInitialized = false;
const MAP_DEFAULT_AVATAR = '🙂';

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
        const pinElement = createAvatarMarkerElement(avatar, '#1a73e8');
        
        if (!currentUserMarker) {
            currentUserMarker = new AdvancedMarkerElement({
                map: map,
                position: { lat, lng },
                content: pinElement,
                title: label
            });
        } else {
            currentUserMarker.position = { lat, lng };
            currentUserMarker.content = pinElement;
            currentUserMarker.title = label;
        }
        
        // Center map on user's location (optional - can be toggled)
        // map.setCenter({ lat, lng });
    } catch (error) {
    }
}

/**
 * Create or update marker for another user
 * @param {string} userId - User ID
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 */
async function updateUserMarker(userId, lat, lng, options = {}) {
    // #region agent log
    const isNewMarker = !userMarkers.has(userId);
    fetch('http://127.0.0.1:7242/ingest/bac47ec3-1512-4f1b-94cd-6f686f21858c',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'maps.js:108',message:'updateUserMarker CALLED',data:{userId:userId?.substring(0,8),lat:lat,lng:lng,isNewMarker:isNewMarker,existingMarkersCount:userMarkers.size},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    
    if (!map) {
        return;
    }
    
    try {
        const { AdvancedMarkerElement } = await google.maps.importLibrary('marker');
        
        const avatar = options.avatar || MAP_DEFAULT_AVATAR;
        const label = options.label || `User: ${userId.substring(0, 6)}...`;
        const pinElement = createAvatarMarkerElement(avatar, '#34a853');
        
        if (!userMarkers.has(userId)) {
            const marker = new AdvancedMarkerElement({
                map: map,
                position: { lat, lng },
                content: pinElement,
                title: label
            });
            
            userMarkers.set(userId, marker);
            
            // #region agent log
            fetch('http://127.0.0.1:7242/ingest/bac47ec3-1512-4f1b-94cd-6f686f21858c',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'maps.js:132',message:'NEW MARKER ADDED - calling adjustMapBounds',data:{userId:userId?.substring(0,8),totalMarkers:userMarkers.size},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
            // #endregion
            
            // Only adjust map bounds when a NEW marker is added, not on every position update
            // This allows users to zoom and pan without the map auto-resizing
            adjustMapBounds();
        } else {
            const marker = userMarkers.get(userId);
            if (marker) {
                marker.position = { lat, lng };
                marker.content = pinElement;
                marker.title = label;
            }
            // #region agent log
            fetch('http://127.0.0.1:7242/ingest/bac47ec3-1512-4f1b-94cd-6f686f21858c',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'maps.js:142',message:'MARKER UPDATED - NOT calling adjustMapBounds',data:{userId:userId?.substring(0,8),lat:lat,lng:lng},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
            // #endregion
            // Do NOT call adjustMapBounds() here - only update marker position
            // This prevents the map from auto-resizing on every player movement
        }
    } catch (error) {
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/bac47ec3-1512-4f1b-94cd-6f686f21858c',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'maps.js:144',message:'updateUserMarker ERROR',data:{userId:userId?.substring(0,8),error:error?.message},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
        // #endregion
    }
}

function createAvatarMarkerElement(avatar, borderColor) {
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
    wrapper.textContent = avatar || MAP_DEFAULT_AVATAR;
    return wrapper;
}

/**
 * Remove marker for a user
 * @param {string} userId - User ID
 */
function removeUserMarker(userId) {
    // #region agent log
    const stackTrace = new Error().stack;
    const caller = stackTrace ? stackTrace.split('\n')[2]?.trim() : 'unknown';
    const hadMarker = userMarkers.has(userId);
    fetch('http://127.0.0.1:7242/ingest/bac47ec3-1512-4f1b-94cd-6f686f21858c',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'maps.js:167',message:'removeUserMarker CALLED',data:{userId:userId?.substring(0,8),hadMarker:hadMarker,markersBefore:userMarkers.size,caller:caller},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    
    const marker = userMarkers.get(userId);
    if (marker) {
        marker.map = null; // Remove from map
        userMarkers.delete(userId);
    }
    
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/bac47ec3-1512-4f1b-94cd-6f686f21858c',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'maps.js:195',message:'removeUserMarker - NOT calling adjustMapBounds',data:{userId:userId?.substring(0,8),markersAfter:userMarkers.size},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    
    // Do NOT call adjustMapBounds() here - only adjust when adding new markers
    // This prevents the camera from moving when markers are removed during
    // game start or visibility updates, allowing players to maintain their
    // current view (zoom/pan) without interruption
}

/**
 * Adjust map bounds to show all markers
 */
function adjustMapBounds() {
    // #region agent log
    const stackTrace = new Error().stack;
    const caller = stackTrace ? stackTrace.split('\n')[2]?.trim() : 'unknown';
    fetch('http://127.0.0.1:7242/ingest/bac47ec3-1512-4f1b-94cd-6f686f21858c',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'maps.js:181',message:'adjustMapBounds CALLED',data:{userMarkersCount:userMarkers.size,hasCurrentUserMarker:!!currentUserMarker,caller:caller,mapZoom:map?.getZoom?.(),mapCenter:map?.getCenter?.()?.toJSON?.()},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    
    if (!map || userMarkers.size === 0) {
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/bac47ec3-1512-4f1b-94cd-6f686f21858c',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'maps.js:183',message:'adjustMapBounds EARLY RETURN',data:{hasMap:!!map,userMarkersSize:userMarkers.size},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
        // #endregion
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
            // #region agent log
            fetch('http://127.0.0.1:7242/ingest/bac47ec3-1512-4f1b-94cd-6f686f21858c',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'maps.js:204',message:'fitBounds CALLED',data:{userMarkersCount:userMarkers.size,boundsNE:bounds.getNorthEast()?.toJSON?.(),boundsSW:bounds.getSouthWest()?.toJSON?.(),mapZoomBefore:map.getZoom(),mapCenterBefore:map.getCenter()?.toJSON?.()},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
            // #endregion
            map.fitBounds(bounds, { padding: 50 });
        }
    } catch (error) {
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/bac47ec3-1512-4f1b-94cd-6f686f21858c',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'maps.js:207',message:'adjustMapBounds ERROR',data:{error:error?.message},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
        // #endregion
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
    getMapInstance
};

