# Changelog

## 2025-12-04

### Bug Fix: POI Remove Button Visibility for Regular Users
- Fixed issue where regular users saw the "Remove" button for ALL POIs instead of only their own
- Simplified ownership check in `renderPoiList()` to only use `ownPoiIds` Set, matching the delete logic
- **File changed**: `assets/js/app.js`

## 2025-12-03

### Server Management: Python HTTP Server Restart
- Killed all running Python processes and restarted the HTTP server on port 8000 for local development

### Bug Fix: Login Now Works Even Without Firebase Seeding

Fixed login issues where super admin accounts couldn't be created in Firebase.

#### Changes

- **[assets/js/user-auth.js](assets/js/user-auth.js)**:
  - Renamed `firebaseDatabaseModule` to `userAuthDbModule` to avoid conflict with database.js
  - Made `seedSuperAdmins()` a soft-fail function with better error logging
  - Added fallback login for super admins: if Firebase seeding fails, login checks against hardcoded credentials directly
  - Made admin username matching case-insensitive (misho = Misho = MISHO)
  - Added extensive logging to help debug login issues
  - Will attempt to seed admin to Firebase on successful hardcoded login

- **[assets/js/app.js](assets/js/app.js)**:
  - Added 500ms delay after Firebase anonymous auth to ensure auth state propagates

#### How to Login

Use these credentials (case-insensitive username):
- **Misho** / `123456`
- **Oleg** / `654321`

#### Note: Deploy Firebase Rules

For new user registration to work, deploy the security rules:
```
firebase deploy --only database
```

Or update rules in Firebase Console > Realtime Database > Rules.

---

### Major: Username/Password Authentication System

Complete overhaul of the authentication system. Replaced Firebase Anonymous Auth (which created new UIDs on each session) with a proper username/password system where POI ownership is tied to username instead of Firebase UID.

#### New Features

1. **User Authentication**
   - Login with username/password
   - User registration with username/password
   - 6-hour session expiry with automatic re-login prompt
   - Sessions persist across page reloads within expiry window

2. **Super Admin Accounts**
   - Two hardcoded super admin accounts: Misho (password: 123456), Oleg (password: 654321)
   - Admins can delete ANY POI (not just their own)
   - Admin panel visible only to super admins in sidebar

3. **Admin Panel**
   - Delete individual POIs
   - Delete all POIs at once
   - View all POIs with creator info

4. **POI Ownership**
   - Ownership now based on USERNAME (persistent) instead of Firebase UID (ephemeral)
   - Users can always remove POIs they created, even after page reload
   - Admins can remove any POI

#### File Changes

- **[assets/js/user-auth.js](assets/js/user-auth.js)** (NEW):
  - Complete authentication module with login, register, logout
  - Session management with 6-hour expiry
  - Password hashing
  - Super admin seeding
  - Admin functions for POI management

- **[assets/js/app.js](assets/js/app.js)** (REWRITTEN):
  - Replaced old profile modal with auth modal handling
  - Updated POI ownership to use username instead of Firebase UID
  - Added admin panel functionality
  - Added logout functionality
  - Removed old anonymous auth integration

- **[assets/js/auth.js](assets/js/auth.js)** (SIMPLIFIED):
  - Reduced to minimal Firebase anonymous auth for database access only
  - User identity now handled by user-auth.js

- **[index.html](index.html)**:
  - Replaced profile modal with login/register modal with tabs
  - Added admin panel section in sidebar (hidden for non-admins)
  - Added logout button
  - Added user-auth.js script

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Added auth tabs styling
  - Added auth form inputs styling
  - Added auth error message styling
  - Added admin panel section styling
  - Added logout section styling

- **[firebase-security-rules.json](firebase-security-rules.json)**:
  - Added `users` collection for storing user accounts
  - Updated rules to allow read/write for authenticated users

#### Technical Details

- Users stored in Firebase at `users/{username}` with hashed password
- Sessions stored in localStorage with expiry timestamp
- POIs now use `creatorId: username` instead of Firebase UID
- Firebase anonymous auth still used for database connection, but not for user identity

---

## 2025-12-03

### Dark Mode Implementation

Added dark mode support with HSL color system, automatic system preference detection, and manual toggle.

#### Changes

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Converted all HEX color values to HSL format in `:root` variables
  - Added `[data-theme="dark"]` selector with dark mode HSL color values
  - Added `prefers-color-scheme: dark` media query for automatic system preference detection
  - Replaced hardcoded colors throughout the file with CSS variables for theme consistency
  - Added new CSS variables: `--scrollbar-track`, `--scrollbar-thumb`, `--input-bg`, `--modal-overlay`, `--error-bg`, `--distance-bg`, `--poi-item-bg`, `--poi-confirm-bg`
  - Added `.theme-toggle` button styles with sun/moon icon visibility logic

- **[index.html](index.html)**:
  - Added theme toggle button in header with sun (☀️) and moon (🌙) emoji icons

