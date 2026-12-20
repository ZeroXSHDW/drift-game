import * as THREE from 'three';
// Tire Pressure Monitoring System (TPMS) - Real-time pressure/temperature alerts
// Features: Pressure thresholds, temperature warnings, leak detection, pressure recommendations

export class TPMSystem {
    constructor(options = {}) {
        this.options = {
            // Pressure thresholds (bar)
            pressureLow: 1.8,
            pressureHigh: 2.6,
            pressureCriticalLow: 1.4,
            pressureCriticalHigh: 3.0,

            // Temperature thresholds (°C)
            tempLow: 60,
            tempOptimalMin: 80,
            tempOptimalMax: 95,
            tempHigh: 110,
            tempCritical: 125,

            // Leak detection
            leakRateThreshold: 0.02, // bar/min
            leakCheckInterval: 30, // seconds

            // Recommendations
            coldPressureTarget: 2.2, // bar
            hotPressureTarget: 2.4, // bar

            // Alerts
            alertCooldown: 10, // seconds between same alert
            enableAudioAlerts: true,
            enableVisualAlerts: true,

            ...options,
        };

        // State per wheel
        this.wheels = {
            fl: { pressure: 2.2, temp: 20, lastPressure: 2.2, lastCheckTime: 0, alerts: [] },
            fr: { pressure: 2.2, temp: 20, lastPressure: 2.2, lastCheckTime: 0, alerts: [] },
            rl: { pressure: 2.2, temp: 20, lastPressure: 2.2, lastCheckTime: 0, alerts: [] },
            rr: { pressure: 2.2, temp: 20, lastPressure: 2.2, lastCheckTime: 0, alerts: [] },
        };

        this.alertHistory = [];
        this.lastAlertTime = {};

        // Compound-specific targets
        this.compoundTargets = {
            soft: { cold: 2.1, hot: 2.35 },
            medium: { cold: 2.2, hot: 2.4 },
            hard: { cold: 2.3, hot: 2.5 },
            street: { cold: 2.4, hot: 2.6 },
            semi_slick: { cold: 2.0, hot: 2.3 },
            wet: { cold: 2.1, hot: 2.35 },
        };
    }

    // Initialize with current tire state
    initialize(tireState, compound = 'medium') {
        const targets = this.compoundTargets[compound] || this.compoundTargets.medium;

        for (const key of ['fl', 'fr', 'rl', 'rr']) {
            this.wheels[key] = {
                pressure: tireState[key]?.pressure || targets.cold,
                temp: tireState[key]?.temp || 20,
                lastPressure: tireState[key]?.pressure || targets.cold,
                lastCheckTime: 0,
                alerts: [],
                targetCold: targets.cold,
                targetHot: targets.hot,
                compound,
            };
        }
    }

    // Update from tire model data
    update(deltaTime, tireData) {
        const now = performance.now() / 1000;

        for (const key of ['fl', 'fr', 'rl', 'rr']) {
            const wheel = this.wheels[key];
            const data = tireData[key];

            if (!data) {
                continue;
            }

            // Update pressure and temperature
            const prevPressure = wheel.pressure;
            wheel.pressure = data.pressure || wheel.pressure;
            wheel.temp = data.temp || wheel.temp;

            // Check for leaks (pressure drop over time)
            if (now - wheel.lastCheckTime > this.options.leakCheckInterval) {
                const pressureDrop = wheel.lastPressure - wheel.pressure;
                const dropRate = pressureDrop / ((now - wheel.lastCheckTime) / 60); // bar/min

                if (dropRate > this.options.leakRateThreshold) {
                    this.triggerAlert(
                        key,
                        'leak',
                        `Slow leak detected: ${dropRate.toFixed(3)} bar/min`,
                        'warning'
                    );
                }

                wheel.lastPressure = wheel.pressure;
                wheel.lastCheckTime = now;
            }

            // Pressure alerts
            this.checkPressureAlerts(key, wheel);

            // Temperature alerts
            this.checkTempAlerts(key, wheel);
        }
    }

    checkPressureAlerts(key, wheel) {
        const p = wheel.pressure;

        if (p <= this.options.pressureCriticalLow) {
            this.triggerAlert(
                key,
                'pressure_critical_low',
                `CRITICAL: ${key.toUpperCase()} pressure ${p.toFixed(1)} bar`,
                'critical'
            );
        } else if (p <= this.options.pressureLow) {
            this.triggerAlert(
                key,
                'pressure_low',
                `${key.toUpperCase()} pressure low: ${p.toFixed(1)} bar`,
                'warning'
            );
        } else if (p >= this.options.pressureCriticalHigh) {
            this.triggerAlert(
                key,
                'pressure_critical_high',
                `CRITICAL: ${key.toUpperCase()} pressure ${p.toFixed(1)} bar`,
                'critical'
            );
        } else if (p >= this.options.pressureHigh) {
            this.triggerAlert(
                key,
                'pressure_high',
                `${key.toUpperCase()} pressure high: ${p.toFixed(1)} bar`,
                'warning'
            );
        }
    }

