// Drift Zone System - Defines scoring zones on tracks for competitive drift scoring
import * as THREE from 'three';

export class DriftZones {
    constructor(scene, trackId = 'drift_course_1') {
        this.scene = scene;
        this.trackId = trackId;
        this.zones = [];
        this.zoneMeshes = [];
        this.currentZone = null;
        this.zoneScores = new Map(); // zoneId -> best score
        this.zoneEntries = []; // Log of zone entries for this run

        this._initZones();
        this._createZoneMeshes();
    }

    _initZones() {
        // Define zones per track
        const trackZones = {
            drift_course_1: [
                // Harbor
                {
                    id: 'harbor_entry',
                    name: 'Harbor Entry',
                    type: 'entry',
                    position: new THREE.Vector3(0, 0, -60),
                    radius: 15,
                    angle: Math.PI, // Facing north
                    targetAngle: 45, // degrees
                    targetSpeed: 60, // km/h
                    clippingPoint: new THREE.Vector3(-5, 0, -65),
                    multipler: 1.0,
                },
                {
                    id: 'harbor_sweeper_1',
                    name: 'Long Sweeper',
                    type: 'sweeper',
                    position: new THREE.Vector3(60, 0, -50),
                    radius: 25,
                    angle: -Math.PI / 2,
                    targetAngle: 50,
                    targetSpeed: 80,
                    clippingPoint: new THREE.Vector3(75, 0, -55),
                    multipler: 1.2,
                },
                {
                    id: 'harbor_hairpin',
                    name: 'Harbor Hairpin',
                    type: 'hairpin',
                    position: new THREE.Vector3(85, 0, 20),
                    radius: 18,
                    angle: Math.PI,
                    targetAngle: 55,
                    targetSpeed: 50,
                    clippingPoint: new THREE.Vector3(80, 0, 30),
                    multipler: 1.5,
                },
                {
                    id: 'harbor_transition',
                    name: 'S-Bend Transition',
                    type: 'transition',
                    position: new THREE.Vector3(20, 0, 40),
                    radius: 20,
                    angle: 0,
                    targetAngle: 40,
                    targetSpeed: 70,
                    clippingPoint: new THREE.Vector3(30, 0, 45),
                    multipler: 1.3,
                },
                {
                    id: 'harbor_exit',
                    name: 'Harbor Exit',
                    type: 'exit',
                    position: new THREE.Vector3(-50, 0, 60),
                    radius: 15,
                    angle: Math.PI / 2,
                    targetAngle: 35,
                    targetSpeed: 60,
                    clippingPoint: new THREE.Vector3(-55, 0, 55),
                    multipler: 1.0,
                },
            ],
            drift_course_2: [
                // Mountain
                {
                    id: 'mountain_entry',
                    name: 'Mountain Entry',
                    type: 'entry',
                    position: new THREE.Vector3(-40, 0, -40),
                    radius: 12,
                    angle: Math.PI / 4,
                    targetAngle: 40,
                    targetSpeed: 55,
                    multipler: 1.0,
                },
                {
                    id: 'mountain_esses',
                    name: 'Esses',
                    type: 'transition',
                    position: new THREE.Vector3(0, 0, 0),
                    radius: 30,
                    angle: 0,
                    targetAngle: 45,
                    targetSpeed: 75,
                    multipler: 1.4,
                },
                {
                    id: 'mountain_hairpin',
                    name: 'Mountain Hairpin',
                    type: 'hairpin',
                    position: new THREE.Vector3(70, 0, 50),
                    radius: 15,
                    angle: Math.PI,
                    targetAngle: 60,
                    targetSpeed: 45,
                    multipler: 1.6,
                },
            ],
            drift_course_3: [
                // Industrial
                {
                    id: 'industrial_entry',
                    name: 'Industrial Entry',
                    type: 'entry',
                    position: new THREE.Vector3(0, 0, -90),
                    radius: 20,
                    angle: Math.PI,
                    targetAngle: 35,
                    targetSpeed: 65,
                    multipler: 1.0,
                },
                {
                    id: 'industrial_long',
                    name: 'Long Straight Drift',
                    type: 'sweeper',
                    position: new THREE.Vector3(0, 0, 0),
                    radius: 50,
                    angle: Math.PI,
                    targetAngle: 30,
                    targetSpeed: 100,
                    multipler: 1.2,
                },
                {
                    id: 'industrial_exit',
                    name: 'Industrial Exit',
                    type: 'exit',
                    position: new THREE.Vector3(0, 0, 90),
                    radius: 20,
                    angle: 0,
                    targetAngle: 35,
                    targetSpeed: 60,
                    multipler: 1.0,
                },
            ],
            drift_course_4: [
                // Airport
                {
                    id: 'airport_entry',
                    name: 'Runway Entry',
                    type: 'entry',
                    position: new THREE.Vector3(-140, 0, -140),
                    radius: 25,
                    angle: Math.PI / 4,
                    targetAngle: 30,
                    targetSpeed: 80,
                    multipler: 1.0,
                },
                {
                    id: 'airport_long',
                    name: 'Runway Drift',
                    type: 'sweeper',
                    position: new THREE.Vector3(0, 0, 0),
                    radius: 100,
                    angle: Math.PI / 4,
                    targetAngle: 25,
                    targetSpeed: 120,
                    multipler: 1.5,
                },
            ],
            drift_course_5: [
                // City
                {
                    id: 'city_entry',
                    name: 'City Entry',
                    type: 'entry',
                    position: new THREE.Vector3(20, 0, -15),
                    radius: 12,
                    angle: -Math.PI / 2,
                    targetAngle: 40,
                    targetSpeed: 50,
                    multipler: 1.0,
                },
                {
                    id: 'city_turn1',
                    name: 'Turn 1',
                    type: 'hairpin',
                    position: new THREE.Vector3(70, 0, -15),
                    radius: 14,
                    angle: Math.PI / 2,
                    targetAngle: 55,
                    targetSpeed: 45,
                    multipler: 1.3,
                },
                {
                    id: 'city_turn2',
                    name: 'Turn 2',
                    type: 'hairpin',
                    position: new THREE.Vector3(70, 0, 70),
                    radius: 14,
                    angle: 0,
                    targetAngle: 55,
                    targetSpeed: 45,
                    multipler: 1.3,
                },
                {
                    id: 'city_turn3',
                    name: 'Turn 3',
                    type: 'hairpin',
                    position: new THREE.Vector3(-70, 0, 70),
                    radius: 14,
                    angle: -Math.PI / 2,
                    targetAngle: 55,
                    targetSpeed: 45,
                    multipler: 1.3,
                },
                {
                    id: 'city_turn4',
                    name: 'Turn 4',
                    type: 'hairpin',
                    position: new THREE.Vector3(-70, 0, -15),
                    radius: 14,
                    angle: Math.PI,
                    targetAngle: 55,
                    targetSpeed: 45,
                    multipler: 1.3,
                },
            ],
            figure8: [
                {
                    id: 'fig8_top',
                    name: 'Top Loop',
                    type: 'sweeper',
                    position: new THREE.Vector3(0, 0, 50),
                    radius: 25,
                    angle: Math.PI,
                    targetAngle: 45,
                    targetSpeed: 60,
                    multipler: 1.2,
                },
                {
                    id: 'fig8_cross',
                    name: 'Crossover',
                    type: 'transition',
                    position: new THREE.Vector3(0, 0, 0),
                    radius: 15,
                    angle: 0,
                    targetAngle: 50,
                    targetSpeed: 50,
                    multipler: 1.5,
                },
                {
                    id: 'fig8_bottom',
                    name: 'Bottom Loop',
                    type: 'sweeper',
                    position: new THREE.Vector3(0, 0, -30),
                    radius: 25,
                    angle: 0,
                    targetAngle: 45,
                    targetSpeed: 60,
                    multipler: 1.2,
                },
            ],
        };

        const zones = trackZones[this.trackId] || trackZones.drift_course_1;
        this.zones = zones.map(z => ({
            ...z,
            entered: false,
            bestScore: 0,
            totalEntries: 0,
        }));
    }

