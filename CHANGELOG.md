# Changelog

## 2026-02-16

### Fix: Request Location Permission Before Starting Tracking

Fixed location tracking to properly request permission before starting position watching. On mobile browsers, `watchPosition()` may not trigger the permission prompt, so the app now first calls `getCurrentPosition()` to request permission, then starts watching position only after permission is granted. Added permission state checking to detect previously denied permissions and provide better error messages.

#### Changes

- **[assets/js/app.js](assets/js/app.js)**:
  - Modified `startTracking()` to check permission state first using Permissions API (if available)
  - Detects when permission was previously denied and shows specific instructions
  - First requests permission using `getCurrentPosition()` to trigger browser prompt
  - Only starts `watchPosition()` after permission is successfully granted
  - Improved button state management during permission request (shows "Requesting permission..." and disables button)
  - Updates UI with initial position immediately after permission is granted
  - Enhanced error messages with device-specific instructions for enabling location access
  - Properly handles permission denial and resets button state

- **[assets/js/geolocation.js](assets/js/geolocation.js)**:
  - Added `checkPermissionState()` function to check geolocation permission using Permissions API
  - Returns 'granted', 'denied', or 'prompt' state
  - Gracefully handles browsers that don't support Permissions API

#### Rationale

On mobile browsers, especially on first use, the browser's location permission prompt may not appear when calling `watchPosition()` directly. By first calling `getCurrentPosition()`, we ensure the permission prompt appears, allowing users to grant permission without manually enabling it in browser settings. Additionally, if permission was previously denied, the browser won't show the prompt again. The app now detects this state and provides clear instructions on how to enable location access in browser settings, improving the user experience and reducing confusion.

---

## 2026-02-16

### Feature: Remove Skip Button and Add Spam Detection for Location Permission

Removed the "Skip (Testing)" button from location riddles and added a hidden bypass feature: if the "Enable Location Access" button is pressed 5 times within 2 seconds, the riddle is automatically solved.

#### Changes

- **[assets/js/secret-game.js](assets/js/secret-game.js)**:
  - Removed `handleLocationSkip()` function
  - Removed skip button from UI cache and event listeners
  - Added `permissionButtonClicks` array to state to track button clicks
  - Enhanced `handleRequestPermission()` with spam detection: tracks clicks and timestamps
  - If 5 clicks occur within 2 seconds, automatically solves the riddle (testing bypass)
  - Resets click tracking when riddle changes or permission is granted

- **[secret-game.html](secret-game.html)**:
  - Removed "Skip (Testing)" button from location action section

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Removed "Skip (Testing)" button from both mobile and desktop templates

#### Rationale

The skip button was removed for a cleaner interface. The spam detection feature provides a hidden testing bypass that requires rapid clicking (5 times in 2 seconds), making it unlikely to be triggered accidentally while still allowing quick testing when location is disabled.

---

## 2026-02-16

### Feature: Added Final Location Riddle to Secret Game

Added the seventh and final riddle as a location-based challenge, bringing the total number of riddles to 7.

#### Changes

- **[assets/js/secret-game.js](assets/js/secret-game.js)**:
  - Added new location riddle as the last riddle in the game
  - Riddle text: "Следващата и последна спирка се намира до едно наше много любимо място, място където се изпълваме с енергия и засищаме празните стомаси. Макар, че срещаме Матея, Ще идем пка и пак и пак. А сега на къде сме?"
  - Location coordinates: 42.15008669711154, 24.745150540078075
  - Radius: 15 meters (default)

#### Rationale

This completes the secret game with a final location challenge that leads players to a special place mentioned in the riddle text.

---

## 2026-02-16

### Feature: Multiple Answer Variations for Secret Game Riddles

Added support for multiple answer variations for two riddles to accept different spellings and formats.

#### Changes

- **[assets/js/secret-game.js](assets/js/secret-game.js)**:
  - Updated second riddle to accept: "8", "осем", "osem" (all case-insensitive)
  - Updated last riddle to accept: "магаре", "магарето", "magare", "magareto" (all case-insensitive)
  - Enhanced `handleWordSubmit()` function to support multiple valid answers via `answers` array
  - Maintains backward compatibility with single `answer` string for other riddles

#### Rationale

Players may type answers in different formats (Cyrillic vs Latin, with/without definite article). This change makes the game more forgiving and user-friendly by accepting all valid variations.

---

## 2026-02-16

### Update: Secret Game Header Title Changed to "1 YEAR WITH YOU"

Changed the header title from "Secret Game" to "1 YEAR WITH YOU" and centered it in the header.

#### Changes

- **[secret-game.html](secret-game.html)**:
  - Updated header h1 text to "1 YEAR WITH YOU"

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Updated header h1 text in both mobile and desktop templates

- **[assets/css/secret-game.css](assets/css/secret-game.css)**:
  - Changed header layout from `justify-content: space-between` to `justify-content: center` to center the title
  - Made h1 flex: 1 and text-align: center for proper centering
  - Positioned timer display absolutely on the right side to keep it visible while title is centered

---

## 2026-02-16

### Feature: Custom Start Screen for Secret Game

Added a personalized start screen before the first riddle with a celebration title and message in Bulgarian.

#### Changes

- **[secret-game.html](secret-game.html)**:
  - Updated home screen with "HAPPY 1 YEAR" title
  - Added Bulgarian message: "Честита една година сладур, преди да започнеш тази игра, трябва да ти кажа. След като минаха важните неща може да се впускаш в приключението"
  - Changed from h2 to h1 with special styling class

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Updated both mobile and desktop secret game HTML templates with new start screen content
  - Removed auto-start scripts so home screen displays first

- **[assets/js/secret-game.js](assets/js/secret-game.js)**:
  - Removed URL parameter auto-start behavior (`?start=1`)
  - Game now always starts from the home screen

- **[assets/css/secret-game.css](assets/css/secret-game.css)**:
  - Added `.start-title` styling with large font size (2.5rem), gradient animation, and uppercase text
  - Added responsive styling for mobile devices
  - Title features animated gradient effect matching the end screen style

#### Rationale

The start screen now provides a personalized introduction to the game, creating a better first impression and allowing players to read the message before starting the adventure.

---

## 2026-02-16

### Feature: Location Permission Request Button in Secret Game

Added a location permission request button that appears when location access is denied, allowing players to grant permission directly from the game interface instead of manually enabling it in browser settings.

#### Changes

- **[assets/js/secret-game.js](assets/js/secret-game.js)**:
  - Fixed geolocation API call to use `window.Geolocation.getCurrentPosition` instead of non-existent `window.getCurrentPosition`
  - Added `handleRequestPermission()` function to handle permission requests
  - Added permission button to UI cache and event listeners
  - Enhanced `handleLocationCheck()` to detect permission denial and show the permission button
  - Button automatically hides when permission is granted and location check succeeds
  - Improved error messages with instructions for enabling location access

- **[secret-game.html](secret-game.html)**:
  - Added "Enable Location Access" button in location action section (hidden by default)

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Added permission request button to both mobile and desktop secret game HTML templates

- **[assets/css/secret-game.css](assets/css/secret-game.css)**:
  - Added styling for `#requestPermissionBtn` with pulse animation to draw attention
  - Added disabled state styling for the permission button

#### Rationale

When location permission is denied, users previously had to manually enable it in browser settings, which was confusing and inconvenient. The new button provides a clear, in-game way to request location permission, improving user experience especially on mobile devices.

---

## 2026-02-16

### Feature: Redesigned Secret Game End Screen

Completely redesigned the end screen of the secret game with a new layout. Removed the results table and replaced it with a cleaner design showing total time (with penalties) and total mistakes in styled boxes, followed by a congratulatory message in Bulgarian and a "Back to the game" button.

#### Changes

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Replaced results table with new end screen layout
  - Added "WAAA" title
  - Added result boxes for total time (with penalties) and total mistakes
  - Added Bulgarian congratulatory message
  - Added "Back to the game" button that navigates to main game
  - Updated CSS version to 2.5 for cache busting

- **[assets/js/secret-game.js](assets/js/secret-game.js)**:
  - Completely rewrote `renderResults()` function to display new layout
  - Added event listener for "Back to the game" button
  - Updated UI caching to include new elements
  - Calculates total time with penalties correctly

- **[assets/css/secret-game.css](assets/css/secret-game.css)**:
  - Added styles for `.results-summary`, `.result-box`, `.result-label`, `.result-value`
  - Added styles for `.end-message` and `#backToGameBtn`
  - Styled result boxes with hover effects and gradient text

- **[secret-game.html](secret-game.html)**:
  - Updated end screen HTML structure to match new design
  - Updated CSS version to 2.5

---

## 2026-02-16

### Fix: Mobile Secret Game Bypasses Service Worker Routing

Fixed issue where mobile secret game was opening the MapRunner home screen instead of the secret game. The problem was that the service worker was intercepting navigation requests and serving `index.html` for all routes (SPA behavior). Mobile now writes HTML directly to the document, bypassing service worker routing, just like desktop does.

#### Changes

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Mobile: Changed from URL navigation to direct `document.write()` approach
  - Writes secret game HTML directly to current window, bypassing service worker
  - Includes auto-start script that clicks Start button automatically
  - Matches desktop behavior but in same window instead of popup

---

## 2026-02-16

### Feature: Auto-Start Secret Game on Mobile and Desktop

Updated secret game to automatically start when accessed via secret code, eliminating the need to click the "Start" button. Both mobile and desktop now launch directly into gameplay.

#### Changes

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Mobile: Changed navigation from `secret-game-home.html` to `secret-game.html?start=1` to auto-start
  - Desktop: Added auto-start script that clicks the Start button after page loads
  - Both platforms now provide seamless entry into the game

---

## 2026-02-16

### Fix: Mobile Secret Game Opening - Synchronous Navigation

Fixed issue where secret game wouldn't open on mobile devices. The problem was that mobile browsers require navigation to happen synchronously during user interaction, but the code was using `setTimeout` delays which broke the user interaction context.

#### Changes

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Removed delayed `setTimeout` calls that were breaking user interaction context on mobile
  - Link click now happens synchronously before hiding the modal (preserves user gesture)
  - Simplified approach: create link, click immediately, then clean up
  - Added try-catch with fallback to direct navigation if link click fails
  - This ensures mobile browsers recognize the navigation as a direct user action

---

## 2026-02-16 (New Word Riddle)

### Added 6th Riddle: Word Type

- **New word riddle**: Added 6th riddle about seeing the god of love and remembering when hedgehog and lentil were made, asking which animal sat across praising them
- **Answer**: "магаре"

