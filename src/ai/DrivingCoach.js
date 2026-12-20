// AI Driving Coach - Real-time technique analysis and personalized feedback
// Features: Technique detection, sector analysis, comparison overlays, personalized tips

export class DrivingCoach {
    constructor(options = {}) {
        this.options = {
            // Analysis
            analysisInterval: 100, // ms
            minDriftAngle: 0.15, // rad
            minSpeed: 20, // km/h
            sectorCount: 8,

            // Feedback
            feedbackCooldown: 3000, // ms between same feedback
            maxConcurrentFeedbacks: 3,
            voiceEnabled: false,
            visualEnabled: true,

            // Skill assessment
            skillWeights: {
                initiation: 0.25,
                angleControl: 0.25,
                transitions: 0.2,
                lineAccuracy: 0.15,
                speedMaintenance: 0.15,
            },

            // Reference data
            referenceGhosts: new Map(), // trackId -> { wr, top10, average }

            ...options,
        };

        this.isActive = false;
        this.currentTrack = null;
        this.currentSectors = [];
        this.currentSector = 0;
        this.sectorStartTime = 0;

        // Current session data
        this.sessionData = {
            initiations: [],
            transitions: [],
            sectorTimes: [],
            maxAngles: [],
            avgAngles: [],
            speedProfile: [],
            lineDeviations: [],
            corrections: [],
            clutchKicks: [],
            handbrakeUses: [],
            powerOverUses: [],
            feints: [],
        };

        // Technique detection
        this.lastDriftAngle = 0;
        this.lastSteering = 0;
        this.lastThrottle = 0;
        this.lastBrake = 0;
        this.lastHandbrake = false;
        this.lastClutch = 0;
        this.driftStartTime = 0;
        this.inDrift = false;
        this.transitioning = false;
        this.lastTransitionTime = 0;

        // Feedback system
        this.activeFeedbacks = [];
        this.feedbackHistory = [];
        this.lastFeedbackTime = new Map();

        // Skill assessment
        this.skillScores = {
            initiation: 0,
            angleControl: 0,
            transitions: 0,
            lineAccuracy: 0,
            speedMaintenance: 0,
            overall: 0,
        };

        // Comparison
        this.comparisonGhost = null;
        this.comparisonData = null;

        // Callbacks
        this.onFeedback = null;
        this.onSkillUpdate = null;
        this.onSectorComplete = null;
        this.onTechniqueDetected = null;
    }

    // Start coaching session
    start(trackId, sectors, referenceGhost = null) {
        this.isActive = true;
        this.currentTrack = trackId;
        this.currentSectors = sectors || [];
        this.currentSector = 0;
        this.sectorStartTime = performance.now();

        this.resetSessionData();

        if (referenceGhost) {
            this.setComparisonGhost(referenceGhost);
        }

        // Load reference data for track
        this.loadReferenceData();
    }

    stop() {
        this.isActive = false;
        this.generateSessionReport();
    }

    resetSessionData() {
        this.sessionData = {
            initiations: [],
            transitions: [],
            sectorTimes: [],
            maxAngles: [],
            avgAngles: [],
            speedProfile: [],
            lineDeviations: [],
            corrections: [],
            clutchKicks: [],
            handbrakeUses: [],
            powerOverUses: [],
            feints: [],
        };
        this.currentSector = 0;
        this.sectorStartTime = performance.now();
        this.lastDriftAngle = 0;
        this.lastSteering = 0;
        this.lastThrottle = 0;
        this.lastBrake = 0;
        this.lastHandbrake = false;
        this.lastClutch = 0;
        this.driftStartTime = 0;
        this.inDrift = false;
        this.transitioning = false;
        this.lastTransitionTime = 0;
        this.skillScores = {
            initiation: 0,
            angleControl: 0,
            transitions: 0,
            lineAccuracy: 0,
            speedMaintenance: 0,
            overall: 0,
        };
    }

