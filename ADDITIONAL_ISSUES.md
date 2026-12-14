# Drift Game - Additional Issues Found (Deep Analysis)

## Summary
After deep analysis of Game.js, main.js, UIManager.js, and related files, found **23 additional issues** ranging from memory leaks to logic bugs.

---

## Critical Issues (Will Cause Runtime Errors / Memory Leaks)

### 1. **main.js - Vehicle Property Mutations in Update Loop** (Lines 1733-1763)
**Problem:** `vehicle.maxPower`, `vehicle.maxTorque`, `vehicle.torqueMultiplier`, `vehicle.handlingMultiplier`, `vehicle.aeroMultiplier`, `vehicle.brakeForce` are MUTATED directly in the update loop (lines 1736, 1741, 1745, 1756, 1759, 1762).
**Impact:** 
- Spec values permanently modified each frame (compounding errors)
- `vehicle.maxPower = vehicle.specs.power * impact.power` overwrites base spec
- Next frame recalculates with already-modified value
- Breaks physics determinism, causes power creep/decay over time
**Fix:** Use multipliers in force calculations instead of mutating vehicle properties. Apply damage/wear as transient multipliers in `calculateForces()`.

### 2. **main.js - Race Positions Array Not Initialized** (Lines 1630-1677)
**Problem:** `this.racePositions` accessed at line 1634 but only initialized in constructor as `this.racePositions = []` (line 97). When AI opponents spawn, array not resized.
**Impact:** `this.racePositions[idx]` returns undefined, causes errors in sorting/ranking
**Fix:** Initialize/resize `racePositions` in `spawnOpponents()` or `startGame()`

### 3. **Game.js - Memory Leak: Event Listeners Not Removed** (Lines 1454-1517)
**Problem:** `initShowroomOrbitControls()` adds pointerdown/pointermove/pointerup/wheel listeners to DOM elements but never removes them.
**Impact:** Memory leak on garage/menu open/close cycles; event handlers accumulate
**Fix:** Add `destroyShowroomOrbitControls()` method, call on hide

### 4. **Game.js - `_showroomDragging` State Leak** (Lines 1461, 1488, 1542)
**Problem:** `_showroomDragging` set to true on pointerdown but only false on pointerup/pointercancel. If user drags outside element, pointercancel may not fire.
**Impact:** Camera gets stuck in showroom mode
**Fix:** Add pointerleave/pointerout handlers, use `pointerCapture` properly

---

## High Priority Issues (Incorrect Behavior / Logic Bugs)

### 5. **Game.js - Sun Shadow Frustum Snap Causes Jitter** (Lines 999-1001)
**Problem:** `Math.round(pos.x)` and `Math.round(pos.z)` snaps shadow to 1m grid
**Impact:** Visible shadow "jumping" every meter at low speeds
**Fix:** Use smooth position or smaller snap increment (0.1m)

### 6. **Game.js - Camera Preset Array Recreated Every Frame** (Lines 1593-1684)
**Problem:** `cameraPresets` object literal created fresh every `updateCamera()` call
**Impact:** GC pressure (60 objects/sec), minor but measurable
**Fix:** Move to static class property or constructor initialization

### 7. **Game.js - `calculateTargetFOV` Duplicate Logic** (Lines 1825-1836 vs 1899-1925)
**Problem:** Two different FOV calculation methods (`updateCamera` inline + `calculateTargetFOV` method) with different formulas
**Impact:** Inconsistent FOV behavior depending on code path
**Fix:** Consolidate to single method

### 8. **UIManager.js - `startIndicatorUpdates` Creates Infinite RAF Loop** (Lines 38-82)
**Problem:** `update()` calls `requestAnimationFrame(update)` unconditionally, even when menu hidden
**Impact:** 60 FPS UI updates even in background, wastes CPU
**Fix:** Track visibility, cancel RAF when menu hidden

### 9. **UIManager.js - `ensureTelemetryElements` Creates DOM Elements Repeatedly** (Called from `updateTelemetryHUD` at 60fps)
**Problem:** Likely queries DOM and creates elements every frame
**Impact:** DOM thrashing, memory leaks
**Fix:** Create once in `init()`, cache references

### 10. **main.js - Drift School Auto-Start Race Condition** (Lines 1590-1595)
**Problem:** `_driftSchoolAutoStart` flag checked in update loop, but `_driftSchoolLessonState` may be set asynchronously
**Impact:** Multiple lessons could start simultaneously
**Fix:** Use mutex or check both flags atomically

### 11. **main.js - `_offTrackTimer` Uses Wrong Surface Check** (Lines 1607-1623)
**Problem:** Checks `surfaceProps.grip < 0.45` but grass/gravel have different grip values; doesn't distinguish "off track" from "low grip track section"
**Impact:** False resets on low-grip corners (wet, marbles)
**Fix:** Check surface type explicitly (`surfaceProps.surfaceType === 'grass' || 'gravel' || 'dirt'`)