---

## 2026-02-16 (New Location Riddle)

### Added 5th Riddle: Location Type

- **New location riddle**: Added 5th riddle asking players to remember the location of the first photo and first message sent to friends
- **Location coordinates**: 42.14379470431924, 24.749685160869365 (radius: 15 meters)
- **Skip button**: Already available for testing (from previous implementation)

---

## 2026-02-16 (Puzzle Grid Fix - Part 4)

### Puzzle Images: Rotation Fix

- **Image rotation**: Added `-1deg` rotation to grid cell images to straighten them (rotate left/counter-clockwise)
- **CSS cache busted**: Bumped `secret-game.css` version to `v=2.4`

---

## 2026-02-16 (Puzzle Grid Fix - Part 3)

### Puzzle Pieces: Size Differentiation & Grid Offset Fix

- **Puzzle pieces in row**: Reduced from 170×140px to 60×60px (smaller thumbnails in the selection row)
- **Puzzle pieces in grid**: Full-size (100% width/height) with no borders or padding when placed in grid cells
- **Grid cell offset fix**: Removed all padding and margins from grid cells and images to eliminate offset
- **Pieces row container**: Reduced min-height back to 80px to match smaller pieces
- **CSS cache busted**: Bumped `secret-game.css` version to `v=2.3`

---

## 2026-02-16 (Puzzle Grid Fix - Part 2)

### Puzzle Pieces: Match Grid Cell Size

- **Puzzle piece thumbnails**: Increased from 50×50px to 170×140px to match grid cell dimensions
- **Pieces row container**: Increased min-height from 70px to 150px to accommodate larger pieces
- **Hover scale**: Reduced from 1.1 to 1.05 for better UX with larger pieces
- **CSS cache busted**: Bumped `secret-game.css` version to `v=2.2`

---

## 2026-02-16 (Puzzle Grid Fix)

### Puzzle Grid: Image Fit & Proportions Fix

- **Grid aspect ratio**: Changed from `2/3` to `5/6` (more square, matching the original reference image)
- **Grid row proportions**: Changed from equal `repeat(3, 1fr)` to `2fr 1fr 2fr` so the middle row is shorter than top/bottom
- **Seamless fit**: Removed gap between cells (`gap: 0`) and grid padding for seamless image assembly
- **Image fill**: Changed `object-fit: cover` → `object-fit: fill` on grid cell images and puzzle piece thumbnails so images stretch to fill cells without cropping
- **Piece thumbnails**: Made square (50×50px) for consistent display in the pieces row
- **CSS cache busted**: Bumped `secret-game.css` version to `v=2.1`

---

## 2026-02-16

### UI Redesign: Secret Game — Dark Violet & Blue Theme

Complete visual overhaul of the secret game screens with a modern dark glassmorphism design, replacing the previous light/white theme.

#### Design Changes

- **Color Palette**: Switched from light (`#f8fafc` background, white cards) to a deep black (`#0a0a0f`) with violet (`#8b5cf6`) and blue (`#3b82f6`) accent tones
- **Typography**: Added Google Fonts `Inter` for a clean modern feel; gradient text on headings using violet-to-blue linear gradients; uppercase tracking on labels and progress badges
- **Cards**: Glassmorphism effect with `backdrop-filter: blur(24px)`, semi-transparent backgrounds, subtle violet border glow, and a decorative radial gradient overlay
- **Buttons**: Primary buttons use a violet → indigo → blue gradient with a shimmer animation; secondary buttons have frosted glass styling with violet borders
- **Text Input**: Dark background, centered text and placeholder, violet focus glow ring with neon-like box shadow
- **All text centered**: Headings, body text, riddle text, input labels, hints, and feedback are all center-aligned
- **Answer textbox centered**: Input text and placeholder are both `text-align: center`
- **Backgrounds**: Subtle radial gradient light spots on body (violet top, blue bottom-right), plus a SVG noise texture overlay for depth
- **Feedback States**: Error and success messages now have colored translucent backgrounds with matching neon text shadows
- **Results Table**: Dark themed with violet header gradients, hover row highlights, and styled scrollbar
- **Congratulations Screen**: Animated gradient-shifting text on the "Congratulations" heading
- **Animations**: Screen transitions use `fadeSlideUp` (opacity + translateY); buttons have shimmer sweep effect; gradient text animates on the end screen
- **Sticky Header**: Header uses backdrop blur with a violet-tinted bottom border, stays pinned at top
- **Responsive**: Mobile-friendly with proper padding, font size, and button adjustments at 640px breakpoint
- **Scrollbar & Selection**: Custom violet-themed scrollbar; purple-tinted text selection highlight

#### File Changes

- **[assets/css/secret-game.css](assets/css/secret-game.css)**: Complete rewrite — ~400 lines of modern dark theme CSS with CSS custom properties, glassmorphism, gradients, and animations
- **[secret-game.html](secret-game.html)**: Bumped CSS version to `v=2.0`; added `placeholder` attribute on word input for centered placeholder text
- **[secret-game-home.html](secret-game-home.html)**: Bumped CSS version to `v=2.0`; added `placeholder` attribute on word input
- **[assets/js/game-session.js](assets/js/game-session.js)**: Updated inline popup HTML to use CSS `v=2.0` and include input placeholder

---

## 2026-02-10

### Configuration: Switch Back to Railway Hosting

Switched the application from local development mode back to Railway hosting mode.

#### Changes

- **Environment Configuration** (`config/environment.js`):
  - Changed `ENVIRONMENT` from `'local'` to `'hosted'`
  - Updated `baseUrl` in hosted mode to automatically detect the current URL using `window.location.origin`
  - This allows the app to work with any Railway domain without manual configuration

#### Rationale

The app was previously configured for local development while Railway hosting was down. Now that hosting is back up, the app is configured to run through Railway with automatic URL detection.

---

## 2026-02-10

### Secret Game: Second Bulgarian Location Riddle Added

Added the second secret-game riddle as a location challenge in Bulgarian with coordinates `42.141929668220534, 24.742852540290468`, 15m completion radius, and distance feedback displayed in meters.

---

### Secret Game: First Riddle Image Path Updated

Updated the first secret-game riddle image source to use the real file path `assets/images/riddle_1.png`.

---

### Secret Game: First Bulgarian Word Riddle Flow Added

Added the first Bulgarian word riddle (`опера`) at the start of the secret-game sequence with case-insensitive `.toLowerCase()` answer checking, optional per-riddle image rendering below the riddle text, `Next` button wording for word riddles, and kept the placeholder/example riddle as the final entry.

---

### Fix: Google Maps Diagnostic Tool

Added a diagnostic test page to help identify and fix Google Maps API errors during local development.

#### Changes

- **Diagnostic Test Page** (`test-maps.html`):
  - Configuration check to verify API key is loaded
  - API key validation test
  - Map initialization test with error reporting
  - Console error checking guide
  - Step-by-step recommendations for fixing common issues

- **Updated Documentation**:
  - Added comprehensive Google Maps troubleshooting section to `LOCAL_DEVELOPMENT.md`
  - Includes API key restriction setup instructions
  - Lists common error messages and solutions
  - Links to Google Cloud Console pages for quick access

#### Usage

Open `http://localhost:8000/test-maps.html` in your browser to:
- Test if your API key is valid
- Check if API key restrictions allow localhost
- See specific error messages
- Get step-by-step fix recommendations

#### Common Fixes

1. **Add localhost to API key restrictions:**
   - Google Cloud Console > APIs & Services > Credentials
   - Edit API key > HTTP referrers
   - Add: `http://localhost:8000/*`

2. **Enable required APIs:**
   - Maps JavaScript API
   - Places API
   - Geocoding API

3. **Check billing is enabled** (free tier available)

---

### Development: Local Development Environment Setup

Added a complete local development environment system to work on the app while hosting is down, with easy switching back to hosted mode when hosting is restored.

#### Changes

1. **Environment Configuration System**:
   - Added `config/environment.js` to manage local vs hosted modes
   - Simple toggle: change `ENVIRONMENT` from `'local'` to `'hosted'`
   - Environment config exposed globally via `window.ENV` and `window.ENVIRONMENT`
   - Console logging shows current environment mode

2. **Local Development Server**:
   - Added `npm run dev` script to start local server on port 8000
   - Added `scripts/start-local.js` helper script with helpful messages
   - Uses `serve` package for static file serving
   - Server runs on `http://localhost:8000`

3. **Integration**:
   - Updated `index.html` to load environment config before main config
   - Added environment logging to console for debugging
   - Environment config loaded early in the page lifecycle

4. **Documentation**:
   - Created `LOCAL_DEVELOPMENT.md` with complete local development guide
   - Includes quick start, error checking, and switching instructions
   - Added testing checklist for local development

#### File Changes

- **[config/environment.js](config/environment.js)** (NEW):
  - Environment configuration with local/hosted modes
  - Base URL configuration for each environment
  - Debug flags per environment

- **[scripts/start-local.js](scripts/start-local.js)** (NEW):
  - Local development server starter script
  - Helpful console messages and instructions
  - Graceful shutdown handling

- **[package.json](package.json)**:
  - Added `dev` script: `npx serve -s -l 8000 .`
  - Added `dev:local` alias for convenience

- **[index.html](index.html)**:
  - Added environment config script loading
  - Added environment logging to console
  - Shows current mode in browser console

- **[LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md)** (NEW):
  - Complete local development guide
  - Quick start instructions
  - Error checking guide
  - Switching back to hosted mode instructions

#### Usage

**Start Local Development:**
```bash
npm run dev
```

**Switch Back to Hosted:**
1. Edit `config/environment.js`
2. Change `ENVIRONMENT = 'hosted'`
3. Update `baseUrl` with your hosted URL

#### Benefits

- Work locally while hosting is down
- Easy switching between local and hosted modes
- Clear environment indication in console
- No code changes needed to switch modes
- All features work the same in both modes

---

## 2026-02-10

### Housekeeping: Git Ignore And Public Config Template Cleanup

Added `.cursor/`, `devdocs/`, and `mockups/` to `.gitignore`, and replaced real values in `config/config.example.js` with safe placeholder credentials.

---

### Configuration: Generate `config/config.js` from Railway environment variables

Added a deploy-time config generator (`scripts/build-config.js`) and updated `npm start` to build `config/config.js` from env vars before serving, plus ignored `config/config.js` in git to keep credentials out of source control.

---

## 2026-02-09

### Configuration: Updated Firebase and Google Maps API Credentials