    _createZoneMeshes() {
        // Visual representation of zones
        this.zones.forEach(zone => {
            // Zone boundary ring
            const ringGeo = new THREE.RingGeometry(zone.radius - 1, zone.radius, 32);
            const ringMat = new THREE.MeshBasicMaterial({
                color: this._getZoneColor(zone.type),
                transparent: true,
                opacity: 0.15,
                side: THREE.DoubleSide,
                depthWrite: false,
            });
            const ring = new THREE.Mesh(ringGeo, ringMat);
            ring.rotation.x = -Math.PI / 2;
            ring.position.copy(zone.position);
            ring.position.y = 0.05;
            ring.userData = { zoneId: zone.id };
            this.scene.add(ring);
            this.zoneMeshes.push(ring);

            // Clipping point markers (if defined for this zone)
            if (zone.clippingPoints && zone.clippingPoints.length > 0) {
                zone.clippingPoints.forEach((clip, idx) => {
                    const clipGeo = new THREE.ConeGeometry(1.8, 3.5, 12);
                    const clipMat = new THREE.MeshBasicMaterial({
                        color: 0x00ff88,
                        transparent: true,
                        opacity: 0.8,
                        side: THREE.DoubleSide,
                    });
                    const clipMesh = new THREE.Mesh(clipGeo, clipMat);
                    clipMesh.position.copy(clip.position);
                    clipMesh.position.y = 1.2;
                    clipMesh.rotation.x = -Math.PI / 2;
                    clipMesh.userData = {
                        zoneId: zone.id,
                        clipIndex: idx,
                        isClippingPoint: true,
                        targetAngle: clip.targetAngle || 45,
                    };
                    this.scene.add(clipMesh);
                    this.zoneMeshes.push(clipMesh);

                    // Pulse animation
                    clipMesh.userData.baseScale = 1;
                    clipMesh.userData.pulseSpeed = 2 + Math.random() * 2;

                    // Store index for reference
                    clip.userData.clipIndex = idx;
                });
            }

            // Zone label
            const label = this._createZoneLabel(zone);
            if (label) {
                this.scene.add(label);
                this.zoneMeshes.push(label);
            }
        });
    }