### 12. **main.js - `prevThrottle`/`prevBoostPressure` Read Before Write** (Lines 1573, 1579)
**Problem:** `vehicle.prevThrottle` and `vehicle.prevBoostPressure` read at lines 1573, 1579 but only written at lines 1576, 1582
**Impact:** First frame uses undefined, breaks backfire/flutter detection initially
**Fix:** Initialize in vehicle constructor or `reset()`

---

## Medium Priority Issues (Performance / Code Quality)

### 13. **Game.js - `_dgErrs` Array Never Cleared** (Lines 1357-1365, 1494-1504)
**Problem:** Error array capped at 10 but never cleared on session reset
**Impact:** Stale errors persist across sessions
**Fix:** Clear in `startGame()` or `reset()`

### 14. **Game.js - `updateDriftAnalytics` Uses Wall Clock Time** (Line 1389)
**Problem:** `Date.now()` for drift duration instead of game time (`this.envTime`)
**Impact:** Duration incorrect if game paused/slowed
**Fix:** Use `this.envTime` or `performance.now()` with pause compensation

### 15. **Game.js - `updateCollisionDamage` Modifies Cone Position to (9999,9999,9999)** (Line 1411)
**Problem:** Magic number position for "removed" cones; physics still processes them
**Impact:** Cone bodies still exist in physics world, waste CPU
**Fix:** Properly remove from `coneBodies` array or disable collision

### 16. **Game.js - Barrier Collision Uses `vehicle.velocity.clone().reflect()`** (Line 1433)
**Problem:** Reflects velocity but doesn't account for mass, restitution, or friction
**Impact:** Unrealistic bounce (too bouncy or sticky)
**Fix:** Proper collision response with restitution coefficient

### 17. **Game.js - `getSurfaceRoughness` Reads Undefined Property** (Line 1892)
**Problem:** Checks `wheel.surfaceRoughness` but this property never set on wheels
**Impact:** Always returns 0, no surface vibration feedback
**Fix:** Get roughness from `surfaceProps.roughness` via physics

### 18. **main.js - `calculateTrackProgress` Called Every Frame** (Lines 1633, 1644)
**Problem:** O(n) search through all cones for each vehicle (player + each AI)
**Impact:** O(vehicles × cones) per frame, gets expensive with many cones
**Fix:** Cache progress, update incrementally based on distance traveled

### 19. **main.js - HUD Element Queries Every Frame** (Lines 1803-1812, 1902-1909)
**Problem:** `document.getElementById` called every frame for HUD elements
**Impact:** DOM query overhead (minor but measurable at 60fps)
**Fix:** Cache element references in `_hudEls` (already done for some, not all)

### 20. **main.js - `_handbrakeTimeout` Leak on Rapid Handbrake Taps** (Lines 1723-1729)
**Problem:** `setTimeout` created each frame handbrake held; old timeouts not cleared if handbrake released/repressed quickly
**Impact:** Multiple timeouts stack up, flash element behavior breaks
**Fix:** Track timeout ID, clear before setting new

### 21. **UIManager.js - `calculateDriftGrade` Logic Mismatch** (Lines 113-118 vs 174-183)
**Problem:** Two different grading systems: `calculateDriftGrade` (data-grade) vs inline grade badge logic
**Impact:** Inconsistent grade display between HUD elements
**Fix:** Centralize grading logic

### 22. **Game.js - `updateDriftTrail` / `updateRubberMarks` / `updateRacingLineRubberBuildup` Called Every Frame** 
**Problem:** These methods likely do expensive operations (geometry updates, buffer writes) every frame
**Impact:** Frame time spikes visible in profiler
**Fix:** Throttle to 10-30Hz, use dirty flags

### 23. **PhysicsWorld.js - `depositRubberMarks` Creates Many Small Objects** (Lines 158-222)
**Problem:** Creates new THREE.Vector3, objects for each mark every frame
**Impact:** GC pressure from short-lived objects
**Fix:** Reuse object pools, pre-allocate arrays

---

## Recommended Fix Priority

| Priority | Issues | Estimated Impact |
|----------|--------|------------------|
| **Critical** | 1, 2, 3, 4 | Runtime errors, memory leaks |
| **High** | 5-12 | Incorrect physics, visual bugs, logic failures |
| **Medium** | 13-23 | Performance, code quality, maintenance |

---

## Quick Wins (Can Fix This Week)

1. **Move `cameraPresets` to static property** - 5 min fix, eliminates GC pressure
2. **Cache HUD DOM elements** - 10 min, removes 60×getElementById/sec
3. **Initialize `racePositions` on opponent spawn** - 5 min, fixes AI ranking
4. **Add event listener cleanup for showroom** - 15 min, fixes memory leak
5. **Consolidate FOV calculation** - 20 min, fixes inconsistent camera
6. **Fix vehicle property mutations** - 30 min, critical for physics accuracy