Updated API credentials to use new Firebase project (maprunner-4be36) and new Google Maps API key.

#### Changes

- **[config/config.js](config/config.js)**:
  - Updated Firebase configuration with new project credentials:
    - Project ID: `maprunner-4be36`
    - New API key, auth domain, database URL, and app ID
    - Added measurementId (optional Analytics ID)
  - Updated Google Maps API key to new restricted key

#### Notes

- Firebase project migrated from `maps-c9dfe` to `maprunner-4be36`
- Google Maps API key now properly restricted with HTTP referrer and API restrictions
- All configuration values verified and tested

---

## 2026-02-07

### Feature: Secret Game Riddle Flow With Timer And Results

Implemented the full secret game experience: home screen, riddle progression (location + word), live timer with penalties, and final results table. Replaced the blank pop-up with a dedicated secret-game page and added standalone UI, styling, and logic.

#### Changes

1. **Secret Game Page**:
   - Added `secret-game.html` as a standalone page with home, riddle, and end screens
   - Includes a fixed timer header and result table shell

2. **Riddle Logic + Scoring**:
   - Added `assets/js/secret-game.js` with static riddle data, flow control, per-riddle timing, and mistake tracking
   - Word riddles add +1 minute penalty per wrong attempt
   - Location riddles use geolocation + distance to solve within 15 meters

3. **Secret Game Styling**:
   - Added `assets/css/secret-game.css` for layout, buttons, feedback states, and table styling

4. **Entry Point Integration**:
   - Updated secret code handling to open `secret-game.html` instead of a blank page

#### File Changes

- **[secret-game.html](secret-game.html)**:
  - New file: secret game layout and screen structure

- **[assets/js/secret-game.js](assets/js/secret-game.js)**:
  - New file: riddle data, timer, penalties, and results rendering

- **[assets/css/secret-game.css](assets/css/secret-game.css)**:
  - New file: secret game styling and responsive layout

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Opens the secret game page when the secret code is entered

---

## 2026-02-07

### Change: Secret Game Home Screen Added

Added a dedicated home screen page for the secret game with a description and Start button that launches gameplay.

#### Changes

- **[secret-game-home.html](secret-game-home.html)**:
  - New file: secret game description and start link

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Opens the secret game home screen on secret code entry

- **[assets/js/secret-game.js](assets/js/secret-game.js)**:
  - Supports `?start=1` to auto-start the game when coming from the home screen

---

## 2026-02-07

### Fix: Secret Game Home Screen Opens Instead Of Main App

Adjusted secret code handling to write the secret game home screen directly into the popup window, bypassing SPA routing so it no longer loads the main game UI.

#### Changes

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Writes the secret game home HTML into an `about:blank` window
  - Ensures the secret game UI loads even when server routing would serve `index.html`

- **[secret-game-home.html](secret-game-home.html)**:
  - Mirrors the full secret game UI for reference and static access

---

## 2026-02-07

### Fix: Mobile Secret Game Opens In Same Tab

On mobile devices, the secret game now opens in the current tab to avoid popup permission issues with geolocation.

#### Changes

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Mobile user agents navigate directly to `secret-game-home.html`
  - Desktop keeps the popup-based secret game window

---

## 2026-01-19

### Change: Secret Game Window Now Completely Blank

Updated secret game window to display a completely blank white page with no content when the secret code is entered. Changed implementation to write HTML directly to window to bypass server routing issues. Bumped cache version to 1.2 to force update.

#### Changes

- **Secret Game Window**: Now writes blank HTML directly to window using `document.write()` to bypass server routing
- **Bypass Server Routing**: Uses `about:blank` and writes HTML inline to avoid SPA routing issues that were serving `index.html` instead
- **Cache Update**: Bumped `CACHE_VERSION` in `service-worker.js` and asset versions in `index.html` to 1.2 to ensure users get the new code
- **Styling**: Added CSS to ensure the page is completely blank with no margins, padding, or overflow
- **Cleanup**: Removed unused `secret-game.html` and `assets/secret-game.html` files since implementation now uses inline HTML

#### File Changes

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Changed from opening `assets/secret-game.html` to writing blank HTML directly to window
  - Uses `window.open('about:blank')` then `document.write()` to create blank page
  - Completely bypasses server routing and service worker interception

- **[secret-game.html](secret-game.html)** (DELETED):
  - Removed unused file - implementation now uses inline HTML writing instead

- **[assets/secret-game.html](assets/secret-game.html)** (DELETED):
  - Removed unused file - implementation now uses inline HTML writing instead

---

## 2026-01-19

### Feature: Secret Game Access via Special Code

Added a secret game mode that can only be accessed by entering a specific code "170225" in the join game menu. This opens a completely separate window that cannot be accessed through any other means.

#### Changes

1. **Secret Code Validation**:
   - Added validation in `handleJoinSubmit()` to check if the entered code is "170225"
   - When the secret code is entered, opens `secret-game.html` in a new window
   - Prevents normal game joining flow when secret code is detected

2. **Game Code Generation Protection**:
   - Updated `generateGameCode()` to ensure the secret code "170225" is never randomly generated
   - Uses a do-while loop to regenerate codes if they match the secret code

3. **Secret Game Window**:
   - Created `secret-game.html` as a separate page accessible only via the secret code
   - Styled with a distinctive gradient background and welcome message

#### File Changes

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Added secret code validation in `handleJoinSubmit()` function
  - Opens secret game window when code "170225" is entered
  - Returns early to prevent normal game joining flow

- **[assets/js/game-manager.js](assets/js/game-manager.js)**:
  - Updated `generateGameCode()` to exclude secret code "170225"
  - Added do-while loop to regenerate codes that match the secret code

- **[secret-game.html](secret-game.html)**:
  - New file: Secret game window accessible only via secret code
  - Styled welcome page for the secret game mode

#### User Experience

- **Exclusive Access**: Secret game can only be accessed by entering "170225" in join game menu
- **Separate Window**: Opens in a new window, completely isolated from the main game
- **Protected Generation**: Regular game codes will never accidentally match the secret code

---

## 2026-01-19

### Feature: Hide Session POIs Panel When Game Starts

The Session Points of Interest panel is now automatically hidden when a game starts and shown again when the game ends or is left.

#### Changes

1. **POI Section Visibility**:
   - Session POIs section is hidden when game status changes to `in_progress`
   - Session POIs section is shown again when leaving a game or when game is in lobby state
   - Updated `onGameStarted()` to hide POI section when game starts
   - Updated `clearGameVisibilityState()` to show POI section when game ends
   - Updated `updateGameVisibilityState()` to handle POI section visibility based on game status

#### File Changes

- **[assets/js/app.js](assets/js/app.js)**:
  - Added POI section hiding logic in `onGameStarted()` function
  - Added POI section showing logic in `clearGameVisibilityState()` function
  - Added POI section visibility check in `updateGameVisibilityState()` function

#### User Experience

- **Cleaner UI**: POI panel is hidden during active gameplay to reduce clutter
- **Automatic**: Visibility updates automatically based on game state
- **Consistent**: POI panel returns when game ends or is left

---

### Feature: Debug Button Now Admin-Only

The debug button in the bottom right corner is now only visible to admin users. Non-admin users will not see the debug button.

#### Changes

1. **Admin-Only Debug Button**:
   - Modified `createDebugToggleButton()` to check admin status before creating the button
   - Updated `updateAdminVisibility()` to show/hide debug button based on admin status
   - Debug button is now created only when an admin user logs in
   - Debug button is hidden/removed when non-admin users are logged in or when admin logs out

#### File Changes

- **[assets/js/app.js](assets/js/app.js)**:
  - Updated `createDebugToggleButton()` to check `AppState.currentUser.isAdmin` before creating button
  - Added debug button visibility logic to `updateAdminVisibility()` function
  - Removed automatic debug button initialization on page load
  - Debug button now only appears for authenticated admin users

#### User Experience

- **Security**: Non-admin users cannot access debug tools
- **Clean UI**: Debug button only appears when needed (for admins)
- **Dynamic**: Button visibility updates automatically on login/logout

---

### Improvement: Success Messages Now Display in Green

Updated all success messages to display in green color for better visual feedback.

#### Changes

1. **Success Message Styling**:
   - Updated `showError()` function to accept a `type` parameter ('error' or 'success')
   - Success messages now display with green background using `var(--success-color)`
   - Error messages remain red for consistency

2. **Updated Success Messages**:
   - "Location list saved successfully!" - now green
   - "Left game successfully" - now green
   - "All POIs deleted successfully" - now green
   - "Custom location added!" - now green
   - "Location set applied successfully!" - now green
   - "Location set saved successfully!" - now green
   - All other success messages - now green

#### File Changes

- **[assets/js/app.js](assets/js/app.js)**:
  - Updated `showError()` function to support `type` parameter
  - Added green styling for success messages
  - Updated success message calls to use 'success' type

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Added `.app-message.success-message` styles with green background
  - Success messages use `var(--success-color)` for consistent green theming

#### User Experience

- **Clear Visual Feedback**: Success messages are now clearly distinguished from errors
- **Consistent Styling**: All success messages use the same green color scheme
- **Better UX**: Users can quickly identify successful operations vs errors

---

### Feature: Location Selection Requirement for Game Start

Added validation to require locations to be chosen before starting a game, with a popup message in the game lobby.

#### Changes

1. **Mandatory Location Selection**:
   - Games now require at least 2 locations to be selected for the blue team before starting
   - Validation applies regardless of game mode
   - Prevents starting games without locations

2. **Popup Warning Message**:
   - When host tries to start game without locations, shows a popup message above the locations button
   - Message says "You need to chose locations before starting"
   - Message automatically hides after 5 seconds or when locations are selected
   - Styled with warning colors and icon

#### File Changes

- **[assets/js/game-manager.js](assets/js/game-manager.js)**:
  - Updated `canStartGame()` to always require locations (not just in locationList mode)
  - Returns 'NO_LOCATIONS' error when locations are missing

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Added `showLocationRequiredMessage()` function to display popup above locations button
  - Added `hideLocationRequiredMessage()` function to remove popup
  - Updated start game error handling to show popup for location errors
  - Auto-hides message when locations are successfully selected

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Added `.location-required-message` styles with warning colors
  - Added dark mode support for the message
  - Includes smooth fade-in/fade-out animations

#### User Experience

- **Clear Feedback**: Host immediately sees why game cannot start
- **Visual Guidance**: Popup appears directly above the locations button
- **Auto-Dismiss**: Message disappears when locations are selected or after timeout
- **Prevents Errors**: Cannot accidentally start game without locations

