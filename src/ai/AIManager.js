// AI Opponents - Racing line learning, overtaking, tire strategy
import * as THREE from 'three';

export class AIOpponent {
    constructor(id, carSpecs, track, options = {}) {
        this.id = id;
        this.name = options.name || `AI ${id}`;
        this.carSpecs = carSpecs;
        this.track = track;

        // Physics state
        this.position = new THREE.Vector3().copy(track.startPosition);
        this.velocity = new THREE.Vector3();
        this.angularVelocity = new THREE.Vector3();
        this.quaternion = new THREE.Quaternion().copy(track.startRotation);
        this.euler = new THREE.Euler();

        // AI state
        this.throttle = 0;
        this.brake = 0;
        this.handbrake = false;
        this.steering = 0;
        this.gear = 1;
        this.engineRPM = 800;

        // Racing line
        this.racingLine = options.racingLine || [];
        this.racingLineIndex = 0;
        this.targetPoint = null;
        this.lookaheadDistance = 15;

        // Driver personality
        this.aggression = 0.5 + Math.random() * 0.5;
        this.skill = 0.5 + Math.random() * 0.5;
        this.reactionTime = 0.1 + Math.random() * 0.2;

        // State
        this.isDrifting = false;
        this.driftAngle = 0;
        this.lap = 0;
        this.lapTime = 0;
        this.sectorTimes = [];
        this.finished = false;
        this.positionRank = 0;

        // Vehicle properties
        this.mass = carSpecs.mass || 1600;
        this.wheelbase = carSpecs.wheelbase || 2.8;
        this.trackWidth = carSpecs.trackWidth || 1.6;
        this.maxSteerAngle = Math.PI / 5;
        this.maxPower = carSpecs.power || 300;
        this.maxTorque = carSpecs.torque || 500;
        this.dragCoefficient = carSpecs.dragCoefficient || 0.32;
        this.frontalArea = carSpecs.frontalArea || 2.4;
        this.drivetrain = carSpecs.drivetrain || 'rwd';

        // Visual mesh reference
        this.mesh = null;
    }

    setMesh(mesh) {
        this.mesh = mesh;
        this.mesh.position.copy(this.position);
        this.mesh.quaternion.copy(this.quaternion);
    }

    update(delta, playerVehicle, allOpponents) {
        this.updateAI(delta, playerVehicle, allOpponents);
        this.updatePhysics(delta);
        this.updateMesh(delta);
    }

    updateAI(delta, playerVehicle, allOpponents) {
        // Get target from racing line
        let targetPos = this.getRacingLineTarget();

        // Check for nearby opponents and player (overtaking/defending)
        const avoidForce = new THREE.Vector3();
        const checkDist = 12;

        const checkVehicle = (v) => {
            if (!v || v === this) return;
            const dist = this.position.distanceTo(v.position);
            if (dist < checkDist) {
                const dir = this.position.clone().sub(v.position).normalize();
                const repulsion = 1 - dist / checkDist;
                avoidForce.addScaledVector(dir, repulsion * 2 * this.aggression);
            }
        };

        if (playerVehicle) checkVehicle(playerVehicle);
        allOpponents.forEach(checkVehicle);

        // Steer toward target
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.quaternion);
        const toTarget = targetPos.clone().sub(this.position);
        toTarget.y = 0;
        const distToTarget = toTarget.length();
        toTarget.normalize();

        const dot = forward.dot(toTarget);
        const cross = forward.cross(toTarget).y;

        let steerInput = cross * 2;
        steerInput = THREE.MathUtils.clamp(steerInput, -1, 1);

        // Apply avoidance
        steerInput += avoidForce.x * 0.5;
        steerInput = THREE.MathUtils.clamp(steerInput, -1, 1);

        this.steering = steerInput;

        // Speed control
        const speed = this.velocity.length() * 3.6;
        const targetSpeed = distToTarget < 8 ? 40 : 90;

        if (speed < targetSpeed - 5) {
            this.throttle = Math.min(this.throttle + delta * 0.5, 1);
            this.brake = 0;
        } else if (speed > targetSpeed + 5) {
            this.throttle = Math.max(this.throttle - delta * 0.5, 0);
            this.brake = Math.min(this.brake + delta * 0.5, 0.6);
        } else {
            this.throttle = 0.4;
            this.brake = 0;
        }

