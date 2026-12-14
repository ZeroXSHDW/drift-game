/**
 * Physics Validation Utilities
 * Centralized validation for physics state to prevent NaN/Infinity
 * propagation and catch numerical instabilities early.
 */
import { MathUtils } from '../utils/Utils.js';
import * as THREE from 'three';

/**
 * Validates a THREE.Vector3 - checks for NaN/Infinity components
 * and optionally clamps magnitudes.
 */
export function validateVector3(vec, _label = 'vector', maxMagnitude = 1e6) {
    if (!(vec instanceof THREE.Vector3)) {
        console.warn(`validateVector3: expected THREE.Vector3 for ${_label}, got ${typeof vec}`);
        return false;
    }

    const { x, y, z } = vec;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        console.error(`validateVector3: non-finite ${_label}`, { x, y, z });
        vec.set(0, 0, 0);
        return false;
    }

    const mag2 = x * x + y * y + z * z;
    if (mag2 > maxMagnitude * maxMagnitude) {
        console.warn(`validateVector3: ${_label} magnitude exceeded ${maxMagnitude}`, {
            magnitude: Math.sqrt(mag2),
            x,
            y,
            z,
        });
        // Clamp rather than zero out
        const scale = maxMagnitude / Math.sqrt(mag2);
        vec.multiplyScalar(scale);
        return false;
    }

    return true;
}

/**
 * Validates a THREE.Quaternion - checks for NaN/Infinity and
 * ensures it's a unit quaternion (normalized).
 */
export function validateQuaternion(quat, _label = 'quaternion') {
    if (!(quat instanceof THREE.Quaternion)) {
        console.warn(`validateQuaternion: expected THREE.Quaternion for ${_label}`);
        return false;
    }

    const { x, y, z, w } = quat;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || !Number.isFinite(w)) {
        console.error(`validateQuaternion: non-finite ${_label}`, { x, y, z, w });
        quat.set(0, 0, 0, 1);
        return false;
    }

    const len2 = x * x + y * y + z * z + w * w;
    if (len2 < 1e-12) {
        console.error(`validateQuaternion: zero-length ${_label}`);
        quat.set(0, 0, 0, 1);
        return false;
    }

    // Normalize if drift detected (len != 1)
    const len = Math.sqrt(len2);
    if (Math.abs(len - 1) > 1e-3) {
        if (len > 0 && typeof quat.normalize === 'function') {
            quat.normalize();
        } else {
            quat.set(0, 0, 0, 1);
        }
        console.warn(`validateQuaternion: re-normalized ${_label} (len was ${len})`);
        return false;
    }

    return true;
}

/**
 * Validates physics state object with position, velocity, quaternion, etc.
 * Returns true if all checks pass, false if any corrections were made.
 */
export function validatePhysicsState(state, _label = 'physicsState') {
    let allValid = true;

    if (state.position) {
        allValid &= validateVector3(state.position, `${_label}.position`, 1e4);
    }
    if (state.velocity) {
        allValid &= validateVector3(state.velocity, `${_label}.velocity`, 1e4);
    }
    if (state.angularVelocity) {
        allValid &= validateVector3(state.angularVelocity, `${_label}.angularVelocity`, 1e3);
    }
    if (state.quaternion) {
        allValid &= validateQuaternion(state.quaternion, `${_label}.quaternion`);
    }
    if (state.angularMomentum) {
        allValid &= validateVector3(state.angularMomentum, `${_label}.angularMomentum`, 1e4);
    }
    if (state.forces) {
        allValid &= validateVector3(state.forces, `${_label}.forces`, 1e6);
    }
    if (state.torque) {
        allValid &= validateVector3(state.torque, `${_label}.torque`, 1e6);
    }

    // Check scalar values
    const scalars = [
        { key: 'engineRPM', max: 15000 },
        { key: 'mass', max: 5000 },
        { key: 'steeringAngle', max: Math.PI / 2 },
        { key: 'clutchTemperature', max: 500 },
        { key: 'oilTemp', max: 300 },
        { key: 'waterTemp', max: 300 },
        { key: 'fuelLevel', max: 100, min: 0 },
    ];

    for (const s of scalars) {
        const val = state[s.key];
        if (val !== undefined && !Number.isFinite(val)) {
            console.error(`validatePhysicsState: non-finite ${_label}.${s.key}`, val);
            allValid = false;
        } else if (val !== undefined && s.max !== undefined && val > s.max) {
            console.warn(`validatePhysicsState: ${_label}.${s.key} exceeded max ${s.max}: ${val}`);
        } else if (val !== undefined && s.min !== undefined && val < s.min) {
            console.warn(`validatePhysicsState: ${_label}.${s.key} below min ${s.min}: ${val}`);
        }
    }

    return allValid;
}

/**
 * Validates wheel state (load, slip, temperature, etc.)
 */