    // Main update - call each frame
    update(deltaTime, vehicleState, trackData = null) {
        if (!this.isActive) {
            return;
        }

        const {
            speed,
            driftAngle,
            steeringAngle,
            throttle,
            brake,
            handbrake,
            clutch,
            position,
            rotation,
            lateralAccel,
            yawRate,
            rpm,
            gear,
        } = vehicleState;

        // Convert to useful units
        const speedKmh = speed * 3.6;
        const driftAngleDeg = (Math.abs(driftAngle) * 180) / Math.PI;
        const steeringDeg = (steeringAngle * 180) / Math.PI;

        // Sector tracking
        this.updateSectorTracking(position, trackData);

        // Drift state detection
        const wasInDrift = this.inDrift;
        this.inDrift =
            driftAngleDeg > (this.options.minDriftAngle * 180) / Math.PI &&
            speedKmh > this.options.minSpeed;

        // Drift initiation detection
        if (this.inDrift && !wasInDrift) {
            this.onDriftStart(vehicleState);
        }

        if (!this.inDrift && wasInDrift) {
            this.onDriftEnd();
        }

        if (this.inDrift) {
            this.analyzeDrift(vehicleState, deltaTime);
        }

        // Technique detection
        this.detectTechniques(vehicleState, deltaTime);

        // Sector analysis
        this.analyzeSectorPerformance();

        // Update skill scores
        this.updateSkillScores();

        // Generate feedback
        this.generateFeedback(vehicleState);

        // Store state for next frame
        this.lastDriftAngle = driftAngleDeg;
        this.lastSteering = steeringDeg;
        this.lastThrottle = throttle;
        this.lastBrake = brake;
        this.lastHandbrake = handbrake;
        this.lastClutch = clutch;
    }

    onDriftStart(state) {
        this.driftStartTime = performance.now();
        this.sessionData.initiations.push({
            time: this.driftStartTime,
            speed: state.speed * 3.6,
            method: this.detectInitiationMethod(state),
            angle: (Math.abs(state.driftAngle) * 180) / Math.PI,
            gear: state.gear,
        });

        this.triggerFeedback('initiation', {
            type: 'initiation',
            message: `Drift initiated via ${this.detectInitiationMethod(state)} at ${(state.speed * 3.6).toFixed(0)} km/h`,
            quality: this.assessInitiationQuality(state),
        });
    }

    onDriftEnd() {
        const driftDuration = performance.now() - this.driftStartTime;
        const driftData = this.sessionData.initiations[this.sessionData.initiations.length - 1];
        if (driftData) {
            driftData.duration = driftDuration;
            driftData.avgAngle = this.calculateAverageAngle();
            driftData.maxAngle = Math.max(...this.sessionData.maxAngles.slice(-100));
        }
    }

    detectInitiationMethod(state) {
        if (state.handbrake && this.lastHandbrake === false) {
            return 'handbrake';
        }
        if (state.throttle > 0.7 && this.lastThrottle < 0.5) {
            return 'power-over';
        }
        if (state.clutch > 0.5 && this.lastClutch < 0.2) {
            return 'clutch-kick';
        }
        if (state.brake > 0.3 && this.lastBrake < 0.1) {
            return 'brake-feint';
        }
        if (Math.abs(state.steeringAngle) > 0.5 && Math.abs(this.lastSteering) < 0.3) {
            return 'scandi-flick';
        }
        return 'momentum';
    }

    assessInitiationQuality(state) {
        const speed = state.speed * 3.6;
        const angle = (Math.abs(state.driftAngle) * 180) / Math.PI;

        // Good initiation: 60-120 km/h, 15-35 degrees
        if (speed >= 60 && speed <= 120 && angle >= 15 && angle <= 35) {
            return 'excellent';
        }
        if (speed >= 40 && speed <= 150 && angle >= 10 && angle <= 45) {
            return 'good';
        }
        return 'needs work';
    }

    analyzeDrift(state, deltaTime) {
        const angle = (Math.abs(state.driftAngle) * 180) / Math.PI;
        const speed = state.speed * 3.6;

        // Track angles
        this.sessionData.maxAngles.push((Math.abs(state.driftAngle) * 180) / Math.PI);
        if (this.sessionData.maxAngles.length > 1000) {
            this.sessionData.maxAngles.shift();
        }

        // Speed profile
        this.sessionData.speedProfile.push({ time: performance.now(), speed });
        if (this.sessionData.speedProfile.length > 1000) {
            this.sessionData.speedProfile.shift();
        }

        // Angle control analysis
        const angleChange = Math.abs(
            this.lastDriftAngle - (Math.abs(state.driftAngle) * 180) / Math.PI
        );
        if (angleChange > 15) {
            // Large correction
            this.sessionData.corrections.push({
                time: performance.now(),
                magnitude: angleChange,
                direction: state.driftAngle > this.lastDriftAngle ? 'oversteer' : 'understeer',
            });
        }

        // Line deviation (would need track centerline)
        // this.sessionData.lineDeviations.push(deviation);
    }