    _getZoneColor(type) {
        const colors = {
            entry: 0x0088ff,
            sweeper: 0xff8800,
            hairpin: 0xff0044,
            transition: 0x00ff88,
            exit: 0x8844ff,
        };
        return colors[type] || 0xffffff;
    }

    _createZoneLabel(zone) {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(0, 0, 256, 64);
        ctx.strokeStyle = this._getZoneColor(zone.type).toString(16).padStart(6, '0');
        ctx.lineWidth = 3;
        ctx.strokeRect(4, 4, 248, 56);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(zone.name, 128, 40);

        const tex = new THREE.CanvasTexture(canvas);
        tex.needsUpdate = true;

        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
        const sprite = new THREE.Sprite(mat);
        sprite.position.copy(zone.position);
        sprite.position.y = zone.radius + 5;
        sprite.scale.set(zone.radius * 1.5, zone.radius * 0.5, 1);
        sprite.userData = { zoneId: zone.id };
        return sprite;
    }

    // Check if vehicle is in a zone and calculate score
    checkZones(vehicle) {
        if (!vehicle || !vehicle.position) {
            return null;
        }

        const pos = vehicle.position;
        const speedKmh = vehicle.getSpeedKmh();
        const driftAngle = Math.abs(vehicle.getDriftAngle());
        const isDrifting = vehicle.isDrifting && driftAngle > 10 && speedKmh > 20;

        let activeZone = null;
        let bestScore = 0;

        this.zones.forEach(zone => {
            const dist = pos.distanceTo(zone.position);
            const inZone = dist <= zone.radius;

            if (inZone && !zone.entered) {
                zone.entered = true;
                zone.totalEntries++;

                // Record entry data for scoring
                if (!this._zoneEntryTime) {
                    this._zoneEntryTime = {};
                }
                this._zoneEntryTime[zone.id] = Date.now();

                if (!this._entrySpeeds) {
                    this._entrySpeeds = {};
                }
                this._entrySpeeds[zone.id] = vehicle.getSpeedKmh();

                // Initialize angle history
                if (!this._angleHistory) {
                    this._angleHistory = {};
                }
                this._angleHistory[zone.id] = [];

                // Zone entry bonus
                this._onZoneEntry(zone, vehicle);
            } else if (!inZone && zone.entered) {
                zone.entered = false;
                // Zone exit - calculate final score
                if (isDrifting) {
                    const score = this._calculateZoneScore(zone, vehicle);
                    if (score > zone.bestScore) {
                        zone.bestScore = score;
                    }
                    this._onZoneExit(zone, score, vehicle);
                }
                // Clean up history
                if (this._angleHistory) {
                    delete this._angleHistory[zone.id];
                }
            }

            // Track angle history for consistency scoring
            if (inZone && isDrifting) {
                if (!this._angleHistory) {
                    this._angleHistory = {};
                }
                if (!this._angleHistory[zone.id]) {
                    this._angleHistory[zone.id] = [];
                }

                const driftAngle = Math.abs(vehicle.getDriftAngle());
                this._angleHistory[zone.id].push(driftAngle);
                if (this._angleHistory[zone.id].length > 120) {
                    this._angleHistory[zone.id].shift();
                } // 2s at 60Hz

                // Track steering for smoothness
                if (!this._steeringHistory) {
                    this._steeringHistory = [];
                }
                this._steeringHistory.push(vehicle.steeringAngle || 0);
                if (this._steeringHistory.length > 60) {
                    this._steeringHistory.shift();
                } // 1s at 60Hz
            }

            // Continuous scoring while in zone
            if (inZone && isDrifting) {
                const score = this._calculateZoneScore(zone, vehicle);
                if (score > bestScore) {
                    bestScore = score;
                    activeZone = zone;
                }
            }
        });

        this.currentZone = activeZone;
        return { zone: activeZone, score: bestScore };
    }