---

### Feature: Leave Game Button and Game Session Management

Added a "Leave Game" button that replaces Create/Join buttons when in a game, with automatic game cleanup and host transfer functionality.

#### Changes

1. **Leave Game Button**: 
   - Replaces "Create Game" and "Join Game" buttons when player is in a game
   - Only visible when actively in a game session
   - Prevents creating or joining new games while in an active game

2. **Automatic Game Cleanup**:
   - If last player leaves, the game session is automatically deleted
   - Prevents empty game sessions from persisting

3. **Host Transfer**:
   - If host leaves and there are other players, host is transferred to the second player
   - Second player is determined by join time (first to join after original host)
   - Game continues with new host

#### File Changes

- **[index.html](index.html)**:
  - Added "Leave Game" button in game session buttons section (initially hidden)

- **[assets/js/app.js](assets/js/app.js)**:
  - Added `updateGameSessionButtons()` function to show/hide buttons based on game state
  - Added event listener for leave game button
  - Updated `updateGameVisibilityState()` and `clearGameVisibilityState()` to update button visibility
  - Updated `gameDataUpdated` event listener to refresh button visibility

- **[assets/js/game-manager.js](assets/js/game-manager.js)**:
  - Updated `leaveGame()` function to:
    - Check if player is the last one and delete game if so
    - Transfer host to second player (by join time) if host leaves
    - Return `gameDeleted: true` when game is deleted

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Added styles for `.btn-game.leave` button
  - Added dark mode support for leave button

#### User Experience

- **Clear Game Management**: Players can easily leave games without confusion
- **No Orphaned Games**: Games are automatically cleaned up when empty
- **Seamless Host Transfer**: Games continue smoothly when host leaves
- **Prevent Conflicts**: Cannot create/join new games while in an active game

---

## 2026-01-19

### Feature: Team List with "Found" Button for Red Team

Added a team list section in the sidebar that allows players to view team members and enables red team players to mark blue team players as "found" with distance checking.

#### Changes

1. **Team List Section**: Added in sidebar between game buttons and POI section
   - Two buttons: "Blue Team" and "Red Team"
   - Shows list of all players in selected team
   - Only visible when game is in progress

2. **"Found" Button**: 
   - Only visible to red team players when viewing blue team
   - Checks distance between current player and target player
   - If within 10 meters: Sends message to all players "(player) was found and eliminated"
   - If not within 10 meters: Shows message only to current player "not close enough (distance)"

3. **Distance Checking**: Uses Haversine formula to calculate distance between players
4. **Messaging**: Integrates with game chat system to send messages to all players

#### File Changes

- **[index.html](index.html)**:
  - Added team list section HTML structure

- **[assets/js/app.js](assets/js/app.js)**:
  - Added `initializeTeamListSection()` function
  - Added `renderTeamList()` function to display team players
  - Added `handleFoundButtonClick()` function for distance checking and messaging
  - Added `getPlayerLocation()` helper function to get player locations from Firebase
  - Added `sendGameMessage()` helper function to send messages to all players
  - Updated `gameInProgress` event listener to initialize team list
  - Updated `gameDataUpdated` event listener to refresh team list

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Added styles for `.team-list-section`
  - Added styles for `.team-list-buttons` and `.btn-team`
  - Added styles for `.team-player-item` and `.btn-found`
  - Added dark mode support for team list

#### User Experience

- **Team Viewing**: Players can easily see who is on each team during gameplay
- **Found Mechanic**: Red team can mark blue team players as found when within 10 meters
- **Distance Feedback**: Clear feedback on whether players are close enough
- **Team Communication**: Automatic messaging when players are found

---

### Feature: POI Marker Visibility Restrictions Based on Team

Implemented visibility restrictions for POI markers on the map based on team assignment and game state.

#### Changes

1. **Red Team (Seekers)**: Cannot see any POI markers when game is in progress
2. **Blue Team (Hiders)**: Can only see POI markers that are in the game's location list when game is in progress
3. **Lobby State**: All players can see all POI markers before the game starts

#### File Changes

- **[assets/js/app.js](assets/js/app.js)**:
  - Added `shouldShowPoiMarker()` function to determine POI visibility based on team and game state
  - Added `refreshPoiMarkersVisibility()` function to refresh all POI markers when game state changes
  - Updated `handlePoiSnapshot()` to check visibility before adding POI markers to the map
  - Updated `updateGameVisibilityState()` to refresh POI markers when game state changes
  - Updated `clearGameVisibilityState()` to refresh POI markers when leaving a game
  - Updated `gameInProgress` event listener to refresh POI markers when game starts
  - Updated location list game data listeners to refresh POI markers when location data changes

#### User Experience

- **Red Team**: No location markers visible on map during gameplay (as intended for seekers)
- **Blue Team**: Only sees the specific locations they need to visit (from the location list)
- **Map Clarity**: Reduces map clutter and provides appropriate information based on team role

---

### Feature: Firebase Location Cleanup System

Implemented comprehensive three-layer cleanup system to prevent stale location entries in Firebase and eliminate duplicate markers for admin users.

#### Problem Solved

Location entries in Firebase were persisting after users closed their browser or disconnected, causing:
- Duplicate markers for admin users (same username, different UIDs from old sessions)
- Stale location data cluttering the database
- Confusion when old sessions appeared as active users

#### Solution: Three-Layer Cleanup System

1. **Firebase `onDisconnect()` Handler**:
   - Automatically removes location entry when Firebase connection is lost
   - Handles browser close, network drop, tab close, etc.
   - More reliable than `beforeunload` event
   - Implemented in `writeLocation()` function

2. **Login-Time Cleanup**:
   - Removes old location entries for same username when user logs in
   - Prevents duplicate markers from previous sessions
   - Removes entries older than 6 hours (stale data)
   - Runs automatically after authentication

3. **Periodic Cleanup**:
   - Runs every 30 minutes while app is active
   - Only runs if user is logged in
   - Cleans up stale entries and old sessions
   - Interval is cleared on logout or page unload

#### Implementation Details

**New Function: `cleanupOldLocationEntries(username, currentUserId)`**
- Located in `assets/js/database.js`
- Removes entries where:
  - `data.username === username` AND `uid !== currentUserId` (old sessions)
  - `(now - data.timestamp) > 6 hours` (stale entries)
- Returns cleanup statistics: `{ removed, oldSessions, staleEntries }`
- Error handling: Logs errors but doesn't block operations

**Configuration:**
- Stale entry age: 6 hours (6 * 60 * 60 * 1000 ms)
- Periodic cleanup interval: 30 minutes
- Cleanup on login: Always (when user authenticates)

#### Files Changed

- **[assets/js/database.js](assets/js/database.js)**:
  - Modified `writeLocation()` to add `onDisconnect()` handler
  - Added `cleanupOldLocationEntries()` function
  - Exported cleanup function in `window.Database`

- **[assets/js/app.js](assets/js/app.js)**:
  - Modified `onAuthSuccess()` to call cleanup on login
  - Added periodic cleanup interval (30 minutes)
  - Added `cleanupInterval` to AppState
  - Added interval cleanup in `handleLogout()` and `beforeunload` handler

#### Expected Outcomes

After implementation:
- No duplicate markers for admin users (old session entries cleaned up automatically)
- Stale location entries automatically removed (older than 6 hours)
- Cleaner Firebase database (no orphaned entries)
- Better user experience (no confusion from old sessions)
- Automatic cleanup on disconnect (more reliable than beforeunload)

---

## 2026-01-19

### Feature: Location List Requirements and Visibility Improvements

Made location list mandatory before starting a game and improved location visibility rules based on game state and team assignment.

#### Changes

1. **Mandatory Location List**: Games cannot be started without selecting locations for the blue team, even in host-only mode
2. **Lobby View (Before Game Starts)**:
   - All players (blue and red team) can see all available locations (POIs + game landmarks)
   - Location count is displayed instead of progress
3. **In-Game View (After Game Starts)**:
   - **Blue Team (Hiders)**: See only the selected locations that were chosen for the game
   - **Red Team (Seekers)**: Cannot see locations (location list section is hidden)
   - Progress tracking shows visited/remaining locations for blue team

#### File Changes

- **[assets/js/game-manager.js](assets/js/game-manager.js)**:
  - Updated `canStartGame()` to ALWAYS require location list if game mode is `locationList` (removed hostOnlyStart exception)
  - Location list validation now happens before hostOnlyStart check
  - Error message: "Cannot start game: You must select at least X locations for the blue team first"

- **[assets/js/app.js](assets/js/app.js)**:
  - Updated `renderLocationList()` to accept `gameStatus` parameter
  - Before game starts (lobby): Shows all available locations using `getAllAvailableLocations()`
  - After game starts (in_progress): Shows only selected locations from `game.locationList`
  - Updated `initializeLocationListSection()` to handle visibility based on game status and team
  - Red team: Location list section is hidden after game starts
  - Blue team: Location list section remains visible showing only selected locations
  - Progress bar and visited status only shown during active game, not in lobby
  - In lobby, shows total available location count instead

#### User Experience

- **Before Starting**: Players can browse all available locations to understand what's available
- **After Starting**: Blue team sees their mission (selected locations), red team doesn't see locations at all
- **Clear Requirements**: Host must select locations before starting, preventing games without locations

---

### Fix: Admin User Duplicate Marker Issue

Fixed the root cause of duplicate markers for admin users. The issue was that admin users could have location entries in Firebase under multiple UIDs (from different sessions), but all with the same username. The duplicate detection only checked UID, not username.

#### Root Cause

Admin user "Oleg" had location entries under:
- `OXOLHtJiwwXuuEWETQPpSKACoqv1` (current session UID) - correct
- `DIUIB2WAjBQR...` (previous session UID) - duplicate with same username

The Firebase listener picked up both entries, creating two markers for the same user.

#### Fix Applied

Added username-based filtering in addition to UID-based filtering:

1. **Database Listeners** (`setupDatabaseListeners()`):
   - Added check: Skip location entries if `data.username === currentUser.username`
   - Applied to `onUserAdded`, `onUserChanged`, and `onUserRemoved` callbacks
   - Removes duplicate entries from `otherUsers` Map if detected

2. **Visibility Function** (`shouldShowPlayerMarker()`):
   - Added check: Return `false` if `userData.username === currentUser.username`
   - Prevents duplicate markers from being shown even if they pass UID check

3. **Marker Refresh** (`refreshPlayerMarkers()`):
   - Added cleanup: Remove markers and entries from `otherUsers` if username matches current user
   - Ensures stale duplicate markers are cleaned up