    detectTechniques(state, deltaTime) {
        const angle = (Math.abs(state.driftAngle) * 180) / Math.PI;
        const steeringDeg = (state.steeringAngle * 180) / Math.PI;

        // Transition detection
        const angleDiff = state.driftAngle - this.lastDriftAngle;
        const wasTransitioning = this.transitioning;
        this.transitioning = Math.abs(angleDiff) > 0.3; // rad/s

        if (this.transitioning && !wasTransitioning) {
            this.onTransitionStart(state);
        }

        if (!this.transitioning && wasTransitioning) {
            this.onTransitionEnd();
        }

        // Clutch kick detection
        if (state.clutch > 0.5 && this.lastClutch < 0.2 && state.throttle > 0.5) {
            this.sessionData.clutchKicks.push({
                time: performance.now(),
                rpm: state.rpm,
                gear: state.gear,
                angleBefore: Math.abs(this.lastDriftAngle),
            });
            this.triggerFeedback('clutch_kick', {
                type: 'clutch_kick',
                message: `Clutch kick at ${state.rpm} RPM`,
                quality: 'good',
            });
        }

        // Handbrake usage
        if (state.handbrake && !this.lastHandbrake) {
            this.sessionData.handbrakeUses.push({
                time: performance.now(),
                speed: state.speed * 3.6,
                angle: (Math.abs(state.driftAngle) * 180) / Math.PI,
            });
        }

        // Power over
        if (state.throttle > 0.8 && state.speed > 10 && Math.abs(state.driftAngle) > 0.15) {
            this.sessionData.powerOverUses.push({
                time: performance.now(),
                throttle: state.throttle,
                rpm: state.rpm,
            });
        }

        // Feint/Scandi flick
        if (
            Math.abs(state.steeringAngle) > 0.6 &&
            Math.abs(this.lastSteering) < 0.3 &&
            Math.sign(state.steeringAngle) !== Math.sign(this.lastSteering)
        ) {
            this.sessionData.feints.push({
                time: performance.now(),
                speed: state.speed * 3.6,
                direction: Math.sign(state.steeringAngle),
            });
            this.triggerFeedback('feint', {
                type: 'feint',
                message: 'Scandi flick detected!',
                quality: 'good',
            });
        }
    }

    onTransitionStart(state) {
        this.lastTransitionTime = performance.now();
    }

    onTransitionEnd() {
        const transitionTime = performance.now() - this.lastTransitionTime;

        this.sessionData.transitions.push({
            time: this.lastTransitionTime,
            duration: transitionTime,
            angleBefore: Math.abs(this.lastDriftAngle),
            angleAfter: Math.abs(this.lastDriftAngle), // Would need previous angle
            speed: 0, // Would need stored speed
        });

        this.triggerFeedback('transition', {
            type: 'transition',
            message: `Transition completed in ${(transitionTime / 1000).toFixed(2)}s`,
            quality: transitionTime < 500 ? 'excellent' : transitionTime < 1000 ? 'good' : 'slow',
        });
    }

    updateSectorTracking(position, trackData) {
        if (!trackData || !trackData.sectors || this.currentSectors.length === 0) {
            return;
        }

        // Simple sector detection based on progress along track
        // In a real implementation, this would use track sector triggers
    }

    onSectorComplete(sectorIndex, sectorTime) {
        this.sessionData.sectorTimes.push({
            sector: sectorIndex,
            time: sectorTime,
            timestamp: performance.now(),
        });

        if (this.onSectorComplete) {
            this.onSectorComplete(sectorIndex, sectorTime, this.getSectorAnalysis(sectorIndex));
        }
    }

    getSectorAnalysis(sectorIndex) {
        const sectorTime = this.sessionData.sectorTimes.find(s => s.sector === sectorIndex);
        if (!sectorTime) {
            return null;
        }

        // Compare with reference
        const comparison = null;
        if (this.comparisonGhost) {
            // Would compare with reference ghost sector time
        }

        return {
            time: sectorTime.time,
            comparison,
        };
    }

    analyzeSectorPerformance() {
        // Analyze current sector performance
        // Would compare sector times, entry/exit speeds, angles
    }

