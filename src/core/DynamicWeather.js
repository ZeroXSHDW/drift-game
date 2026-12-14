// Dynamic Weather Transitions - Weather changes during sessions
import * as THREE from 'three';

export class DynamicWeatherSystem {
    constructor(weatherSystem, options = {}) {
        this.weather = weatherSystem;
        this.enabled = options.enabled !== false;

        // Weather states
        this.currentWeather = {
            type: 'clear',
            intensity: 0,
            targetIntensity: 0,
            transitionProgress: 1,
            transitionDuration: 0,
            transitionTimer: 0,
        };

        // Weather patterns
        this.patterns = {
            clear: {
                name: 'Clear',
                rainRange: [0, 0],
                wetnessRange: [0, 0.1],
                minDuration: 300, // 5 minutes
                maxDuration: 900, // 15 minutes
                probability: 0.5,
            },
            overcast: {
                name: 'Overcast',
                rainRange: [0, 0.1],
                wetnessRange: [0.1, 0.3],
                minDuration: 180,
                maxDuration: 600,
                probability: 0.2,
            },
            lightRain: {
                name: 'Light Rain',
                rainRange: [0.1, 0.4],
                wetnessRange: [0.3, 0.6],
                minDuration: 120,
                maxDuration: 480,
                probability: 0.15,
            },
            heavyRain: {
                name: 'Heavy Rain',
                rainRange: [0.4, 0.8],
                wetnessRange: [0.6, 1.0],
                minDuration: 60,
                maxDuration: 300,
                probability: 0.1,
            },
            storm: {
                name: 'Storm',
                rainRange: [0.8, 1.0],
                wetnessRange: [0.8, 1.0],
                minDuration: 30,
                maxDuration: 180,
                probability: 0.05,
            },
        };

        // Transition settings
        this.transitionSpeed = 0.001; // How fast weather changes (per second)
        this.minTransitionTime = 30; // Minimum transition time in seconds
        this.maxTransitionTime = 120; // Maximum transition time in seconds

        // Forecast
        this.forecast = [];
        this.forecastHours = 3;

        // Event callbacks
        this.onWeatherChange = null;
        this.onTransitionStart = null;
        this.onTransitionComplete = null;

        // Initialize
        this.generateForecast();
    }

    generateForecast() {
        this.forecast = [];
        let currentType = this.currentWeather.type;
        let currentTime = 0;

        for (let i = 0; i < this.forecastHours; i++) {
            // Determine next weather based on probabilities
            const nextType = this.getNextWeatherType(currentType);
            const duration = this.getRandomDuration(nextType);

            this.forecast.push({
                type: nextType,
                startTime: currentTime,
                duration: duration,
                intensity: this.getRandomIntensity(nextType),
            });

            currentTime += duration;
            currentType = nextType;
        }
    }

    getNextWeatherType(currentType) {
        const pattern = this.patterns[currentType];
        if (!pattern) {
            return 'clear';
        }

        // Weighted random selection
        const types = Object.keys(this.patterns);
        const weights = types.map(t => this.patterns[t].probability);

        // Bias towards similar weather
        const currentIndex = types.indexOf(currentType);
        if (currentIndex >= 0) {
            weights[currentIndex] *= 2; // More likely to stay same
            // Neighbors also more likely
            if (currentIndex > 0) {
                weights[currentIndex - 1] *= 1.5;
            }
            if (currentIndex < types.length - 1) {
                weights[currentIndex + 1] *= 1.5;
            }
        }

        let sum = 0;
        const rand = Math.random() * weights.reduce((a, b) => a + b, 0);
        for (let i = 0; i < weights.length; i++) {
            sum += weights[i];
            if (rand <= sum) {
                return types[i];
            }
        }
        return 'clear';
    }

    getRandomDuration(type) {
        const pattern = this.patterns[type];
        if (!pattern) {
            return 300;
        }
        return pattern.minDuration + Math.random() * (pattern.maxDuration - pattern.minDuration);
    }

    getRandomIntensity(type) {
        const pattern = this.patterns[type];
        if (!pattern) {
            return 0;
        }
        return pattern.rainRange[0] + Math.random() * (pattern.rainRange[1] - pattern.rainRange[0]);
    }

    // Start a weather transition
    startTransition(targetType, targetIntensity = null) {
        if (!this.enabled) {
            return;
        }

        const pattern = this.patterns[targetType];
        if (!pattern) {
            return;
        }

        const intensity =
            targetIntensity !== null ? targetIntensity : this.getRandomIntensity(targetType);
        const transitionTime =
            this.minTransitionTime +
            Math.random() * (this.maxTransitionTime - this.minTransitionTime);

        this.currentWeather = {
            type: targetType,
            intensity: this.currentWeather.intensity,
            targetIntensity: intensity,
            transitionProgress: 0,
            transitionDuration: transitionTime,
            transitionTimer: 0,
        };

        if (this.onTransitionStart) {
            this.onTransitionStart(targetType, intensity, transitionTime);
        }
    }