#### Files Changed

- **[assets/js/app.js](assets/js/app.js)**:
  - Added username-based duplicate detection in `setupDatabaseListeners()`
  - Added username check in `shouldShowPlayerMarker()`
  - Added cleanup in `refreshPlayerMarkers()`

---

### Feature: Player Marker Debug Tools

Added comprehensive debugging tools to identify duplicate player markers, specifically for admin users. The debug system includes hover tooltips, console logging, visual indicators, and a debug panel.

#### Features Added

1. **Debug Tooltips on Markers**:
   - Hover over any player marker to see detailed debug information
   - Shows: userId, username, isAdmin status, markerType, creation timestamp, source function
   - Admin-specific info: checks for duplicate markers with same username but different UID
   - Displays game visibility state and team information

2. **Console Logging**:
   - All marker create/update/remove operations are logged with detailed information
   - Admin-specific warnings when duplicate markers are detected
   - Includes userId, username, isAdmin status, and call stack information
   - Organized with console.group() for better readability

3. **Visual Debug Indicators**:
   - Small colored badges on markers:
     - Blue badge: currentUser marker
     - Green badge: otherUser marker
     - Red badge: admin user marker
   - Badges help visually distinguish marker types

4. **Debug Panel**:
   - Toggleable panel (Ctrl+D or click bug button) showing:
     - Current user information
     - All active markers with metadata
     - Other users in AppState
     - Duplicate detection (by userId and username)
     - Admin-specific Firebase location check
     - Game visibility state
   - Real-time updates when markers change

5. **Admin-Specific Firebase Check**:
   - Checks if admin user's location exists in Firebase under both:
     - Their Firebase Anonymous Auth UID (correct)
     - Their username (potential duplicate source)
   - Identifies if duplicate is caused by username-based location entry

#### Files Changed

- **[assets/js/maps.js](assets/js/maps.js)**:
  - Added debug metadata storage (`markerDebugMetadata` Map)
  - Enhanced `createAvatarMarkerElement()` with debug badges and hover tooltips
  - Modified `updateCurrentUserMarker()` and `updateUserMarker()` with:
    - Debug metadata creation and storage
    - Duplicate detection (by userId and username)
    - Admin-specific duplicate warnings
    - Console logging
  - Added tooltip functions: `showDebugTooltip()`, `hideDebugTooltip()`, `updateTooltipPosition()`
  - Exported debug functions: `getMarkerDebugMetadata()`, `getUserMarkers()`

- **[assets/js/app.js](assets/js/app.js)**:
  - Added `checkFirebaseLocationsForAdmin()` function to check Firebase for admin username keys
  - Added `createDebugPanel()`, `refreshDebugPanel()`, `toggleDebugPanel()` functions
  - Added `createDebugToggleButton()` for easy access
  - Debug panel shows comprehensive marker and user state information
  - Keyboard shortcut: Ctrl+D (or Cmd+D on Mac) to toggle panel

- **[assets/js/database.js](assets/js/database.js)**:
  - Exported `resolveDatabaseInstance()` for debug panel Firebase access

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Added styles for `.marker-debug-tooltip`
  - Added styles for `.marker-debug-badge`
  - Added styles for `.debug-panel`, `.debug-panel-header`, `.debug-panel-content`
  - Added styles for `.debug-section`, `.debug-item`, `.debug-warning`, `.debug-success`
  - Added styles for `.debug-toggle-btn`
  - Dark mode support for all debug elements

#### Usage

- **Enable/Disable**: Set `window.DEBUG_MARKERS = false` to disable (enabled by default)
- **Toggle Panel**: Press Ctrl+D (or Cmd+D) or click the bug button (bottom-right)
- **Hover Tooltips**: Simply hover over any player marker to see debug info
- **Console Logs**: Check browser console for detailed marker operation logs

#### Expected Outcomes

The debug tools will help identify:
- Whether admin user has location stored under both UID and username in Firebase
- Whether duplicate markers have the same userId but different marker types
- Whether duplicate markers have the same username but different userIds (admin-specific issue)
- The exact source (function + call stack) of each marker creation
- Whether the duplicate check `if (visitorId === AppState.currentUserId)` is working correctly

---

### Feature: Location List Requirements and Visibility Improvements

Made location list mandatory before starting a game and improved location visibility rules based on game state and team assignment.

#### Changes

1. **Mandatory Location List**: Games cannot be started without selecting locations for the blue team, even in host-only mode
2. **Lobby View (Before Game Starts)**:
   - All players (blue and red team) can see all available locations (POIs + game landmarks)
   - Location count is displayed instead of progress
3. **In-Game View (After Game Starts)**:
   - **Blue Team (Hiders)**: See only the selected locations that were chosen for the game
   - **Red Team (Seekers)**: Cannot see locations (location list section is hidden)
   - Progress tracking shows visited/remaining locations for blue team

#### File Changes

- **[assets/js/game-manager.js](assets/js/game-manager.js)**:
  - Updated `canStartGame()` to ALWAYS require location list if game mode is `locationList` (removed hostOnlyStart exception)
  - Location list validation now happens before hostOnlyStart check
  - Error message: "Cannot start game: You must select at least X locations for the blue team first"

- **[assets/js/app.js](assets/js/app.js)**:
  - Updated `renderLocationList()` to accept `gameStatus` parameter
  - Before game starts (lobby): Shows all available locations using `getAllAvailableLocations()`
  - After game starts (in_progress): Shows only selected locations from `game.locationList`
  - Updated `initializeLocationListSection()` to handle visibility based on game status and team
  - Red team: Location list section is hidden after game starts
  - Blue team: Location list section remains visible showing only selected locations
  - Progress bar and visited status only shown during active game, not in lobby
  - In lobby, shows total available location count instead

#### User Experience

- **Before Starting**: Players can browse all available locations to understand what's available
- **After Starting**: Blue team sees their mission (selected locations), red team doesn't see locations at all
- **Clear Requirements**: Host must select locations before starting, preventing games without locations

---

## 2026-01-19

### Fix: Duplicate Player Icons on Map

Fixed a critical bug where players appeared as two separate icons when joining a game. The user's location was being rendered both by:
1. `updateCurrentUserMarker()` (blue border - correct, intended marker)
2. `updateUserMarker()` (green border - duplicate, unintended marker)

#### Root Causes

**Problem 1:** The Firebase database listener (`listenToAllUsers`) was storing the current user's own location data in `AppState.otherUsers` and creating a duplicate marker.

**Problem 2 (Main Issue):** In `game-session.js`, when creating/joining games, the code tried to get the Firebase UID using:
```javascript
const firebaseUid = window.AppState?.firebaseUid || currentUser.odeid || 'anonymous';
```
But `AppState.firebaseUid` and `currentUser.odeid` don't exist! This caused all players to be stored with `odeid: 'anonymous'` in the game data, which didn't match `AppState.currentUserId` (the actual Firebase auth UID), breaking the duplicate marker detection.

#### Fixes Applied

1. **Fixed Firebase UID retrieval in game-session.js** (lines 324, 427):
   - Changed from: `window.AppState?.firebaseUid || currentUser.odeid || 'anonymous'`
   - Changed to: `window.AppState?.currentUserId || 'anonymous'`
   - Now uses the correct Firebase anonymous auth UID

2. **Early-exit filter in database listeners** (`app.js`):
   - Added `if (visitorId === AppState.currentUserId) return;` at the entry point of `onUserAdded`, `onUserChanged`, and `onUserRemoved` callbacks
   - Prevents own user data from ever being processed or stored

3. **Safeguard in `refreshPlayerMarkers()`** (`app.js`):
   - Added explicit skip for current user's UID when iterating through `otherUsers`
   - Cleans up any stale marker if the current user somehow got into the map

4. **Cleanup on game state changes** (`app.js`):
   - Added cleanup step in `updateGameVisibilityState()` and `clearGameVisibilityState()` 
   - Removes current user from `otherUsers` Map if present
   - Removes any duplicate marker via `window.Maps.removeUserMarker()`

#### Files Changed

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Fixed `handleCreateGame()` to use `AppState.currentUserId` instead of non-existent properties
  - Fixed `handleJoinSubmit()` to use `AppState.currentUserId` instead of non-existent properties

- **[assets/js/app.js](assets/js/app.js)**:
  - Added early-exit checks in `setupDatabaseListeners()` for all three callbacks
  - Added safeguard in `refreshPlayerMarkers()` 
  - Added cleanup in `updateGameVisibilityState()` and `clearGameVisibilityState()`

---

### Fix: Removed Debug Logging Statements

Removed all leftover debug logging code that was causing continuous `ERR_CONNECTION_REFUSED` errors in the console. These were `fetch` calls to a local debug server (`http://127.0.0.1:7242`) that was not running.

- Removed 10 debug log statements from `assets/js/maps.js`
- Removed 3 debug log statements from `assets/js/app.js`

## 2026-01-16

### Feature: Location Sets Management System

Added a comprehensive Location Sets feature that allows hosts to save and reuse groups of locations across multiple games. This enables players who frequently play the same locations to create preset location sets and quickly apply them to new games.

#### Features

1. **Location Sets Modal**
   - Accessible via "Location Sets" button next to "Locations" button in lobby
   - Displays list of all saved location sets with name, location count, and creation date
   - "Use" button to apply a location set to the current game
   - "Delete" button to remove location sets

2. **Create Location Set**
   - "Add Location Set" button opens creation flow
   - First step: Select number of locations (2-15) and enter a name for the set
   - Second step: Select locations from available POIs and game landmarks
   - Supports manual selection, random selection, and custom location creation
   - Location sets are saved to Firebase for reuse across all games

3. **Use Location Set in Game**
   - Click "Use" on any location set to automatically apply it to the current game
   - Sets the location count and location list for the game
   - Same functionality as manually selecting locations

#### File Changes

- **[index.html](index.html)**:
  - Added "Location Sets" button in Location Settings square
  - Added Location Sets modal with list display
  - Added Add Location Set count modal (with name input)
  - Added Add Location Set selection modal (reusing location selection UI)