    updateSkillScores() {
        if (this.sessionData.initiations.length === 0) {
            return;
        }

        // Initiation score
        const initQuality =
            this.sessionData.initiations.filter(i => i.quality === 'excellent').length /
            this.sessionData.initiations.length;
        this.skillScores.initiation = Math.round(initQuality * 100);

        // Angle control (fewer corrections = better)
        const correctionRate =
            this.sessionData.corrections.length /
            Math.max(1, this.sessionData.maxAngles.length / 60);
        this.skillScores.angleControl = Math.max(0, 100 - correctionRate * 20);

        // Transitions
        if (this.sessionData.transitions.length > 0) {
            const fastTransitions = this.sessionData.transitions.filter(
                t => t.duration < 500
            ).length;
            this.skillScores.transitions = Math.round(
                (fastTransitions / this.sessionData.transitions.length) * 100
            );
        }

        // Line accuracy (would need reference line)
        this.skillScores.lineAccuracy = 75; // Placeholder

        // Speed maintenance
        const speeds = this.sessionData.speedProfile.map(s => s.speed);
        if (speeds.length > 10) {
            const avgSpeed = speeds.reduce((a, b) => a + b, 0) / speeds.length;
            const speedVariance =
                speeds.reduce((a, b) => a + Math.pow(b - avgSpeed, 2), 0) / speeds.length;
            this.skillScores.speedMaintenance = Math.max(0, 100 - Math.sqrt(speedVariance) / 2);
        }

        // Overall
        const weights = this.options.skillWeights;
        this.skillScores.overall = Math.round(
            this.skillScores.initiation * weights.initiation +
                this.skillScores.angleControl * weights.angleControl +
                this.skillScores.transitions * weights.transitions +
                this.skillScores.lineAccuracy * weights.lineAccuracy +
                this.skillScores.speedMaintenance * weights.speedMaintenance
        );

        if (this.onSkillUpdate) {
            this.onSkillUpdate(this.skillScores);
        }
    }

    generateFeedback(state) {
        // Don't spam feedback
        if (this.activeFeedbacks.length >= this.options.maxConcurrentFeedbacks) {
            return;
        }

        // Check various conditions for feedback
        this.checkInitiationFeedback(state);
        this.checkAngleFeedback(state);
        this.checkTransitionFeedback(state);
        this.checkSpeedFeedback(state);
        this.checkCorrectionFeedback(state);
        this.checkTechniqueFeedback(state);
    }

    checkInitiationFeedback(state) {
        // Feedback on initiation method
        if (this.sessionData.initiations.length === 1) {
            const init = this.sessionData.initiations[0];
            if (init.quality === 'needs work') {
                this.triggerFeedback('initiation_tip', {
                    type: 'tip',
                    message: 'Try initiating at 60-100 km/h with 20-30° angle for better control',
                    priority: 'high',
                });
            }
        }
    }

    checkAngleFeedback(state) {
        const angle = (Math.abs(state.driftAngle) * 180) / Math.PI;
        if (this.inDrift) {
            if (angle > 55) {
                this.triggerFeedback('angle_high', {
                    type: 'warning',
                    message: 'Angle over 55° - reduce throttle or counter-steer more',
                    priority: 'high',
                });
            } else if (angle < 15 && state.speed > 15) {
                this.triggerFeedback('angle_low', {
                    type: 'tip',
                    message: 'Angle below 15° - increase throttle or reduce counter-steer',
                    priority: 'medium',
                });
            }
        }
    }

    checkTransitionFeedback(state) {
        if (this.transitioning && this.lastTransitionTime > 0) {
            const duration = performance.now() - this.lastTransitionTime;
            if (duration > 1500) {
                this.triggerFeedback('transition_slow', {
                    type: 'tip',
                    message: 'Transition taking too long - commit to the counter-steer faster',
                    priority: 'high',
                });
            }
        }
    }

    checkSpeedFeedback(state) {
        const speed = state.speed * 3.6;
        if (this.inDrift) {
            if (speed < 30) {
                this.triggerFeedback('speed_low', {
                    type: 'warning',
                    message: 'Speed below 30 km/h - drift will stall',
                    priority: 'critical',
                });
            } else if (speed > 150) {
                this.triggerFeedback('speed_high', {
                    type: 'warning',
                    message: 'Speed over 150 km/h - consider higher gear',
                    priority: 'medium',
                });
            }
        }
    }

    checkCorrectionFeedback(state) {
        // Check for sawtooth corrections (overcorrecting)
        const recentCorrections = this.sessionData.corrections.slice(-5);
        if (recentCorrections.length >= 3) {
            const directions = recentCorrections.map(c => c.direction);
            const changes = directions.filter((d, i) => i > 0 && d !== directions[i - 1]).length;
            if (changes >= 2) {
                this.triggerFeedback('overcorrecting', {
                    type: 'warning',
                    message: 'Overcorrecting detected - smooth your steering inputs',
                    priority: 'high',
                });
            }
        }
    }

    checkTechniqueFeedback(state) {
        // Suggest techniques based on situation
        if (this.inDrift && state.speed * 3.6 < 50 && state.throttle < 0.3) {
            this.triggerFeedback('clutch_kick_suggest', {
                type: 'tip',
                message: 'Low speed - try clutch kick to maintain angle',
                priority: 'medium',
            });
        }
    }