    // ==========================================
    // D1-STYLE COMPETITION SCORING SYSTEM
    // ==========================================
    // D1GP scoring: Angle (40%) + Speed (25%) + Line (20%) + Style (15%)
    // Angle: How close to ideal drift angle for the corner
    // Speed: Entry speed, mid-corner speed, exit speed
    // Line: Following the ideal drift line through the zone
    // Style: Smoothness, transition quality, no corrections
    //
    // Bonus: Transition bonus, Sustained drift bonus, Clipping accuracy
    // Penalty: Over-rotation, under-rotation, corrections, off-track

    _calculateZoneScore(zone, vehicle) {
        const driftAngle = Math.abs(vehicle.getDriftAngle());
        const speedKmh = vehicle.getSpeedKmh();
        const pos = vehicle.position;
        const velocity = vehicle.velocity.clone();
        const speedVec = velocity.length();

        // Get vehicle state for style scoring
        const rearSlipAngle = Math.abs(vehicle.rearSlipAngle || 0);
        const frontSlipAngle = Math.abs(vehicle.frontSlipAngle || 0);
        const isDrifting = vehicle.isDrifting || false;
        const steeringAngle = Math.abs(vehicle.steeringAngle || 0);

        // === 1. ANGLE SCORE (40%) ===
        // Target angle varies by zone type
        const targetAngleRad = THREE.MathUtils.degToRad(zone.targetAngle || 45);
        const angleDiff = Math.abs(driftAngle - targetAngleRad);
        const angleDiffDeg = THREE.MathUtils.radToDeg(angleDiff);

        // D1 angle scoring: Perfect = 100, drops exponentially
        // ±5° = 100, ±10° = 90, ±15° = 75, ±20° = 50, ±25° = 25, ±30° = 0
        const angleScore = Math.max(0, 100 - angleDiffDeg * 3.0);

        // Bonus for holding angle consistently (low variance)
        const angleConsistency = this._getAngleConsistency(zone.id);
        const angleConsistencyBonus = angleConsistency * 15; // up to 15pts

        // === 2. SPEED SCORE (25%) ===
        const targetSpeed = zone.targetSpeed || 80;
        const entrySpeed = this._getEntrySpeed(zone.id) || speedKmh;
        const minSpeed = targetSpeed * 0.6; // Below this = major penalty

        let speedScore = 0;
        if (speedKmh >= minSpeed) {
            // Reward higher speed, but cap at reasonable max
            const speedRatio = Math.min(1.4, speedKmh / targetSpeed);
            speedScore = 40 + (speedRatio - 0.6) * 150; // 40-100 range
            speedScore = Math.min(100, speedScore);
        } else {
            speedScore = Math.max(0, (speedKmh / minSpeed) * 40); // 0-40
        }

        // Entry speed bonus (commitment) - more generous
        const entrySpeedBonus = Math.min(20, Math.max(0, (entrySpeed - targetSpeed) * 0.6));

        // === 3. LINE SCORE (20%) ===
        // How well the car follows the ideal drift line
        let lineScore = 50;
        if (zone.idealLine && zone.idealLine.length > 0) {
            lineScore = this._calculateLineScore(zone, pos);
        } else if (zone.clippingPoints && zone.clippingPoints.length > 0) {
            // Score based on hitting clipping points in order
            lineScore = this._calculateClippingLineScore(zone, pos, vehicle);
        } else {
            // Fallback: distance from zone center
            const distFromCenter = pos.distanceTo(zone.position);
            lineScore = Math.max(0, 100 - distFromCenter * 3);
        }

        // === 4. STYLE SCORE (15%) ===
        // Smoothness, no corrections, clean transitions
        let styleScore = 50;
        if (isDrifting) {
            // Smooth steering input (low correction frequency)
            const steeringSmoothness = this._calculateSteeringSmoothness(vehicle);
            styleScore = 30 + steeringSmoothness * 70;

            // Bonus for sustained angle (not flicking)
            const angleStability = this._calculateAngleStability(zone.id);
            styleScore += angleStability * 20;

            // Bonus for counter-steer control
            if (vehicle.isCounterSteering) {
                styleScore += Math.min(15, vehicle.counterSteerAngle * 30);
            }
        }

        // === BASE TOTAL ===
        const baseTotal =
            ((angleScore + angleConsistencyBonus) * 0.4 +
                (speedScore + entrySpeedBonus) * 0.25 +
                lineScore * 0.2 +
                styleScore * 0.15) *
            (zone.multipler || 1.0);

        // === BONUSES ===
        let bonus = 0;

        // Clipping point accuracy bonus (up to 25pts per point)
        if (zone.clippingPoints && zone.clippingPoints.length > 0) {
            bonus += this._calculateClippingAccuracy(zone, pos, vehicle) * 25;
        }

        // Transition bonus (linking from previous zone) - more generous
        if (this._previousZoneId && this._previousZoneId !== zone.id) {
            const transitionQuality = this._calculateTransitionQuality(
                this._previousZoneId,
                zone.id,
                vehicle
            );
            bonus += transitionQuality * 40; // up to 40pts
        }

        // Sustained drift bonus (holding drift through entire zone)
        const sustainedBonus = this._calculateSustainedBonus(zone.id, vehicle);
        bonus += sustainedBonus * 20; // up to 20pts

        // First-try bonus (no corrections)
        if (this._isFirstAttempt(zone.id)) {
            bonus += 15;
        }

        // Wall-tap bonus (controlled contact) - up to 10pts
        if (zone.wallTapZone && vehicle.wallContact && vehicle.wallContactForce < 5000) {
            bonus += 10;
        }

        // === PENALTIES ===
        let penalty = 0;

        // Over-rotation penalty (> target + 25°)
        if (angleDiffDeg > 25) {
            penalty += (angleDiffDeg - 25) * 2.0;
        }

        // Under-rotation penalty (< target - 15°)
        if (driftAngle < targetAngleRad - THREE.MathUtils.degToRad(15)) {
            penalty += 20;
        }

        // Correction penalty (steering direction changes)
        const correctionPenalty = this._getCorrectionPenalty(zone.id);
        penalty += correctionPenalty * 8;

        // Off-track penalty
        if (vehicle.isOffTrack) {
            penalty += 60;
        }

        // Spin penalty
        if (
            vehicle.spinning ||
            (vehicle.angularVelocity && Math.abs(vehicle.angularVelocity.y) > 3.0)
        ) {
            penalty += 30;
        }

        // === FINAL SCORE ===
        const finalScore = Math.max(0, Math.round(baseTotal + bonus - penalty));

        // Store for transition scoring
        this._previousZoneId = zone.id;

        return finalScore;
    }