- **[assets/js/location-sets-manager.js](assets/js/location-sets-manager.js)** (NEW):
  - Complete module for managing location sets in Firebase
  - `saveLocationSet()` - Save a new location set
  - `getAllLocationSets()` - Get all saved sets
  - `getLocationSet()` - Get a specific set by ID
  - `deleteLocationSet()` - Delete a location set
  - `getAllAvailablePois()` - Get POIs for location set creation

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Added location sets modal handlers and event listeners
  - Added `showLocationSetsModal()` - Display saved location sets
  - Added `renderLocationSetsList()` - Render list of location sets
  - Added `handleUseLocationSet()` - Apply a set to current game
  - Added `handleDeleteLocationSet()` - Delete a location set
  - Added complete "Add Location Set" flow with count and selection modals
  - Reused existing location selection logic for set creation

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Added `.location-buttons-group` for grouping location buttons
  - Added `.location-sets-modal` styling
  - Added `.location-set-item` styling with hover effects
  - Added `.location-set-info` and `.location-set-actions` styling
  - Added dark mode support

- **[firebase-security-rules.json](firebase-security-rules.json)**:
  - Added `locationSets` collection rules
  - Validates location set structure (name, locations, createdAt, locationCount)
  - Validates location data within sets (id, name, lat, lng, source)
  - Allows authenticated read/write access

#### Firebase Structure

Location sets are stored at `/locationSets/{setId}`:
```json
{
  "name": "Downtown Tour",
  "locations": {
    "poi_123": {
      "id": "poi_123",
      "name": "City Park",
      "address": "123 Main St",
      "lat": 37.7749,
      "lng": -122.4194,
      "source": "poi"
    }
  },
  "createdAt": 1704531600000,
  "locationCount": 5
}
```

#### How It Works

1. **Create Set**: Host clicks "Location Sets" → "Add Location Set" → Enters count and name → Selects locations → Set is saved
2. **Use Set**: Host clicks "Location Sets" → Clicks "Use" on a saved set → Set is applied to current game
3. **Manage Sets**: Host can view all sets, see details, use them, or delete them

---

### UI: Game Lobby Settings Label and Title Updates

Added "Settings" header label above the game settings squares (matching the "Teams" header style) and simplified square titles from "Team Assignment" to "Team" and "Location Settings" to "Location" for a cleaner interface.

#### Changes

- Added "Settings" header label above the game settings container (similar to "Teams (1/10)" label)
- Changed left square title from "Team Assignment" to "Team"
- Changed right square title from "Location Settings" to "Location"

#### File Changes

- **[index.html](index.html)**:
  - Added `.game-settings-section` wrapper with `.settings-header` containing "Settings" label
  - Updated square titles to "Team" and "Location"

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Added `.game-settings-section` and `.settings-header` styles matching teams-header styling

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Updated visibility control to reference `gameSettingsSection` instead of `gameSettingsContainer`

---

### UI: Game Lobby Restructure

Restructured the game lobby layout to improve organization and user experience. The Teams section now appears directly after the Room Code, and game settings are divided into two distinct square containers side by side.

#### Changes

- **Teams Section Moved**: Teams section now appears directly below the Room Code section (previously appeared after game settings)
- **Game Settings Split**: Game settings divided into two side-by-side square containers:
  - **Left Square**: Team Assignment settings (Manual/Random buttons and Hide Teams toggle)
  - **Right Square**: Location Settings (Locations button and Show Location List toggle)
- **Improved Layout**: Clear separation between team management and game configuration options

#### File Changes

- **[index.html](index.html)**:
  - Moved Teams section to appear after Room Code section
  - Split team controls into two separate square containers with headers
  - Left square contains team assignment settings
  - Right square contains location settings

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Added `.game-settings-container` with 2-column grid layout
  - Added `.settings-square` styling for both left and right containers
  - Added `.settings-square-header` and `.settings-square-title` for section headers
  - Added `.settings-square-content` for flexible content layout
  - Added mobile responsive styles to stack squares vertically on small screens
  - Added dark mode support for settings squares

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Updated `teamControls` reference to use new `gameSettingsContainer` ID

---

## 2026-01-16

### Feature: Filter Distances by Game Membership

- Distances panel now only shows distances to players in the same game
- If player is not in a game, shows "Join a game to see distances" message
- If player is in a game but no other players yet, shows "No players in game yet"
- Improves clarity by filtering out distances to players not in the current game session

### Privacy: Remove Coordinates from Other Users Panel

- Removed coordinate display (Lat/Lng) from the "Other Users" info panel
- Coordinates are now private and only shown on the map, not in the user list
- Users can still see name, ready status, and last time seen for other users
- Improves privacy for production launch by keeping location data more private

### Fix: Camera View Interruption on Game Start

- Fixed camera view changing unexpectedly when a game starts
- Removed `adjustMapBounds()` call from `removeUserMarker()` to prevent camera movement during visibility updates
- Players can now maintain their zoom level and map position when game starts, without camera jumping or auto-resizing
- Map bounds are now only adjusted when new markers are added, not when markers are removed
- Improves user experience by allowing uninterrupted map navigation during game transitions

### Fix: Map Auto-Resize Issue on Mobile

- Fixed map auto-resizing every second during gameplay, which prevented users from zooming and panning
- Map now only auto-fits bounds when NEW player markers are added, not on every position update
- Players can now freely zoom and pan the map during gameplay without it resetting
- Map still auto-fits when players first appear or are removed (good UX)

### Fix: Modal Responsive Sizing

- Set all modal dialogs to 90% viewport width, 70% viewport height, with internal scrolling to stay within the viewport

### UI: Responsive Modal Sizing

- Desktop/Tablet: All modals now use 50% viewport width for better proportions
- Mobile (≤768px): Modals use 90% viewport width and 70% height with internal scroll
- All modal types (auth, lobby, game choice, location selection, etc.) follow consistent sizing rules
- Maintains proper viewport fit on all screen sizes

### Production: Complete Console Log Removal

- Removed ALL console.log, console.warn, console.error statements from production code
- Clean console output for production deployment
- All debug logging removed from: app.js, service-worker.js, game-manager.js, game-session.js, team-manager.js, maps.js, database.js, user-auth.js, geolocation.js, and all module files
- If debugging is needed, logs can be re-added temporarily

### Security & UX: Console Log Cleanup and Accessibility Fix

- Removed sensitive authentication debug logs (hardcoded credentials logic) from console
- Fixed ARIA accessibility warning when hiding the auth modal by properly clearing focus
- Silenced repetitive "Map not initialized" warnings to reduce console clutter
- Improved geolocation status logging for clearer fallback transitions

### Documentation: Railway Deployment Guide

- Updated README.md with Railway deployment instructions
- Added Google Maps API key configuration steps for Railway URLs
- Added Firebase authorized domains configuration for Railway deployment
- Added detailed troubleshooting section for Firebase authentication errors
- Documented required API restrictions and Firebase settings for production deployment

## 2026-01-13

### Major: Location List Feature

Implemented a comprehensive location list system that allows hosts to select 2-15 locations from Session POIs or game landmarks. Blue team (hiders) must visit all locations in their list to win. The system replaces the regular landmark system when enabled.

#### Features

1. **Location Selection System**
   - Host selects location count (2-15) via modal
   - Host can manually select locations or use random assignment
   - Locations can be chosen from Session POIs or existing game landmarks
   - Selected locations stored in game's locationList

2. **Game Mode Toggle**
   - Games can use either 'landmarks' or 'locationList' mode
   - Switching modes automatically clears the other mode's data
   - Mode stored in game settings

3. **Blue Team Visibility**
   - Host can toggle visibility of location list in lobby (before game starts)
   - Blue team can view location list in lobby if host enables it
   - Blue team always sees location list in sidebar during gameplay
   - Red team never sees location list

4. **Location Visiting**
   - Automatic visit detection via GPS proximity (50 meter threshold)
   - Locations marked as visited when blue team players get within range
   - Progress tracking with visual indicators
   - Visit status synced across all players

5. **Win Condition**
   - Blue team wins when all locations in their list are visited
   - Win condition checked automatically after each visit
   - Replaces landmark-based win condition when in locationList mode

#### File Changes

- **[assets/js/game-manager.js](assets/js/game-manager.js)**:
  - Added `gameMode` and `locationListSettings` to `DEFAULT_GAME_SETTINGS`
  - Added `visitedLocations` array to player data structure
  - Added `setGameMode()`, `setLocationListCount()`, `setLocationList()`, `getLocationList()`, `visitLocation()`, `checkLocationListWinCondition()`, `getAllAvailableLocations()` functions
  - Updated `canStartGame()` to check location list when in locationList mode
  - Updated `joinGame()` to initialize `visitedLocations` array

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Added location count selection modal handlers
  - Added location selection modal with manual/random selection
  - Added "Locations" button in lobby team controls (host only)
  - Added "Show Location List to Blue Team" toggle
  - Added location list view modal for blue team in lobby
  - Added `renderLocationListButton()` to show/hide location list button based on settings

- **[assets/js/app.js](assets/js/app.js)**:
  - Added `initializeLocationListSection()` to setup location list sidebar section
  - Added `renderLocationList()` to display locations with visit status
  - Added `checkLocationVisits()` for automatic GPS-based visit detection
  - Added `handleLocationDistanceClick()` for distance calculations
  - Updated `onGameStarted()` to initialize location list or landmarks based on game mode
  - Updated `gameInProgress` event listener to handle both modes

- **[index.html](index.html)**:
  - Added location count selection modal HTML
  - Added location selection modal HTML
  - Added "Locations" button and visibility toggle in lobby team controls
  - Added location list section in sidebar (for blue team during gameplay)

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Added styles for location count modal (slider, display)
  - Added styles for location selection modal (list, checkboxes, controls)
  - Added styles for location list section (similar to landmarks section)
  - Added styles for location list view modal (lobby view)
  - Added mobile responsive styles

- **[firebase-security-rules.json](firebase-security-rules.json)**:
  - Added `gameMode` field validation to game settings
  - Added `locationListSettings` validation (count, visibleInLobby, selectedLocationIds)
  - Added `locationList` object validation with location structure
  - Added `visitedLocations` array validation to player data

#### How It Works

1. **Host Setup**: Host clicks "Locations" button → Selects count (2-15) → Chooses locations manually or randomly → Locations saved
2. **Lobby View**: Host can toggle visibility for blue team; blue team sees button if enabled
3. **Gameplay**: Blue team sees location list in sidebar with progress; automatic visit detection when within 50m
4. **Win Condition**: Blue team wins when all locations visited; checked automatically after each visit

#### Technical Details

- Location visit detection uses Haversine formula for distance calculation
- Proximity threshold: 50 meters
- Visit detection runs on each GPS location update (throttled by rate limit)
- Location list data stored at `games/{gameId}/locationList/{locationId}`
- Settings stored at `games/{gameId}/settings/locationListSettings`

---

## 2026-01-12

### Fix: Railway Deployment

