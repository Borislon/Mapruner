---
name: Playable game flow
overview: Unify lobby + gameplay by using `/games/{gameId}` as the single source of truth, wiring the Create/Join modals (`game-session.js`) into `GameManager` lifecycle so host Ready starts the game and closing the lobby modal never deletes the game.
todos:
  - id: wire-create-to-gamemanager
    content: Replace Create flow in `assets/js/game-session.js` to call `GameManager.createGame(...)` and use returned `gameId` as the lobby code.
    status: completed
  - id: wire-join-to-gamemanager
    content: Replace Join flow in `assets/js/game-session.js` to call `GameManager.joinGame(gameId, username, uid)` and populate lobby from `/games/{gameId}`.
    status: completed
  - id: fix-close-vs-leave
    content: Change lobby close (X) to hide-only; keep Leave as actual leave. Ensure host closing the lobby never deletes the game.
    status: completed
  - id: host-ready-starts
    content: "On host clicking Ready: set ready in `/games` then call `GameManager.startGame(gameId)`; on success hide lobby and transition UI to play."
    status: completed
  - id: relax-start-gating
    content: Adjust `GameManager.canStartGame()` (or auto-assign defaults) so host-only start is allowed and doesn’t require teams/landmarks for the first playable version.
    status: completed
  - id: listen-for-game-status
    content: Add `GameManager.listenToGame(gameId, cb)` integration to switch UI to gameplay when status becomes `in_progress` (even if lobby modal is closed).
    status: completed
  - id: add-firebase-rules-games
    content: Extend `firebase-security-rules.json` with `/games` read/write/validate rules for game, players, events/chat/landmarks; deploy rules.
    status: completed
---

# Make game playable (unify lobby + start)

## Goal

Make the create/join modals drive a playable game flow:

- Create game → show lobby with code
- Host clicks **I’m Ready** → lobby closes and game transitions to **IN_PROGRESS**
- Closing the lobby window must **not** end/delete the game

## Decision (from you)

- Use `GameManager` and `/games/{gameId}` as the single source of truth.
- Start condition: **host-only** (host click Ready starts immediately).

## Current root problems

- `assets/js/game-session.js` writes to `/gameRooms/{code}` and treats closing the lobby as `leaveGame()` (which deletes the room if host).
- `assets/js/game-manager.js` contains the real start logic (`startGame`) but is not connected to the lobby modal flow.

## Target flow (state machine)

```mermaid
flowchart TD
  createClick[CreateGameBtn] --> createGame[GameManager.createGame]
  createGame --> lobbyOpen[ShowLobbyModal(gameId)]
  lobbyOpen --> hostReady[HostClicksReady]
  hostReady --> start[GameManager.startGame]
  start --> lobbyClose[HideLobbyModal]
  lobbyClose --> playUI[EnablePlayUI]

  lobbyOpen --> closeX[CloseButtonX]
  closeX --> hideOnly[HideLobbyModalOnly]

  lobbyOpen --> leaveBtn[LeaveGameBtn]
  leaveBtn --> gmLeave[GameManager.leaveGame]
  gmLeave --> hideOnly
```



## Implementation steps

- **Step A — Make `game-session.js` a lobby UI wrapper for `GameManager`**
- In [`assets/js/game-session.js`](assets/js/game-session.js):
    - Replace `/gameRooms` calls with `GameManager` calls:
    - Create: call `GameManager.createGame(hostUsername, hostUid, ...)` and treat returned `gameId` as the lobby code.
    - Join: call `GameManager.joinGame(gameId, username, uid)` and handle `{success:false,error}`.
    - Store `state.currentRoom` as `gameId` (same 6-char code), but conceptually it’s the `GameManager` game.
- **Step B — Fix close behavior so it never ends the game**
- In [`assets/js/game-session.js`](assets/js/game-session.js) event listeners:
    - Change `closeLobbyBtn` handler from `leaveGame` to `hideLobbyModal`.
    - Keep `leaveGameBtn` as actual leave.
- Optional: add a confirm dialog only for `leaveGameBtn` if desired.
- **Step C — Make “I’m Ready” actually start play (host-only)**
- In [`assets/js/game-session.js`](assets/js/game-session.js) `toggleLobbyReady()`:
    - For host: call `GameManager.setPlayerReady(gameId, username, true)` then call `GameManager.startGame(gameId)`.
    - On success: `hideLobbyModal()` and trigger whatever UI state indicates “game started” (see Step D).
    - On failure: show error toast and revert ready UI.
- For non-host: just set ready status (no start).
- **Step D — Connect game start to actual UI/gameplay modules**
- In [`assets/js/app.js`](assets/js/app.js) (or whichever module currently owns “play mode”):
    - Add a single entry point like `window.onGameStarted(gameId, gameData)` or reuse an existing one.
    - Wire `GameManager.listenToGame(gameId, cb)` so when `status` becomes `in_progress`, the app switches from lobby mode → gameplay mode.
    - Ensure this does not depend on the lobby modal being open.
- **Step E — Make a minimal playable baseline (no teams/landmarks required)**
- `GameManager.canStartGame()` currently blocks start unless:
    - minPlayers satisfied
    - all ready
    - teams assigned
    - landmarks exist
- For your selected behavior (host-only start) and “playable now”, adjust start gating so host can start without teams/landmarks.
    - Minimal: allow start with host-only (and keep teams/landmarks optional for now), or set sensible defaults automatically at start.
- This step is required, otherwise `startGame()` will return `{success:false,error}` and nothing will start.
- **Step F — Update Firebase rules to include `/games`**
- Your rules currently define `/gameRooms` but not `/games`.
- Add read/write/validate rules for `/games/{gameId}` (and nested `players`, `landmarks`, `chat`, `events`) so the new unified flow works in production.

## Files to touch

- [`assets/js/game-session.js`](assets/js/game-session.js) — replace create/join/ready/close behaviors; call `GameManager`.
- [`assets/js/game-manager.js`](assets/js/game-manager.js) — relax or automate `canStartGame()` requirements to match host-only start.
- [`assets/js/app.js`](assets/js/app.js) — switch UI into play mode when game status changes to `in_progress`.
- [`firebase-security-rules.json`](firebase-security-rules.json) — add `/games` rules.

## Acceptance checks

- Create game → lobby shows 6-char code.
- Click X on lobby → lobby hides, game remains (re-openable).
- Host clicks I’m Ready → lobby closes and `GameManager` game becomes `in_progress`.
- Refresh the page after start → game still exists and loads as `in_progress`.

## Implementation todos

- `wire-create-to-gamemanager`: Replace create-room code path to call `GameManager.createGame` and show lobby with returned `gameId`.
- `wire-join-to-gamemanager`: Replace join-room code path to call `GameManager.joinGame` and load lobby state from `/games`.
- `fix-close-vs-leave`: Change close button to hide-only; leave button performs `GameManager.leaveGame`.
- `host-ready-starts`: On host Ready, set ready and call `GameManager.startGame`, then close lobby and enter play mode.
- `relax-start-gating`: Update `canStartGame` / start prerequisites to allow your chosen start condition.
- `listen-for-game-status`: Add listener that switches UI to gameplay when status becomes `in_progress`.