    _onZoneEntry(zone, vehicle) {
        // Visual feedback
        this._flashZone(zone.id, 0x00ff88);

        // Log entry
        this.zoneEntries.push({
            zoneId: zone.id,
            time: Date.now(),
            speed: vehicle.getSpeedKmh(),
            angle: Math.abs(vehicle.getDriftAngle()),
        });

        // Audio cue
        if (this.game?.audio?.triggerDriftInitiation) {
            this.game.audio.triggerDriftInitiation('zone');
        }
    }

    _onZoneExit(zone, score, vehicle) {
        // Visual feedback based on score
        const color = score > 80 ? 0x00ff88 : score > 50 ? 0xffcc00 : 0xff4444;
        this._flashZone(zone.id, color);

        // Show score popup
        if (this.game?.ui) {
            this.game.ui.showDriftZoneScore(zone.name, score, zone.multipler);
        }
    }

    // ==========================================
    // D1 SCORING HELPER METHODS
    // ==========================================

    // Track angle history for consistency scoring
    _getAngleConsistency(zoneId) {
        if (!this._angleHistory) {
            this._angleHistory = {};
        }
        if (!this._angleHistory[zoneId]) {
            this._angleHistory[zoneId] = [];
        }

        const history = this._angleHistory[zoneId];
        if (history.length < 3) {
            return 0;
        }

        const avg = history.reduce((a, b) => a + b, 0) / history.length;
        const variance =
            history.reduce((sum, val) => sum + Math.pow(val - history[0], 2), 0) / history.length;
        return Math.max(0, 1 - variance / 0.1); // 1 = perfect consistency
    }