- Switched to Node.js static file server (`npx serve`) for Railway deployment
- Added `package.json` with `serve` package for reliable static file hosting
- Railway now uses Node.js instead of Python for better compatibility

### Major: Automatic Cache Management and Update System

Implemented a comprehensive solution to prevent users from seeing outdated app versions without manual intervention. Service Worker now automatically invalidates old caches on deployment and users receive a friendly notification when updates are available.

#### Features

1. **Version-Based Cache Invalidation**
   - Service Worker now uses `CACHE_VERSION` constant to track cache versions
   - Old caches are automatically deleted when a new version is deployed
   - Cache names include version number (e.g., `maprunner-assets-cache-v1.1`)
   - No manual cache clearing needed by users

2. **Improved Caching Strategy**
   - Changed from `StaleWhileRevalidate` to `NetworkFirst` for JavaScript and CSS
   - Always attempts to fetch latest assets from network first
   - Only falls back to cache if offline or network fails
   - Ensures users always get the latest code and styles

3. **Update Notification UI**
   - Detects when a new Service Worker version is ready
   - Shows non-intrusive toast notification in top-right corner
   - Users can click "Refresh" to immediately reload with new version
   - Can dismiss notification with close button (✕)
   - Beautiful animation with emoji indicator

4. **Consistent Asset Versioning**
   - All script and CSS files now use `?v=1.1` query parameter
   - Provides additional cache busting layer for browsers
   - Makes version tracking explicit and easy to manage

#### File Changes

- **[service-worker.js](service-worker.js)**:
  - Added `CACHE_VERSION` constant at top of file
  - Added `getCacheName()` helper to include version in cache names
  - Implemented `activate` event listener to clean up old caches
  - Changed assets strategy from `StaleWhileRevalidate` to `NetworkFirst`
  - Added comprehensive logging for debugging cache operations

- **[assets/js/app.js](assets/js/app.js)**:
  - Added `registerServiceWorkerWithUpdates()` function that registers SW and listens for updates
  - Added `showUpdateNotification()` that displays the update available toast
  - Listens to `updatefound` and `controllerchange` events
  - Provides "Refresh" button to reload page with new version
  - Provides close button to dismiss notification

- **[index.html](index.html)**:
  - Updated CSS link to include `?v=1.1`
  - Updated all script tags to use consistent `?v=1.1` version numbers

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Added `.sw-update-notification` container with gradient styling
  - Added `.sw-update-content` flex layout for notification content
  - Added `.sw-update-btn` for the refresh button with gradient background
  - Added `.sw-update-close-btn` for dismissing the notification
  - Added `slideIn` animation for smooth notification appearance

- **Deploy (Railway)**: Added a `Dockerfile` (Python-based) and `.dockerignore` so Railway has `python` available and can run `python -m http.server $PORT --bind 0.0.0.0`.
- **Deploy (Railway)**: Exposed port `8000` in `Dockerfile` and added a `${PORT:-8000}` fallback to reduce “Application failed to respond” (target port mismatch) issues.
  - Added dark mode support for all update notification styles
  - Added mobile responsive styles for small screens

#### How It Works

1. **On Deployment**: Update `CACHE_VERSION` in `service-worker.js` (e.g., from `1.0` to `1.1`)
2. **When User Loads**: Browser downloads new Service Worker
3. **Update Detected**: If version changed, new SW installs and becomes active
4. **User Notified**: Toast appears in top-right saying "Update Available"
5. **User Action**: 
   - Click "Refresh" → Page reloads with new version immediately
   - Click "✕" → Dismiss notification (will use new version on next page load)

#### Benefits