    checkTempAlerts(key, wheel) {
        const t = wheel.temp;

        if (t >= this.options.tempCritical) {
            this.triggerAlert(
                key,
                'temp_critical',
                `CRITICAL: ${key.toUpperCase()} temp ${t.toFixed(0)}°C`,
                'critical'
            );
        } else if (t >= this.options.tempHigh) {
            this.triggerAlert(
                key,
                'temp_high',
                `${key.toUpperCase()} temp high: ${t.toFixed(0)}°C`,
                'warning'
            );
        } else if (t <= this.options.tempLow && wheel.pressure > 1.5) {
            this.triggerAlert(
                key,
                'temp_low',
                `${key.toUpperCase()} temp low: ${t.toFixed(0)}°C`,
                'info'
            );
        }
    }

    triggerAlert(wheelKey, alertType, message, severity) {
        const now = performance.now() / 1000;
        const alertKey = `${wheelKey}_${alertType}`;

        // Cooldown check
        if (
            this.lastAlertTime[alertKey] &&
            now - this.lastAlertTime[alertKey] < this.options.alertCooldown
        ) {
            return;
        }

        this.lastAlertTime[alertKey] = now;

        const alert = {
            wheel: wheelKey,
            type: alertType,
            message,
            severity,
            time: now,
            acknowledged: false,
        };

        this.wheels[wheelKey].alerts.push(alert);
        this.alertHistory.push(alert);

        // Keep history manageable
        if (this.alertHistory.length > 50) {
            this.alertHistory.shift();
        }
        if (this.wheels[wheelKey].alerts.length > 10) {
            this.wheels[wheelKey].alerts.shift();
        }

        // Trigger callbacks
        if (this.onAlert) {
            this.onAlert(alert);
        }

        return alert;
    }

    // Get pressure recommendation for current conditions
    getPressureRecommendation(wheelKey, currentTemp, targetTemp = 90) {
        const wheel = this.wheels[wheelKey];
        if (!wheel) {
            return null;
        }

        // Ideal gas law approximation: P1/T1 = P2/T2 (absolute temp in Kelvin)
        const currentTempK = currentTemp + 273.15;
        const targetTempK = targetTemp + 273.15;
        const recommendedPressure = wheel.pressure * (targetTempK / currentTempK);

        return THREE.MathUtils.clamp(recommendedPressure, wheel.targetCold, wheel.targetHot);
    }

    // Get all current alerts
    getActiveAlerts() {
        const alerts = [];
        for (const key of ['fl', 'fr', 'rl', 'rr']) {
            alerts.push(...this.wheels[key].alerts.filter(a => !a.acknowledged));
        }
        return alerts.sort((a, b) => {
            const severityOrder = { critical: 3, warning: 2, info: 1 };
            return (severityOrder[b.severity] || 0) - (severityOrder[a.severity] || 0);
        });
    }

    // Acknowledge alert
    acknowledgeAlert(wheelKey, alertType) {
        const wheel = this.wheels[wheelKey];
        const alert = wheel.alerts.find(a => a.type === alertType);
        if (alert) {
            alert.acknowledged = true;
        }
    }

    // Set compound (updates targets)
    setCompound(compound) {
        const targets = this.compoundTargets[compound] || this.compoundTargets.medium;
        for (const key of ['fl', 'fr', 'rl', 'rr']) {
            this.wheels[key].compound = compound;
            this.wheels[key].targetCold = targets.cold;
            this.wheels[key].targetHot = targets.hot;
        }
    }

    // Get status for UI
    getStatus() {
        const status = {};
        for (const key of ['fl', 'fr', 'rl', 'rr']) {
            const w = this.wheels[key];
            status[key] = {
                pressure: w.pressure,
                temp: w.temp,
                targetCold: w.targetCold,
                targetHot: w.targetHot,
                compound: w.compound,
                status: this.getWheelStatus(w),
                alerts: w.alerts.filter(a => !a.acknowledged).length,
            };
        }
        return status;
    }

    getWheelStatus(wheel) {
        const p = wheel.pressure;
        const t = wheel.temp;

        if (
            p <= this.options.pressureCriticalLow ||
            p >= this.options.pressureCriticalHigh ||
            t >= this.options.tempCritical
        ) {
            return 'critical';
        }
        if (
            p <= this.options.pressureLow ||
            p >= this.options.pressureHigh ||
            t >= this.options.tempHigh
        ) {
            return 'warning';
        }
        if (t <= this.options.tempLow) {
            return 'cold';
        }
        return 'optimal';
    }

    // Callback for external alert handling
    onAlert(alert) {
        // Override in implementation
    }
}