    // Get entry speed for a zone
    _getEntrySpeed(zoneId) {
        if (!this._entrySpeeds) {
            this._entrySpeeds = {};
        }
        return this._entrySpeeds[zoneId];
    }

    // Record entry speed on zone entry
    _recordEntrySpeed(zoneId, speed) {
        if (!this._entrySpeeds) {
            this._entrySpeeds = {};
        }
        this._entrySpeeds[zoneId] = speed;
    }

    // Calculate steering smoothness (0-1)
    _calculateSteeringSmoothness(vehicle) {
        if (!this._steeringHistory) {
            this._steeringHistory = [];
        }

        const steer = vehicle.steeringAngle || 0;
        this._steeringHistory.push(steer);
        if (this._steeringHistory.length > 30) {
            this._steeringHistory.shift();
        } // 0.5s at 60Hz

        if (this._steeringHistory.length < 10) {
            return 0.5;
        }

        // Calculate variance in steering rate (low = smooth)
        let directionChanges = 0;
        let prevDiff = 0;
        for (let i = 1; i < this._steeringHistory.length; i++) {
            const diff = this._steeringHistory[i] - this._steeringHistory[i - 1];
            if (prevDiff !== 0 && Math.sign(diff) !== Math.sign(prevDiff)) {
                directionChanges++;
            }
            prevDiff = diff;
        }

        const changeRate = directionChanges / this._steeringHistory.length;
        return Math.max(0, 1 - changeRate * 10); // 1 = perfectly smooth
    }

