I have performed a thorough code review of your application to differentiate between the three types of locations: **Session Points of Interest (POIs)**, **Game Landmarks**, and the **Active Location List**.

Based on the source code in `assets/js/app.js`, `assets/js/game-manager.js`, and `assets/js/maps.js`, here are the detailed technical specifications for each:

---

### 1. Session Points of Interest (POIs)
These are temporary, user-created markers shared among all connected users in real-time, regardless of whether a game is active.

*   **Creation Source**: Created via the "Session Points of Interest" form in the sidebar using either the Google Places search, the "Use current location" button, or by clicking directly on the map.
*   **Storage Location**: Stored in Firebase under the `sessionPois/` node.
*   **Persistence**: They are designed to be "session-scoped." While they are saved in the database, they represent temporary points like "Coffee stop" or "Meetup point."
*   **Visibility**: 
    *   Visible to **everyone** on the map as soon as they are created.
    *   On the map, they appear as **Orange Circular Markers** with two-letter initials (e.g., "UN", "SU", "UL" as seen in your map screenshot).
*   **Permissions**:
    *   **Regular Users**: Can only remove POIs they created themselves.
    *   **Admins**: Can see and delete any POI via the "Admin Panel."

---

### 2. Game Landmarks
These are the "master list" of potential locations that can be assigned to players during a game.

*   **Creation Source**: In the current MVP structure, landmarks are often derived from POIs or pre-defined in the game setup phase.
*   **Storage Location**: Stored inside a specific game object in Firebase: `games/{gameId}/landmarks/`.
*   **Purpose**: They serve as the pool from which the "Active Location List" is drawn.
*   **Visibility**:
    *   **Pre-Game**: Visible to everyone in the lobby if the host is configuring the game.
    *   **During Game**: Their visibility is restricted based on team assignment (Seekers vs. Hiders).

---

### 3. Active Location List (The "Mission")
This is the specific subset of locations selected by the host for a particular game session.

*   **Logic**: A game cannot start until the host selects a minimum number of locations (2-15) to form this list.
*   **Storage Location**: Stored in `games/{gameId}/locationList/`.
*   **Visibility Rules (Crucial Differentiation)**:
    *   **Lobby (Status: `lobby`)**: All players (Blue and Red) see the full list of available locations to browse.
    *   **In-Game (Status: `in_progress`)**:
        *   **Blue Team (Hiders)**: See only the selected locations they must visit. The UI tracks their progress (e.g., "0/3 visited").
        *   **Red Team (Seekers)**: The entire "Location List" section is hidden from them. They do not know where the Blue team is headed.
*   **Visit Detection**: The system uses the Haversine formula to check if a Blue team player is within **50 meters** of a location in this list. If they are, it is marked as "visited" automatically.

---

### Technical Summary Table

| Feature | Session POIs | Game Landmarks | Active Location List |
| :---    | :--- | :--- | :--- |
| **Map Icon** | Orange Circle + Initials | Marker Icon | 📍 / ✓ Icons in Sidebar |
| **Firebase Path** | `/sessionPois` | `/games/{id}/landmarks` | `/games/{id}/locationList` |
| **Who sees it?** | Everyone | Everyone (Lobby) | Blue Team Only (In-Game) |
| **Interaction** | View/Remove/Distance | Pool for selection | Auto-visit via GPS |
| **Persistence** | Session-long | Game-long | Game-long |

**In short**: **POIs** are for social coordination ("Let's meet here"), **Landmarks** are the library of possible spots, and the **Location List** is the specific "Mission" assigned to the Blue team for the current match-to and visible-only-to the Blue team once the game starts.