    triggerFeedback(id, feedback) {
        const now = Date.now();
        const lastTime = this.lastFeedbackTime.get(id) || 0;

        if (now - lastTime < this.options.feedbackCooldown) {
            return;
        }

        this.lastFeedbackTime.set(id, now);

        const feedbackObj = {
            id,
            ...feedback,
            timestamp: Date.now(),
            acknowledged: false,
        };

        this.activeFeedbacks.push(feedbackObj);
        this.feedbackHistory.push(feedbackObj);

        // Keep history manageable
        if (this.feedbackHistory.length > 100) {
            this.feedbackHistory.shift();
        }

        if (this.onFeedback) {
            this.onFeedback(feedbackObj);
        }

        // Auto-remove after delay
        setTimeout(() => {
            this.dismissFeedback(id);
        }, 5000);
    }

    dismissFeedback(id) {
        this.activeFeedbacks = this.activeFeedbacks.filter(f => f.id !== id);
    }

    acknowledgeFeedback(id) {
        const feedback = this.activeFeedbacks.find(f => f.id === id);
        if (feedback) {
            feedback.acknowledged = true;
        }
    }

    // Comparison
    setComparisonGhost(ghost) {
        this.comparisonGhost = ghost;
        if (ghost) {
            this.analyzeComparison();
        }
    }

    analyzeComparison() {
        if (!this.comparisonGhost) {
            return;
        }

        // Would analyze sector times, lines, angles vs reference
        this.comparisonData = {
            timeDiff: 0, // Would calculate
            sectorDiffs: [],
            lineDiff: 0,
            angleDiff: 0,
            speedDiff: 0,
        };
    }

    // Reference data
    loadReferenceData() {
        // Load WR times, average times, etc. for current track
        // Would load from server or local database
    }

    // Session report
    generateSessionReport() {
        const report = {
            track: this.currentTrack,
            duration: performance.now() - (this.sessionStartTime || 0),
            initiations: this.sessionData.initiations.length,
            avgInitiationQuality: this.calculateAvgQuality(this.sessionData.initiations, 'quality'),
            totalDriftTime: this.calculateTotalDriftTime(),
            transitions: this.sessionData.transitions.length,
            avgTransitionTime: this.calculateAvgTransitionTime(),
            maxAngle: Math.max(...this.sessionData.maxAngles, 0),
            avgAngle: this.calculateAverageAngle(),
            corrections: this.sessionData.corrections.length,
            clutchKicks: this.sessionData.clutchKicks.length,
            handbrakeUses: this.sessionData.handbrakeUses.length,
            powerOverUses: this.sessionData.powerOverUses.length,
            feints: this.sessionData.feints.length,
            skillScores: { ...this.skillScores },
            feedbackCount: this.feedbackHistory.length,
            feedbackTypes: this.getFeedbackTypeCounts(),
        };

        return report;
    }

    calculateAvgQuality(items, field) {
        if (!items.length) {
            return 0;
        }
        const scores = { excellent: 100, good: 75, 'needs work': 25 };
        return items.reduce((sum, item) => sum + (scores[item[field]] || 0), 0) / items.length;
    }

    calculateTotalDriftTime() {
        // Sum of drift durations
        return this.sessionData.initiations.reduce((sum, init) => sum + (init.duration || 0), 0);
    }

    calculateAvgTransitionTime() {
        if (!this.sessionData.transitions.length) {
            return 0;
        }
        return (
            this.sessionData.transitions.reduce((sum, t) => sum + t.duration, 0) /
            this.sessionData.transitions.length
        );
    }

    calculateAverageAngle() {
        if (!this.sessionData.maxAngles.length) {
            return 0;
        }
        return (
            this.sessionData.maxAngles.reduce((a, b) => a + b, 0) /
            this.sessionData.maxAngles.length
        );
    }

    getFeedbackTypeCounts() {
        const counts = {};
        for (const fb of this.feedbackHistory) {
            counts[fb.type] = (counts[fb.type] || 0) + 1;
        }
        return counts;
    }

    // Get current state for UI
    getUIState() {
        return {
            isActive: this.isActive,
            inDrift: this.inDrift,
            currentSector: this.currentSector,
            skillScores: { ...this.skillScores },
            activeFeedbacks: this.activeFeedbacks.map(f => ({ ...f })),
            sessionStats: {
                initiations: this.sessionData.initiations.length,
                transitions: this.sessionData.transitions.length,
                corrections: this.sessionData.corrections.length,
                driftTime: this.calculateTotalDriftTime(),
            },
            comparison: this.comparisonData,
        };
    }
}