    // Calculate angle stability (how consistently angle is held)
    _calculateAngleStability(zoneId) {
        if (!this._angleHistory) {
            this._angleHistory = {};
        }
        const history = this._angleHistory[zoneId] || [];
        if (history.length < 10) {
            return 0;
        }

        // Low variance = stable
        const avg = history.reduce((a, b) => a + b, 0) / history.length;
        const variance =
            history.reduce((sum, val) => sum + Math.pow(val - avg, 2), 0) / history.length;
        return Math.max(0, 1 - variance / 0.05);
    }

    // Calculate line score based on ideal drift line
    _calculateLineScore(zone, pos) {
        if (!zone.idealLine || zone.idealLine.length === 0) {
            return 50;
        }

        // Find closest point on ideal line
        let minDist = Infinity;
        for (let i = 0; i < zone.idealLine.length - 1; i++) {
            const p1 = zone.idealLine[i];
            const p2 = zone.idealLine[i + 1];
            const dist = this._pointToLineDist(pos, p1, p2);
            minDist = Math.min(minDist, dist);
        }

        return Math.max(0, 100 - minDist * 5);
    }

    // Point to line segment distance
    _pointToLineDist(point, lineStart, lineEnd) {
        const line = new THREE.Vector3().subVectors(lineEnd, lineStart);
        const lineLen = line.length();
        if (lineLen === 0) {
            return point.distanceTo(lineStart);
        }

        const t = Math.max(
            0,
            Math.min(
                1,
                new THREE.Vector3().subVectors(point, lineStart).dot(line) / (lineLen * lineLen)
            )
        );

        const closest = lineStart.clone().addScaledVector(line, t);
        return point.distanceTo(closest);
    }

    // Calculate line score from clipping points
    _calculateClippingLineScore(zone, pos, vehicle) {
        if (!zone.clippingPoints || zone.clippingPoints.length === 0) {
            return 50;
        }

        // Score based on distance to current target clipping point
        const currentClip = this._getCurrentClippingTarget(zone);
        if (!currentClip) {
            return 50;
        }

        const dist = pos.distanceTo(currentClip.position);
        return Math.max(0, 100 - dist * 6);
    }

    // Get current clipping point target
    _getCurrentClippingTarget(zone) {
        if (!zone.clippingPoints) {
            return null;
        }
        // Return the one we're currently approaching
        return zone.clippingPoints[0]; // Simplified
    }

    // Calculate clipping point accuracy
    _calculateClippingAccuracy(zone, pos, vehicle) {
        if (!zone.clippingPoints || zone.clippingPoints.length === 0) {
            return 0;
        }

        let totalAccuracy = 0;
        let counted = 0;

        zone.clippingPoints.forEach(cp => {
            const dist = pos.distanceTo(cp.position);
            // Accuracy based on distance AND angle alignment with drift direction
            const angleError = cp.angleError !== undefined ? cp.angleError : 0;
            const distAccuracy = Math.max(0, 1 - dist / 8);
            const angleAccuracy = Math.max(0, 1 - THREE.MathUtils.radToDeg(angleError) / 15);

            const combinedAccuracy = distAccuracy * 0.7 + angleAccuracy * 0.3;

            if (dist < 10) {
                // Within 10m of clipping point
                totalAccuracy += combinedAccuracy;
                counted++;
            }
        });

        return counted > 0 ? totalAccuracy / counted : 0;
    }

    // Get current clipping target
    _getCurrentClippingTarget(zone) {
        if (!zone.clippingPoints || zone.clippingPoints.length === 0) {
            return null;
        }
        return zone.clippingPoints[this._clippingIndex || 0];
    }