export function validateWheelState(wheels, _label = 'wheels') {
    let allValid = true;
    const positions = ['fl', 'fr', 'rl', 'rr'];

    for (const pos of positions) {
        const w = wheels[pos];
        if (!w) {
            continue;
        }

        // Load should be non-negative and reasonable
        if (!Number.isFinite(w.load) || w.load < 0) {
            console.warn(`${_label}.${pos}.load invalid:`, w.load);
            w.load = 0;
            allValid = false;
        } else if (w.load > 10000) {
            console.warn(`${_label}.${pos}.load exceeded:`, w.load);
            w.load = 10000;
            allValid = false;
        }

        // Slip ratio typically in [-2, 2], slip angle in [-PI/2, PI/2]
        if (!Number.isFinite(w.slipRatio)) {
            w.slipRatio = 0;
            allValid = false;
        }
        if (!Number.isFinite(w.slipAngle)) {
            w.slipAngle = 0;
            allValid = false;
        } else if (Math.abs(w.slipAngle) > Math.PI / 2) {
            console.warn(`${_label}.${pos}.slipAngle exceeded:`, w.slipAngle);
            allValid = false;
        }

        // Temperature in reasonable range
        if (!Number.isFinite(w.temperature)) {
            w.temperature = 80;
            allValid = false;
        } else if (w.temperature < -50 || w.temperature > 500) {
            console.warn(`${_label}.${pos}.temperature invalid:`, w.temperature);
            w.temperature = MathUtils.clamp(w.temperature, 0, 300);
            allValid = false;
        }

        // Wear in [0, 1]
        if (!Number.isFinite(w.wear)) {
            w.wear = 0;
            allValid = false;
        } else if (w.wear < 0 || w.wear > 1) {
            w.wear = MathUtils.clamp(w.wear, 0, 1);
            allValid = false;
        }

        // Pressure > 0 and reasonable
        if (!Number.isFinite(w.pressure) || w.pressure <= 0) {
            w.pressure = 2.2;
            allValid = false;
        } else if (w.pressure > 5) {
            console.warn(`${_label}.${pos}.pressure exceeded:`, w.pressure);
            w.pressure = MathUtils.clamp(w.pressure, 0.5, 4.5);
            allValid = false;
        }

        // Spin should be finite
        if (!Number.isFinite(w.spin)) {
            w.spin = 0;
            allValid = false;
        }
        if (!Number.isFinite(w.rotation)) {
            w.rotation = 0;
            allValid = false;
        }
    }

    return allValid;
}

/**
 * Quick sanity check for forces/torques before integration
 */
export function validateForces(forces, torque, _label = 'forces') {
    let allValid = true;
    allValid &= validateVector3(forces, `${_label}.forces`, 1e6);
    allValid &= validateVector3(torque, `${_label}.torque`, 1e6);
    return allValid;
}

/**
 * Comprehensive validation for the entire vehicle state.
 * Call at the end of a physics frame to catch any drift.
 */
export function validateVehicleState(vehicle, _label = 'vehicle') {
    let allValid = true;

    // Core rigid body state
    allValid &= validateVector3(vehicle.position, `${_label}.position`, 1e4);
    allValid &= validateVector3(vehicle.velocity, `${_label}.velocity`, 1e4);
    allValid &= validateVector3(vehicle.angularVelocity, `${_label}.angularVelocity`, 1e3);
    allValid &= validateQuaternion(vehicle.quaternion, `${_label}.quaternion`);

    // Wheel states
    if (vehicle.wheels) {
        allValid &= validateWheelState(vehicle.wheels, `${_label}.wheels`);
    }

    // Scalar sanity
    if (!Number.isFinite(vehicle.engineRPM)) {
        vehicle.engineRPM = 800;
        allValid = false;
    } else if (vehicle.engineRPM > 20000) {
        vehicle.engineRPM = Math.min(vehicle.engineRPM, 18000);
        allValid = false;
    }

    if (!Number.isFinite(vehicle.mass) || vehicle.mass <= 0) {
        console.error(`${_label}.mass invalid:`, vehicle.mass);
        allValid = false;
    }

    return allValid;
}

/**
 * Assertion helper for debug builds - throws on invalid state
 * (disabled in production by checking NODE_ENV)
 */
export function assertFinite(value, label) {
    if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production') {
        if (!Number.isFinite(value)) {
            throw new Error(`Assertion failed: ${label} must be finite, got ${value}`);
        }
    }
}

/**
 * Assertion for vector3 in debug builds
 */
export function assertValidVector3(vec, label) {
    if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production') {
        if (
            !(vec instanceof THREE.Vector3) ||
            !Number.isFinite(vec.x) ||
            !Number.isFinite(vec.y) ||
            !Number.isFinite(vec.z)
        ) {
            throw new Error(`Assertion failed: ${label} must be valid THREE.Vector3`);
        }
    }
}

/**
 * Assertion for quaternion in debug builds
 */
export function assertValidQuaternion(quat, label) {
    if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production') {
        if (
            !(quat instanceof THREE.Quaternion) ||
            !Number.isFinite(quat.x) ||
            !Number.isFinite(quat.y) ||
            !Number.isFinite(quat.z) ||
            !Number.isFinite(quat.w)
        ) {
            throw new Error(`Assertion failed: ${label} must be valid THREE.Quaternion`);
        }
        const len2 = quat.x * quat.x + quat.y * quat.y + quat.z * quat.z + quat.w * quat.w;
        if (Math.abs(len2 - 1) > 1e-3) {
            throw new Error(`Assertion failed: ${label} must be unit quaternion (len²=${len2})`);
        }
    }
}