    // Update weather transitions
    update(delta) {
        if (!this.enabled) {
            return;
        }

        // Update transition
        if (this.currentWeather.transitionProgress < 1) {
            this.currentWeather.transitionTimer += delta;
            this.currentWeather.transitionProgress = Math.min(
                1,
                this.currentWeather.transitionTimer / this.currentWeather.transitionDuration
            );

            // Interpolate intensity
            const t = this.easeInOutCubic(this.currentWeather.transitionProgress);
            const currentIntensity = THREE.MathUtils.lerp(
                this.weather.options.rainIntensity,
                this.currentWeather.targetIntensity,
                t
            );

            this.weather.setRain(currentIntensity);

            if (this.currentWeather.transitionProgress >= 1) {
                this.currentWeather.intensity = this.currentWeather.targetIntensity;
                if (this.onTransitionComplete) {
                    this.onTransitionComplete(
                        this.currentWeather.type,
                        this.currentWeather.intensity
                    );
                }
                // Schedule next transition
                this.scheduleNextTransition();
            }
        }

        // Update forecast timer
        this.updateForecast(delta);
    }

    easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    scheduleNextTransition() {
        // Pick next weather from forecast or randomly
        let nextType;
        if (this.forecast.length > 0) {
            nextType = this.forecast[0].type;
            this.forecast.shift();
            // Add new forecast entry
            const lastForecast = this.forecast[this.forecast.length - 1] || {
                startTime: 0,
                duration: 300,
            };
            const newType = this.getNextWeatherType(nextType);
            this.forecast.push({
                type: newType,
                startTime: lastForecast.startTime + lastForecast.duration,
                duration: this.getRandomDuration(newType),
                intensity: this.getRandomIntensity(newType),
            });
        } else {
            nextType = this.getNextWeatherType(this.currentWeather.type);
        }

        // Random delay before next transition (30 seconds to 5 minutes)
        const delay = 30 + Math.random() * 270;
        setTimeout(() => {
            if (this.enabled) {
                this.startTransition(nextType);
            }
        }, delay * 1000);
    }

    updateForecast(_delta) {
        // Forecast updates handled by scheduleNextTransition
    }

    // Force specific weather
    setWeather(type, intensity = null, instant = false) {
        if (!this.patterns[type]) {
            return false;
        }

        if (instant) {
            this.currentWeather = {
                type,
                intensity: intensity !== null ? intensity : this.getRandomIntensity(type),
                targetIntensity: intensity !== null ? intensity : this.getRandomIntensity(type),
                transitionProgress: 1,
                transitionDuration: 0,
                transitionTimer: 0,
            };
            this.weather.setRain(this.currentWeather.intensity);
            if (this.onWeatherChange) {
                this.onWeatherChange(type, this.currentWeather.intensity);
            }
        } else {
            this.startTransition(type, intensity);
        }
        return true;
    }

    // Get current weather info
    getCurrentWeather() {
        return {
            type: this.currentWeather.type,
            name: this.patterns[this.currentWeather.type]?.name || 'Unknown',
            intensity: this.weather.options.rainIntensity,
            wetness: this.weather.options.wetness,
            isTransitioning: this.currentWeather.transitionProgress < 1,
            transitionProgress: this.currentWeather.transitionProgress,
            forecast: this.forecast.map(f => ({
                type: f.type,
                name: this.patterns[f.type]?.name,
                intensity: f.intensity,
                timeUntil: f.startTime,
            })),
        };
    }

    // Get grip multiplier for current weather
    getGripMultiplier(surfaceType = 'asphalt') {
        const wetness = this.weather.options.wetness;
        const baseGrips = {
            asphalt: 1.0,
            concrete: 0.95,
            wet_asphalt: 0.6,
            gravel: 0.4,
            grass: 0.25,
            dirt: 0.35,
            kerb: 0.8,
            ice: 0.08,
        };

        let base = baseGrips[surfaceType] || 1.0;

        // Apply wetness reduction
        if (surfaceType === 'asphalt' && wetness > 0.1) {
            base = THREE.MathUtils.lerp(1.0, 0.5, Math.min(1, wetness * 1.5));
        } else if (surfaceType === 'concrete' && wetness > 0.1) {
            base = THREE.MathUtils.lerp(0.95, 0.55, Math.min(1, wetness * 1.5));
        }

        return base;
    }

    // Enable/disable dynamic weather
    setEnabled(enabled) {
        this.enabled = enabled;
    }

    // Save/load weather state
    saveState() {
        return {
            currentWeather: this.currentWeather,
            forecast: this.forecast,
            enabled: this.enabled,
        };
    }

    loadState(state) {
        if (!state) {
            return;
        }
        this.currentWeather = state.currentWeather || this.currentWeather;
        this.forecast = state.forecast || this.forecast;
        this.enabled = state.enabled !== undefined ? state.enabled : this.enabled;
        this.weather.setRain(this.currentWeather.intensity);
    }
}

// Weather presets for specific conditions
export const WeatherPresets = {
    dry: { type: 'clear', intensity: 0, instant: true },
    damp: { type: 'overcast', intensity: 0.05, instant: true },
    wet: { type: 'lightRain', intensity: 0.3, instant: true },
    heavyRain: { type: 'heavyRain', intensity: 0.7, instant: true },
    storm: { type: 'storm', intensity: 1.0, instant: true },
    // Dynamic - let system choose
    dynamic: { enabled: true },
    // Time-based
    morningFog: { type: 'overcast', intensity: 0.1, instant: true },
    afternoonShower: { type: 'lightRain', intensity: 0.4, instant: false },
    eveningStorm: { type: 'storm', intensity: 0.9, instant: false },
};