    // Calculate transition quality between zones
    _calculateTransitionQuality(prevZoneId, currZoneId, vehicle) {
        // Quality based on: angle change smoothness, speed maintenance, no corrections
        let quality = 0.5;

        // Check if we maintained drift through transition
        if (vehicle.isDrifting) {
            quality += 0.2;
        }

        // Check steering smoothness
        if (this._steeringHistory) {
            const recentChanges = this._steeringHistory.slice(-10);
            let changes = 0;
            for (let i = 1; i < recentChanges.length; i++) {
                if (Math.sign(recentChanges[i]) !== Math.sign(recentChanges[i - 1])) {
                    changes++;
                }
            }
            quality += Math.max(0, 0.3 - changes * 0.05);
        }

        return Math.min(1, quality);
    }

    // Calculate sustained drift bonus
    _calculateSustainedBonus(zoneId, vehicle) {
        if (!this._zoneEntryTime) {
            this._zoneEntryTime = {};
        }
        const entryTime = this._zoneEntryTime[zoneId];
        if (!entryTime) {
            return 0;
        }

        const timeInZone = Date.now() - entryTime;
        // Bonus increases with time, caps at 5 seconds
        return Math.min(1, timeInZone / 5000);
    }

    // Check if first attempt at this zone (no previous entries)
    _isFirstAttempt(zoneId) {
        if (!this._zoneAttempts) {
            this._zoneAttempts = {};
        }
        const attempts = this._zoneAttempts[zoneId] || 0;
        this._zoneAttempts[zoneId] = attempts + 1;
        return attempts === 0;
    }

    // Get correction penalty count
    _getCorrectionPenalty(zoneId) {
        if (!this._correctionCounts) {
            this._correctionCounts = {};
        }
        return this._correctionCounts[zoneId] || 0;
    }

    // Record a steering correction
    _recordCorrection(zoneId) {
        if (!this._correctionCounts) {
            this._correctionCounts = {};
        }
        this._correctionCounts[zoneId] = (this._correctionCounts[zoneId] || 0) + 1;
    }

    // Point to line segment distance helper
    _pointToLineDist(point, lineStart, lineEnd) {
        const line = new THREE.Vector3().subVectors(lineEnd, lineStart);
        const lineLen = line.length();
        if (lineLen === 0) {
            return point.distanceTo(lineStart);
        }

        const t = Math.max(
            0,
            Math.min(
                1,
                new THREE.Vector3().subVectors(point, lineStart).dot(line) / (lineLen * lineLen)
            )
        );

        const closest = lineStart.clone().addScaledVector(line, t);
        return point.distanceTo(closest);
    }

    _flashZone(zoneId, color) {
        this.zoneMeshes.forEach(mesh => {
            if (mesh.userData.zoneId === zoneId && mesh.material) {
                const originalColor = mesh.material.color?.clone();
                const originalOpacity = mesh.material.opacity;
                mesh.material.color.setHex(color);
                mesh.material.opacity = 0.5;
                setTimeout(() => {
                    if (originalColor) {
                        mesh.material.color.copy(originalColor);
                    }
                    mesh.material.opacity = originalOpacity || 0.15;
                }, 300);
            }
        });
    }

    // Update animated elements
    update(delta) {
        // Pulse clipping points
        this.zoneMeshes.forEach(mesh => {
            if (mesh.userData.isClippingPoint) {
                const t = performance.now() * 0.001 * mesh.userData.pulseSpeed;
                const scale = mesh.userData.baseScale + Math.sin(t) * 0.15;
                mesh.scale.setScalar(scale);
            }
        });
    }

    // Get zone data for UI
    getZoneData() {
        return this.zones.map(z => ({
            id: z.id,
            name: z.name,
            type: z.type,
            bestScore: z.bestScore,
            totalEntries: z.totalEntries,
            targetAngle: z.targetAngle,
            targetSpeed: z.targetSpeed,
        }));
    }

    // Reset for new run
    resetRun() {
        this.zones.forEach(z => {
            z.entered = false;
        });
        this.zoneEntries = [];
        this.currentZone = null;
    }

    // Cleanup
    destroy() {
        this.zoneMeshes.forEach(m => this.scene.remove(m));
        this.zoneMeshes = [];
        this.zones = [];
    }
}