- **[assets/js/app.js](assets/js/app.js)**:
  - Added `THEME_STORAGE_KEY` constant for localStorage persistence
  - Added `initializeTheme()` function that runs immediately to prevent flash of wrong theme
  - Added `toggleTheme()` function to switch between light/dark modes
  - Added `handleSystemThemeChange()` to listen for OS preference changes
  - Added `setupThemeToggle()` to wire up the toggle button event listener
  - Theme preference is saved to localStorage and persists across sessions

#### Features
- Automatic detection of system dark/light mode preference
- Manual toggle button to override system preference
- Theme choice persists in localStorage
- Smooth transitions between themes
- All UI components properly themed (inputs, modals, scrollbars, etc.)

---

## 2025-11-24

### Summary
Implemented and fixed new features for Profile customization and Session Points of Interest (POIs). Resolved critical issues with map rendering during search, security rules, and marker visibility.

### Changes

#### 1. Firebase Security & Configuration
- **Updated `firebase-security-rules.json`**:
    - Allowed new profile fields in `locations/$userId`: `username`, `avatar`, `ready`, `readyUpdatedAt`.
    - Added read/write rules for the new `sessionPois` collection.
- **Added `firebase.json`**: Created deployment configuration file.

#### 2. Profile Features
- **Avatar & Username**: Enabled saving and syncing of user profile data to Firebase.
- **XSS Protection**: Applied `escapeHtml()` to usernames in the user list to prevent script injection.

#### 3. Points of Interest (POI) Feature
- **Map "Disappearing" Fix**: Updated `ensurePlacesServices` in `app.js` to initialize `PlacesService` with a detached div (or the map instance directly) instead of the map container, preventing the map from being cleared/replaced during search.
- **Search UX Improvements**:
    - Prevented "Enter" key in search box from submitting the form prematurely (which triggered manual coordinate validation).
    - Hidden manual Latitude/Longitude fields by default (`display: none` in `styles.css`) to declutter UI.
- **Visual Feedback**:
    - Added logic to **automatically zoom and center** the map (zoom level 18) when a place is selected.
    - Implemented a **bouncing red marker** (using standard `google.maps.Marker`) to preview the location before saving.
- **Confirmation Flow**:
    - Replaced the blocking browser `confirm()` popup and the overlay modal with an **inline confirmation UI** inside the sidebar.
    - Added "Add Place" and "Cancel" buttons that appear dynamically upon selection.

#### 4. Map & Marker System Refactoring
- **Fixed Marker Visibility**:
    - Switched POI markers from `AdvancedMarkerElement` (which failed silently due to missing Map ID) to standard `google.maps.Marker`.
    - Added robust error handling and logging for marker creation.
- **Race Condition Fix**: Added logic to recreate/refresh all POI markers 500ms after map initialization to ensure they appear even if data loaded before the map was ready.
- **Styling**: Increased POI marker size (scale 12) and border thickness for better visibility against standard map elements.

#### 5. API Configuration
- **Identified Issue**: `ApiTargetBlockedMapError` due to missing "Places API" permission.
- **Resolution**: User updated Google Cloud Console to allow "Places API" on the restricted API key.

#### 6. Documentation & Rules
- **Added `.cursorrules`**: Created file to enforce changelog updates for future sessions.
- **Updated `README.md`**: Added "Run the Application (Local Development)" section with Python server instructions to address Maps API file protocol restrictions.

#### 7. Map Click to Add POI Feature
- **New Feature**: Users can now click anywhere on the map to add that location as a POI.
- **Implementation**:
    - Added map click event listener in `maps.js` that captures coordinates.
    - Created `handleMapClick()` function in `app.js` that uses reverse geocoding to identify clicked location.
    - Extracts meaningful name from address components (establishment, route, or first part of address).
    - Reuses existing preview marker and inline confirmation UI flow.
    - Automatically centers map and shows bouncing preview marker when location is clicked.
    - Falls back to coordinate-based name if geocoding fails.
- **Known Issue**: Requires **Geocoding API** to be enabled in Google Cloud Console for name extraction to work. Without it, locations default to coordinate-based names.
- **Marker Z-Index Fix**: Added delay and maximum z-index (999999999) to ensure preview marker appears above Google Maps InfoWindows/tooltips.
- **API Key Fix**: Updated config to use the correct Firebase-generated API key for both Firebase and Google Maps services.

#### 8. POI Naming Accuracy
- Improved `handleMapClickFallback` in `assets/js/app.js` to resolve a bug where clicking a POI on the map populated the sidebar "Name" field with the street instead of the actual place. The flow now pulls a `place_id` from reverse geocoding, fetches full Place Details (name, address, coordinates), and only falls back to the street name if Google cannot supply a label.
- Added a reusable `populatePoiSelection` helper so every entry point (map clicks, search results, manual fallbacks) fills the form, centers the map, and shows the preview marker consistently.
- Updated `fetchPoiDetails` to accept fallback coordinates and reuse the new helper, ensuring both search-driven and map-driven selections produce the same UI behavior.
