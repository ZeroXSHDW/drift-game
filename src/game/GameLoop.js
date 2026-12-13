// Game Loop - Extracted from main.js for better modularity
// Handles the core update/render cycle and frame timing

export class GameLoop {
    constructor(game, deps) {
        this.game = game;
        this.deps = deps; // { cars, tracks, ui, ai, showHint, ... }

        this.lastTime = 0;
        this._fpsCounter = 0;
        this._fpsTimer = 0;
        this.currentFPS = 60;

        // Off-track detection
        this._offTrackTimer = 0;
    }

    /**
     * Main game loop - called via requestAnimationFrame
     */
    step(timestamp) {
        const delta = Math.min((timestamp - this.lastTime) / 1000, 0.25);
        this.lastTime = timestamp;

        this.update(delta);

        // Track FPS
        this._fpsCounter++;
        this._fpsTimer += delta;
        if (this._fpsTimer >= 1) {
            this.currentFPS = this._fpsCounter;
            this._fpsCounter = 0;
            this._fpsTimer = 0;
        }

        this.render();
        this.captureRenderStats();

        requestAnimationFrame(ts => this.step(ts));
    }

    /**
     * Update all game systems
     */
    update(delta) {
        // Physics first
        this.game.physics.update(delta);

        // Simulation systems
        this.game.update(delta);

        const { cars, tracks, game: gameSys } = this.deps;
        const vehicle = gameSys.physics.getVehicle();

        if (!vehicle || !vehicle.position || !vehicle.quaternion) {
            return;
        }

        // Session timing
        if (gameSys.sessionActive && !this.deps.isPaused && !this.deps.countdownActive) {
            gameSys.lapTime += delta * 1000;
        }

        // Update car mesh transform
        cars.updateCarMeshTransform(vehicle.position, vehicle.quaternion);

        // Update tracks
        tracks.update(delta, vehicle);

        // Tandem lead (ghost car)
        this.updateTandemLead(delta, vehicle);

        // Camera
        gameSys.updateCamera(delta);

        // HUD
        this.updateHUD();

        // Off-track detection
        this.checkOffTrack(delta, vehicle);

        // Race positions
        this.updateRacePositions(delta, vehicle);
    }

    /**
     * Render the scene
     */
    render() {
        if (!this.deps.game.renderer || !this.deps.game.scene) {
            return;
        }

        const { camera, renderer, postProcessing } = this.deps;

        // Post-processing update
        if (postProcessing) {
            postProcessing.update(this.currentFPS);
        }

        // Auto-exposure
        if (this.deps.autoExposure && this.deps.game.lighting) {
            this.deps.autoExposure.update(this.currentFPS);
        }

        renderer?.render(this.deps.game.scene, camera);
    }

    captureRenderStats() {
        if (!window.__dgSelfTest) {
            return;
        }
        const ri = this.deps.game.renderer?.info;
        if (!ri) {
            return;
        }
        window.__dgSelfTest.lastDraws = ri.render.calls;
        window.__dgSelfTest.lastTris = ri.render.triangles;
        window.__dgSelfTest.lastTex = ri.memory?.textures ?? -1;
        window.__dgSelfTest.lastGeom = ri.memory?.geometries ?? -1;
    }

    checkOffTrack(delta, vehicle) {
        const surfaceProps = this.deps.game.physics.getSurfaceProperties?.(
            vehicle.position.x,
            vehicle.position.z
        );

        if (surfaceProps?.grip < 0.45) {
            this._offTrackTimer += delta;
            if (this._offTrackTimer > 2.0) {
                this.deps.resetCarToTrack?.();
                this._offTrackTimer = 0;
                this.deps.showHint?.('Off-track! Reset to racing line.', 3);
            }
        } else {
            this._offTrackTimer = 0;
        }
    }

    updateRacePositions(delta, vehicle) {
        const track = this.deps.tracks.getCurrentTrack();
        const cones = track?.cones || [];

        if (cones.length > 0) {
            const playerProgress = this.deps.calculateTrackProgress(vehicle.position, cones);
            if (this.deps.racePositions[0]) {
                this.deps.racePositions[0].progress = playerProgress;
                this.deps.racePositions[0].lap = this.deps.game.currentLap + 1;
            }

            // AI positions
            if (this.deps.ai?.opponents) {
                this.deps.ai.opponents.forEach((opp, i) => {
                    const idx = i + 1;
                    if (this.deps.racePositions[idx] && opp.position) {
                        const aiProgress = this.deps.calculateTrackProgress(opp.position, cones);
                        this.deps.racePositions[idx].progress = aiProgress;
                        this.deps.racePositions[idx].lap =
                            typeof opp.lap === 'number'
                                ? opp.lap + 1
                                : this.deps.game.currentLap + 1;
                    }
                });
            }
        }
    }

    updateHUD() {
        // Delegate to UIManager's update method
        this.deps.ui?.update();
    }

    updateTandemLead(_delta, _vehicle) {
        // Placeholder for tandem lead logic
        // Extract from main.js when needed
    }

    stop() {
        // Called when game stops
    }
}