- Users never see outdated code (no more manual cache clearing)
- Smooth, non-intrusive notification (doesn't block interaction)
- Works offline (old version still available if network fails)
- Automatic cleanup of old caches saves browser storage space
- Developer-friendly: just update version number, everything else is automatic

---

## 2026-01-08

- **Bug Fix**: Fixed "Cannot read properties of undefined (reading 'assignTeamsRandomly')" error by adding missing `team-manager.js` script to `index.html`
- **CSS**: Added `padding-bottom: 20px` to `.modal-label` for improved spacing in modals

### Feature: Dynamic Player Visibility Based on Game State

Implemented a three-state player visibility system that controls which players are shown on the map based on the current game context. This prevents players from seeing opponents during games and improves the multiplayer experience.

#### Visibility States

| State | Condition | What You See |
|-------|-----------|--------------|
| **Not in Game** | Not logged in OR logged in but not joined a game | All "ready" players on the map |
| **In Lobby** | Joined a game with status `lobby` | Only players in the same game |
| **Game In Progress** | Game status is `in_progress` | Only teammates (or everyone if unassigned) |

#### Implementation Details

- **Visibility Filter**: New `shouldShowPlayerMarker()` function determines marker visibility based on current game state
- **Real-time Updates**: Markers automatically refresh when:
  - Joining or leaving a game
  - Game status changes (lobby → in_progress)
  - Team assignments change
  - Players join or leave the game
- **Self-marker Handling**: Your own marker is always shown (handled separately)

#### Files Changed

- **[assets/js/app.js](assets/js/app.js)**:
  - Added `gameVisibility` state to `AppState` (inGame, gameId, status, myTeam, gamePlayers)
  - Added `shouldShowPlayerMarker()` - core visibility logic
  - Added `updateGameVisibilityState()` - called when joining/updating game
  - Added `clearGameVisibilityState()` - called when leaving game
  - Added `refreshPlayerMarkers()` - refreshes all markers based on visibility
  - Modified database listener callbacks to use visibility filter
  - Added event listeners: `gameJoined`, `gameLeft`, `gameDataUpdated`

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Added `gameJoined` event dispatch when creating/joining a game
  - Added `gameLeft` event dispatch when leaving, kicked, or game deleted
  - Added `gameDataUpdated` event dispatch when game/player data changes
  - Added `dispatchPlayersUpdated()` helper for player change events

#### How It Works

1. **Before joining a game**: You see all players who have their "ready" status enabled
2. **When you join a lobby**: Map refreshes to show only players in your game session
3. **When game starts**: Map refreshes to show only your teammates
4. **When you leave**: Map refreshes to show all ready players again

---

## 2026-01-06

### Feature: Distance Button for POIs and Landmarks

Added a "📏 Distance" button to every POI and landmark. When clicked, it calculates and displays the distance between the player's current location and the point using the Haversine formula. **Works without starting a game.**

#### New Features

- **POI Distance Button**: Each POI in "Session Points of Interest" now has a distance button under View/Remove
- **Game Landmarks Section**: New sidebar section that appears during active games showing assigned landmarks
- **Progress Bar**: Visual indicator showing how many landmarks have been visited (for hiders)
- **Distance Display**: Shows distance in meters (< 1km) or kilometers (≥ 1km) with smooth fade-in animation
- **Auto-hide**: Distance display automatically fades out after 10 seconds
- **Error Handling**: Shows helpful messages when location is unavailable

#### Files Changed

- **[index.html](index.html)**:
  - Added `landmarksSection` with progress bar and landmarks list container
  - Added markup for landmark items with distance buttons

- **[assets/js/app.js](assets/js/app.js)**:
  - Updated `renderPoiList()` to add distance button to each POI
  - Added `handlePoiDistanceClick()` to handle POI distance button clicks
  - Added `calculateAndShowPoiDistance()` for POI distance calculation
  - Added `showPoiDistanceError()` for POI error states
  - Added `initializeLandmarksSection()` to setup landmarks UI when game starts
  - Added `renderGameLandmarks()` to render visible landmarks based on player's team
  - Added `handleDistanceButtonClick()` to handle landmark distance button clicks
  - Added `calculateAndShowDistance()` using existing `DistanceCalculator.haversineDistance()`
  - Listens to `gameInProgress` event to initialize landmarks

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Added `.btn-tertiary.distance` styled button for POIs
  - Added `.poi-distance-display` with fade animation
  - Added `.landmarks-section` with accent border
  - Added `.landmarks-progress` with animated progress bar
  - Added `.landmark-item` with visited/pending states
  - Added `.btn-distance` styled button for landmarks
  - Added `.landmark-distance-display` with fade animation
  - Added dark mode support for all new styles

#### How It Works

1. **For POIs (no game needed)**: Click "📏 Distance" on any POI to see how far you are
2. **For Game Landmarks**: When a game starts, the landmarks section appears with distance buttons
3. Clicking any distance button:
   - **Adjusts map view** to show both player and POI/landmark in frame
   - Uses the player's current GPS location (prompts if not tracking)
   - Calculates distance using the Haversine formula
   - Displays result with smooth animation (e.g., "250 m" or "1.5 km")
4. **Toggle behavior**: Click button again to hide the distance display

---

### Feature: Team Selection System in Lobby

Added a complete team assignment system to the game lobby. Players are divided into Blue (Hiders) and Red (Seekers) teams. Host can choose manual drag-and-drop assignment or random assignment.

#### New Features

- **Two-column team layout**: Blue team on left, Red team on right, with unassigned players in the center
- **Manual team assignment**: Host can drag-and-drop players between teams
- **Random team assignment**: Click "Random" button to shuffle players evenly between teams
- **Hide Teams toggle**: Host can hide team assignments from players until game start
- **Real-time updates**: Team changes sync instantly to all players in lobby

#### Files Changed

- **[index.html](index.html)**:
  - Added team controls section (Manual/Random buttons, Hide Teams toggle)
  - Added three-column team container (Blue, Unassigned, Red)
  - Added teams hidden overlay for non-host players
  - Made lobby modal wider to accommodate team columns

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Added 300+ lines of team selection styles
  - Blue/Red team column styling with color gradients
  - Drag-and-drop visual feedback (drag-over states)
  - Toggle switch component for Hide Teams
  - Teams hidden overlay styling
  - Mobile responsive layout (stacks columns on small screens)

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Added team state tracking (teamAssignmentMode, teamsHidden, draggedPlayer)
  - Added team UI element caching
  - `renderTeamPlayers()` - renders players into team columns
  - `renderTeamColumn()` - renders individual team column
  - Full drag-and-drop implementation (dragstart, dragend, dragover, drop handlers)
  - `setTeamMode()` - switches between manual/random modes
  - `handleRandomTeamAssignment()` - calls TeamManager for random assignment
  - `handleHideTeamsToggle()` - syncs visibility setting to Firebase
  - `updateTeamsVisibility()` - shows/hides teams based on host setting
  - Team controls visibility based on host status

- **[firebase-security-rules.json](firebase-security-rules.json)**:
  - Added `teamsHidden` field to game settings validation

#### How It Works

1. When game is created, all players start in the "Unassigned" column
2. Host sees team controls at the top of the lobby
3. **Manual mode**: Host drags players from center to Blue/Red columns
4. **Random mode**: Click "Random" to auto-assign teams (needs 2+ players)
5. "Hide Teams" toggle: When ON, non-host players see overlay instead of team assignments
6. Team assignments sync to all players in real-time via Firebase

---

### Fix: Join Game "Already Started" Error

Fixed issue where players trying to join a game would receive "This game has already started" error even when the game was still in lobby phase.

#### Changes

- **[assets/js/game-manager.js](assets/js/game-manager.js)**:
  - Added debug logging to track game status during join attempts
  - Improved `joinGame()` to check player membership first (allows rejoin)
  - Added fallback for undefined status field (treats as 'lobby')
  - Error message now includes actual status value for debugging
  - Players already in the game can now rejoin regardless of game status

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Added pre-join game data fetch for debugging
  - Added logging of game status type and value

---

### Major: Unified Game Flow - Playable Game Implementation

Complete overhaul of the game creation and start flow. Unified the lobby UI with the GameManager system to create a proper playable game flow where host can start the game immediately.

#### What Changed

The app previously had TWO disconnected game systems:
- `game-session.js` used `/gameRooms` in Firebase (just for lobby UI)
- `game-manager.js` used `/games` in Firebase (full game logic, never connected)

Now there's ONE unified flow using `GameManager` and `/games/{gameId}` as the single source of truth.

#### New Behavior

1. **Create Game** → Creates game via `GameManager.createGame()`, shows lobby with 6-char code
2. **Host clicks "Start Game"** → Immediately starts the game (no team/landmark requirements)
3. **Close button (X)** → Just hides the modal (game stays alive in background)
4. **Leave Game button** → Actually leaves/deletes the game
5. **Game starts** → Lobby closes, app transitions to play mode with toast notification

#### File Changes

- **[assets/js/game-session.js](assets/js/game-session.js)** (REWRITTEN):
  - Now calls `GameManager.createGame()` instead of `Database.createGameRoom()`
  - Now calls `GameManager.joinGame()` instead of `Database.getGameRoom()` + `addPlayerToRoom()`
  - Close button now calls `hideLobbyModal()` instead of `leaveGame()`
  - Ready button for host now says "🚀 Start Game" and triggers `GameManager.startGame()`
  - Added `handleGameStarted()` to transition UI when game becomes `in_progress`
  - Added `gameStarted` custom event dispatch for other modules
  - Added `reopenLobby()` and `getGameStatus()` public API methods

- **[assets/js/game-manager.js](assets/js/game-manager.js)**:
  - Changed `DEFAULT_GAME_SETTINGS.minPlayers` from 2 to 1 (allow host-only start)
  - Updated `canStartGame()` to accept `hostOnlyStart` parameter (defaults to true)
  - In host-only mode, skips team assignment and landmark requirements
  - Updated `startGame()` to pass `hostOnlyStart` flag

- **[assets/js/app.js](assets/js/app.js)**:
  - Added `onGameStarted(gameId, gameData)` handler for game start transition
  - Added `showToast(message, type)` utility for user feedback
  - Added `gameStarted` event listener
  - Added `gameInProgress` custom event dispatch for other modules
  - Cleanup now also calls `GameManager.cleanupGameListeners()`

- **[firebase-security-rules.json](firebase-security-rules.json)**:
  - Added complete `/games/{gameId}` rules for the GameManager data structure
  - Includes validation for: game metadata, settings, players, landmarks, chat, events
  - Proper null handling for optional fields (startedAt, endedAt, winner, team, etc.)

#### Firebase Structure

Games are now stored at `/games/{gameId}`:
```json
{
  "hostId": "username",
  "hostUid": "firebase-uid",
  "name": "Game-ABC123",
  "status": "lobby|in_progress|finished",
  "createdAt": 1704531600000,
  "startedAt": null,
  "settings": { "minPlayers": 1, "maxPlayers": 10, ... },
  "players": {
    "username": {
      "username": "username",
      "odeid": "firebase-uid",
      "team": null,
      "ready": false,
      "joinedAt": 1704531600000,
      ...
    }
  },
  "landmarks": { ... },
  "chat": { ... },
  "events": { ... }
}
```

#### ⚠️ Setup Required

**Deploy Firebase Security Rules** to enable the new `/games` structure:
1. Go to [Firebase Console](https://console.firebase.google.com) → Realtime Database → Rules
2. Copy contents from `firebase-security-rules.json`
3. Click **Publish**

Or via Firebase CLI: `firebase deploy --only database`

---

## 2026-01-02

### New Feature: Game Choice Modal (Fully Functional)

Added a popup modal that appears after login/registration asking the user to create or join a game. Now fully connected to the existing GameSession system.

#### Features

1. **Game Choice Modal**
   - Appears automatically after successful login/registration
   - Two prominent buttons: "Create Game" and "Join Game"
   - "Skip for now" option to dismiss the modal
   - Beautiful gradient buttons with hover animations
   - Responsive design for mobile devices

2. **Create Game Flow**
   - Click "Create Game" → Creates room with unique 6-character code
   - Shows Game Lobby with room code and copy button
   - Real-time player list as others join
   - Ready status toggle for all players

3. **Join Game Flow**
   - Click "Join Game" → Opens code entry modal
   - Enter 6-character room code to join
   - Validates room exists, not expired, not full
   - Joins lobby with real-time sync

#### File Changes

- **[index.html](index.html)**:
  - Added Game Choice Modal HTML with create/join buttons and skip option

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Added `.game-choice-modal` styles with gradient background
  - Added `.game-choice-btn` animated button styles (green for create, blue for join)
  - Added `.game-choice-divider` "or" separator
  - Added `.btn-ghost` for skip button
  - Added dark mode variants
  - Added mobile responsive styles

- **[assets/js/app.js](assets/js/app.js)**:
  - Added `showGameChoiceModal()` and `hideGameChoiceModal()` functions
  - Added `initializeGameChoiceModal()` to setup event listeners
  - Modal shown in `onAuthSuccess()` after login/registration
  - "Create Game" button triggers sidebar's `#createGameBtn` click
  - "Join Game" button triggers sidebar's `#joinGameBtn` click

- **[assets/js/game-session.js](assets/js/game-session.js)**:
  - Exposed `createGame` and `showJoinModal` in public API for external callers
  - Fixed bug: Added null checks for `ui.createBtn` in `handleCreateGame()` to prevent errors when called externally

- **[index.html](index.html)**:
  - Bumped script versions to v=6 to force cache refresh

---

## 2026-01-01

### Bug Fix: Geolocation Timeout Error

Fixed the "Location request timed out. Please try again." error when starting tracking.

#### Changes

- **[assets/js/geolocation.js](assets/js/geolocation.js)**:
  - `getCurrentPosition()`: Implemented two-stage approach - first tries fast/cached location (5s timeout, 1min cache), then falls back to high accuracy (30s timeout)
  - `watchPosition()`: Increased timeout from 10s to 30s, increased maximumAge from 5s to 15s
  - This prevents timeout errors on slower devices or when GPS is initializing

#### Technical Details

The issue occurred because:
1. `enableHighAccuracy: true` with `maximumAge: 0` forced waiting for fresh GPS data
2. 10 second timeout wasn't enough for some devices to acquire GPS lock
3. Desktop browsers especially struggle with high accuracy geolocation

---

## 2025-12-25

### New Feature: Game Session / Lobby System

Added the ability to create and join game rooms for multiplayer sessions. Players can create a game lobby with a shareable code, and other players can join using that code.

#### New Features

1. **Create Game**
   - Click "Create Game" button to create a new game lobby
   - Generates a unique 6-character room code
   - Host can see all players who join
   - Rooms expire after 4 hours

2. **Join Game**
   - Click "Join Game" button to open the join dialog
   - Enter the 6-character room code to join
   - Maximum 8 players per room

3. **Game Lobby**
   - Displays room code with copy-to-clipboard functionality
   - Real-time player list showing all connected players
   - Ready status for each player (toggle with "I'm Ready" button)
   - Host indicator (crown badge)
   - Leave game option for all players
   - When host leaves, room is deleted

#### File Changes

- **[index.html](index.html)**:
  - Added "Create Game" and "Join Game" buttons under the "I'm Ready" button
  - Added Game Lobby Modal with room code, player list, and actions
  - Added Join Game Modal with code input form
  - Added game-session.js script reference

- **[assets/js/game-session.js](assets/js/game-session.js)** (NEW):
  - Complete game session module with IIFE pattern
  - Room code generation (6 chars, excludes confusing characters)
  - Create game, join game, and leave game functionality
  - Real-time player list updates
  - Ready status toggle
  - Copy room code to clipboard
  - Host/guest role management

- **[assets/js/database.js](assets/js/database.js)**:
  - Added `createGameRoom()` - Create new game room in Firebase
  - Added `getGameRoom()` - Fetch room data
  - Added `addPlayerToRoom()` - Add player to room
  - Added `removePlayerFromRoom()` - Remove player from room
  - Added `updatePlayerReady()` - Update player ready status
  - Added `deleteGameRoom()` - Delete entire room
  - Added `listenToGameRoom()` - Real-time listeners for room changes

- **[assets/js/app.js](assets/js/app.js)**:
  - Added GameSession module initialization in `setupEventListeners()`

- **[assets/css/styles.css](assets/css/styles.css)**:
  - Added `.game-session-buttons` container styles
  - Added `.btn-game` button styles with gradients
  - Added Game Lobby Modal styles (room code, player list, actions)
  - Added Join Game Modal styles
  - Added player badges (host, you, ready status)
  - Added dark mode variants
  - Added mobile responsive styles

#### Firebase Structure

Game rooms are stored at `gameRooms/{roomCode}`:
```json
{
  "code": "ABC123",
  "hostId": "username",
  "hostName": "username",
  "createdAt": 1703500000000,
  "expiresAt": 1703514400000,
  "players": {
    "username": {
      "username": "username",
      "avatar": "🙂",
      "isHost": true,
      "isReady": false,
      "joinedAt": 1703500000000
    }
  }
}
```

#### ⚠️ Setup Required

**Deploy Firebase Security Rules** to enable game rooms:
1. Go to [Firebase Console](https://console.firebase.google.com) → Realtime Database → Rules
2. Copy contents from `firebase-security-rules.json`
3. Click **Publish**

Or via Firebase CLI: `firebase deploy --only database`

---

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