        // Drift initiation for RWD cars in corners
        if (Math.abs(cross) > 0.3 && speed > 40 && this.drivetrain === 'rwd' && Math.random() < 0.02) {
            this.handbrake = true;
        } else {
            this.handbrake = false;
        }

        // Gear shifting
        if (this.engineRPM > 6500 && this.gear < 6) this.gear++;
        else if (this.engineRPM < 2500 && this.gear > 1) this.gear--;

        // Drift detection
        this.driftAngle = Math.abs(cross) * 30;
        this.isDrifting = Math.abs(cross) > 0.2 && speed > 30;
    }

    getRacingLineTarget() {
        if (!this.racingLine || this.racingLine.length === 0) {
            return this.position.clone().add(new THREE.Vector3(0, 0, 20));
        }

        // Find closest point ahead on racing line
        let bestIndex = this.racingLineIndex;
        let bestDist = Infinity;

        for (let i = this.racingLineIndex; i < Math.min(this.racingLineIndex + 30, this.racingLine.length); i++) {
            const dist = this.position.distanceTo(this.racingLine[i]);
            if (dist < bestDist) {
                bestDist = dist;
                bestIndex = i;
            }
        }

        this.racingLineIndex = bestIndex;

        // Look ahead
        const targetIndex = Math.min(bestIndex + Math.floor(this.lookaheadDistance / 5), this.racingLine.length - 1);
        return this.racingLine[targetIndex].clone();
    }

    updatePhysics(delta) {
        // Simplified physics for AI
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.quaternion);
        const speed = this.velocity.length();

        // Engine force
        const engineForce = this.throttle * this.maxPower * 1000 / 9549 * (this.engineRPM / 6000);
        this.velocity.addScaledVector(forward, engineForce * delta / this.mass);

        // Drag
        const dragForce = 0.5 * 1.225 * this.dragCoefficient * this.frontalArea * speed * speed;
        this.velocity.addScaledVector(forward, -dragForce * delta / this.mass);

        // Steering rotation
        const turnRate = this.steering * 0.05 * (speed / 50 + 0.5);
        this.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 1, 0),
            turnRate * delta
        ));
        this.quaternion.normalize();

        // Update position
        this.position.addScaledVector(this.velocity, delta);
        this.position.y = 0.5;
    }

    updateMesh(delta = 1 / 60) {
        if (this.mesh) {
            this.mesh.position.copy(this.position);
            this.mesh.quaternion.copy(this.quaternion);

            // Animate wheels
            const wheels = this.mesh.userData?.wheels;
            if (wheels) {
                const wheelKeys = ['fl', 'fr', 'rl', 'rr'];
                wheelKeys.forEach((key, i) => {
                    if (wheels[i] && wheels[i].rotation) {
                        wheels[i].rotation.x += this.velocity.length() * delta * 0.3;
                        wheels[i].rotation.z = this.steering * 0.5;
                    }
                });
            }
        }
    }

    getSpeedKmh() {
        return this.velocity.length() * 3.6;
    }

    getPosition() {
        return this.position.clone();
    }
}

export class AIManager {
    constructor(track, options = {}) {
        this.track = track;
        this.opponents = [];
        this.options = {
            opponentCount: options.opponentCount || 6,
            ...options
        };
    }

    spawnOpponents(carSpecs) {
        this.opponents = [];
        const startPos = this.track.startPosition;
        const startRot = this.track.startRotation;
        const racingLine = this.track.racingLine || [];

        for (let i = 0; i < this.options.opponentCount; i++) {
            const offset = new THREE.Vector3(
                (Math.random() - 0.5) * 6,
                0,
                -(i + 1) * 8
            );

            const opponent = new AIOpponent(i + 1, carSpecs, this.track, {
                name: `Rival ${i + 1}`,
                aggression: 0.4 + Math.random() * 0.4,
                skill: 0.5 + Math.random() * 0.5,
                racingLine: racingLine
            });

            opponent.position.copy(startPos).add(offset);
            opponent.quaternion.copy(startRot);

            this.opponents.push(opponent);
        }

        return this.opponents;
    }

    update(delta, playerVehicle) {
        this.opponents.forEach(opp => opp.update(delta, playerVehicle, this.opponents));
    }

    getOpponents() {
        return this.opponents;
    }

    setMeshes(meshes) {
        this.opponents.forEach((opp, i) => {
            if (meshes[i]) opp.setMesh(meshes[i]);
        });
    }
}
