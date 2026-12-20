import * as THREE from 'three';
// Replay Editor - Full replay editing, camera keyframing, slow-motion, video export
// Features: Timeline scrubbing, camera paths, speed control, MP4/WebM export via MediaRecorder

export class ReplayEditor {
    constructor(options = {}) {
        this.options = {
            maxKeyframes: 1000,
            exportQuality: 'high', // 'low', 'medium', 'high', 'ultra'
            exportFormat: 'webm', // 'webm', 'mp4'
            maxExportDuration: 300, // seconds
            ...options,
        };

        this.replayData = null;
        this.currentTime = 0;
        this.duration = 0;
        this.isPlaying = false;
        this.playbackSpeed = 1.0;

        // Camera keyframes
        this.cameraKeyframes = []; // { time, position, target, fov, roll, interpolation }
        this.selectedKeyframe = -1;

        // Camera path (splined)
        this.cameraPath = null;
        this.pathResolution = 60; // points per second

        // Export
        this.isExporting = false;
        this.exportProgress = 0;
        this.mediaRecorder = null;
        this.recordedChunks = [];
        this.exportCanvas = null;
        this.exportContext = null;

        // UI state
        this.scrubbing = false;
        this.loopMode = false;
        this.showPath = true;

        // Callbacks
        this.onTimeChange = null;
        this.onKeyframeChange = null;
        this.onExportProgress = null;
        this.onExportComplete = null;
    }

    // Load replay data
    loadReplay(replayData) {
        this.replayData = replayData;
        this.duration = replayData.duration || replayData.frames?.length / 60 || 0;
        this.currentTime = 0;
        this.cameraKeyframes = [];
        this.cameraPath = null;

        // Add default keyframes at start and end
        this.addCameraKeyframe(0, this.getDefaultCameraState());
        this.addCameraKeyframe(this.duration, this.getDefaultCameraState());

        this.rebuildCameraPath();
    }

    getDefaultCameraState() {
        return {
            position: new THREE.Vector3(0, 3, -8),
            target: new THREE.Vector3(0, 1, 0),
            fov: 75,
            roll: 0,
        };
    }

    // Get interpolated camera state at time
    getCameraStateAtTime(time) {
        if (!this.cameraPath || this.cameraKeyframes.length < 2) {
            return this.getDefaultCameraState();
        }

        const path = this.cameraPath;
        const t = Math.min(1, Math.max(0, time / this.duration));
        const index = t * (path.positions.length - 1);
        const i = Math.floor(index);
        const localT = index - i;

        if (i >= path.positions.length - 1) {
            return {
                position: path.positions[path.positions.length - 1].clone(),
                target: path.targets[path.targets.length - 1].clone(),
                fov: path.fovs[path.fovs.length - 1],
                roll: path.rolls[path.rolls.length - 1],
            };
        }

        const next = Math.min(i + 1, path.positions.length - 1);

        // Use cubic interpolation for smooth camera motion
        const position = this.cubicInterpolate(
            path.positions[Math.max(0, i - 1)],
            path.positions[i],
            path.positions[next],
            path.positions[Math.min(path.positions.length - 1, next + 1)],
            localT
        );

        const target = this.cubicInterpolate(
            path.targets[Math.max(0, i - 1)],
            path.targets[i],
            path.targets[next],
            path.targets[Math.min(path.targets.length - 1, next + 1)],
            localT
        );

        const fov = THREE.MathUtils.lerp(path.fovs[i], path.fovs[next], this.smoothstep(localT));
        const roll = THREE.MathUtils.lerp(path.rolls[i], path.rolls[next], this.smoothstep(localT));

        return { position, target, fov, roll };
    }

    cubicInterpolate(p0, p1, p2, p3, t) {
        const t2 = t * t;
        const t3 = t2 * t;

        return new THREE.Vector3(
            this.catmullRom(p0.x, p1.x, p2.x, p3.x, t),
            this.catmullRom(p0.y, p1.y, p2.y, p3.y, t),
            this.catmullRom(p0.z, p1.z, p2.z, p3.z, t)
        );
    }

    catmullRom(p0, p1, p2, p3, t) {
        const t2 = t * t;
        const t3 = t2 * t;

        return (
            0.5 *
            (2 * p1 +
                (-p0 + p2) * t +
                (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
                (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
        );
    }

    smoothstep(t) {
        return t * t * (3 - 2 * t);
    }

    // Add camera keyframe at current time
    addCameraKeyframe(time, state) {
        const keyframe = {
            time: THREE.MathUtils.clamp(time, 0, this.duration),
            position: state.position.clone(),
            target: state.target.clone(),
            fov: state.fov,
            roll: state.roll,
            interpolation: 'catmull-rom',
        };

        // Insert in sorted order
        const index = this.cameraKeyframes.findIndex(k => k.time > keyframe.time);
        if (index === -1) {
            this.cameraKeyframes.push(keyframe);
        } else {
            this.cameraKeyframes.splice(index, 0, keyframe);
        }

        this.rebuildCameraPath();
        this.selectedKeyframe = this.cameraKeyframes.indexOf(keyframe);

        if (this.onKeyframeChange) {
            this.onKeyframeChange(this.cameraKeyframes);
        }

        return keyframe;
    }

    removeCameraKeyframe(index) {
        if (this.cameraKeyframes.length <= 2) {
            return false;
        } // Keep at least start/end
        if (index < 0 || index >= this.cameraKeyframes.length) {
            return false;
        }
        if (index === 0 || index === this.cameraKeyframes.length - 1) {
            return false;
        } // Don't remove start/end

        this.cameraKeyframes.splice(index, 1);
        this.rebuildCameraPath();
        this.selectedKeyframe = Math.min(this.selectedKeyframe, this.cameraKeyframes.length - 1);

        if (this.onKeyframeChange) {
            this.onKeyframeChange(this.cameraKeyframes);
        }
        return true;
    }

    updateCameraKeyframe(index, state) {
        if (index < 0 || index >= this.cameraKeyframes.length) {
            return;
        }

        const kf = this.cameraKeyframes[index];
        kf.position = state.position.clone();
        kf.target = state.target.clone();
        kf.fov = state.fov;
        kf.roll = state.roll;

        this.rebuildCameraPath();
        if (this.onKeyframeChange) {
            this.onKeyframeChange(this.cameraKeyframes);
        }
    }

    rebuildCameraPath() {
        if (this.cameraKeyframes.length < 2) {
            return;
        }

        const positions = [];
        const targets = [];
        const fovs = [];
        const rolls = [];

        const numPoints = Math.ceil(this.duration * this.pathResolution);

        for (let i = 0; i <= numPoints; i++) {
            const time = (i / numPoints) * this.duration;
            const state = this.getCameraStateAtTimeRaw(time);
            positions.push(state.position);
            targets.push(state.target);
            fovs.push(state.fov);
            rolls.push(state.roll);
        }

        this.cameraPath = { positions, targets, fovs, rolls };
    }

    getCameraStateAtTimeRaw(time) {
        // Find surrounding keyframes
        const keyframes = this.cameraKeyframes;
        if (keyframes.length === 0) {
            return this.getDefaultCameraState();
        }
        if (keyframes.length === 1) {
            return { ...keyframes[0] };
        }

        if (time <= keyframes[0].time) {
            return { ...keyframes[0] };
        }
        if (time >= keyframes[keyframes.length - 1].time) {
            return { ...keyframes[keyframes.length - 1] };
        }

        let i = 0;
        while (i < keyframes.length - 1 && keyframes[i + 1].time < time) {
            i++;
        }

        const kf0 = keyframes[i];
        const kf1 = keyframes[i + 1];

        const localT = (time - kf0.time) / (kf1.time - kf0.time);
        const smoothT = this.smoothstep(localT);

        return {
            position: new THREE.Vector3().lerpVectors(kf0.position, kf1.position, smoothT),
            target: new THREE.Vector3().lerpVectors(kf0.target, kf1.target, smoothT),
            fov: THREE.MathUtils.lerp(kf0.fov, kf1.fov, smoothT),
            roll: THREE.MathUtils.lerp(kf0.roll, kf1.roll, smoothT),
        };
    }

    // Playback controls
    play() {
        this.isPlaying = true;
    }
    pause() {
        this.isPlaying = false;
    }
    stop() {
        this.isPlaying = false;
        this.currentTime = 0;
    }
    setTime(time) {
        this.currentTime = THREE.MathUtils.clamp(time, 0, this.duration);
        if (this.onTimeChange) {
            this.onTimeChange(this.currentTime);
        }
    }
    setSpeed(speed) {
        this.playbackSpeed = THREE.MathUtils.clamp(speed, 0.01, 8.0);
    }
    toggleLoop() {
        this.loopMode = !this.loopMode;
    }

    update(deltaTime) {
        if (!this.isPlaying) {
            return;
        }

        this.currentTime += deltaTime * this.playbackSpeed;

        if (this.currentTime >= this.duration) {
            if (this.loopMode) {
                this.currentTime = 0;
            } else {
                this.currentTime = this.duration;
                this.pause();
            }
        }

        if (this.onTimeChange) {
            this.onTimeChange(this.currentTime);
        }
    }

    // Export to video
    async exportVideo(game, options = {}) {
        if (this.isExporting) {
            return { success: false, error: 'Already exporting' };
        }

        const opts = {
            duration: this.duration,
            quality: this.options.exportQuality,
            format: this.options.exportFormat,
            ...options,
        };

        this.isExporting = true;
        this.exportProgress = 0;

        try {
            // Create offscreen canvas for recording
            const canvas = game.renderer.domElement;
            const stream = canvas.captureStream(60);

            const mimeType = opts.format === 'mp4' ? 'video/mp4' : 'video/webm;codecs=vp9';
            const bitsPerSecond = this.getBitrate(opts.quality);

            this.mediaRecorder = new MediaRecorder(stream, { mimeType, bitsPerSecond });
            this.recordedChunks = [];

            this.mediaRecorder.ondataavailable = e => {
                if (e.data.size > 0) {
                    this.recordedChunks.push(e.data);
                }
            };

            return new Promise((resolve, reject) => {
                this.mediaRecorder.onstop = async () => {
                    const blob = new Blob(this.recordedChunks, { type: mimeType });
                    const url = URL.createObjectURL(blob);

                    this.isExporting = false;
                    this.exportProgress = 100;

                    if (this.onExportComplete) {
                        this.onExportComplete({ url, blob, duration: this.duration });
                    }

                    resolve({ success: true, url, blob, duration: this.duration });
                };

                this.mediaRecorder.onerror = e => {
                    this.isExporting = false;
                    reject({ success: false, error: e.error });
                };

                this.mediaRecorder.start(100); // Collect data every 100ms

                // Play through replay at high speed for recording
                const originalSpeed = this.playbackSpeed;
                this.playbackSpeed = opts.recordingSpeed || 1.0;
                this.setTime(0);
                this.play();

                // Stop after duration
                setTimeout(
                    () => {
                        this.pause();
                        this.playbackSpeed = originalSpeed;
                        this.mediaRecorder.stop();
                    },
                    (this.duration / (opts.recordingSpeed || 1.0)) * 1000 + 1000
                );
            });
        } catch (e) {
            this.isExporting = false;
            return { success: false, error: e.message };
        }
    }

    getBitrate(quality) {
        const bitrates = {
            low: 2_000_000,
            medium: 8_000_000,
            high: 20_000_000,
            ultra: 50_000_000,
        };
        return bitrates[quality] || bitrates.high;
    }

    // Save/load project
    saveProject() {
        return {
            version: 1,
            duration: this.duration,
            cameraKeyframes: this.cameraKeyframes.map(kf => ({
                time: kf.time,
                position: kf.position.toArray(),
                target: kf.target.toArray(),
                fov: kf.fov,
                roll: kf.roll,
            })),
            loopMode: this.loopMode,
            replayData: this.replayData
                ? {
                      frames: this.replayData.frames,
                      sessionData: this.replayData.sessionData,
                  }
                : null,
        };
    }

    loadProject(project) {
        if (project.cameraKeyframes) {
            this.cameraKeyframes = project.cameraKeyframes.map(kf => ({
                time: kf.time,
                position: new THREE.Vector3().fromArray(kf.position),
                target: new THREE.Vector3().fromArray(kf.target),
                fov: kf.fov,
                roll: kf.roll,
                interpolation: 'catmull-rom',
            }));
        }
        this.loopMode = project.loopMode || false;
        this.duration = project.duration || 0;
        this.rebuildCameraPath();
        if (this.onKeyframeChange) {
            this.onKeyframeChange(this.cameraKeyframes);
        }
    }

    // Get data for UI
    getUIState() {
        return {
            currentTime: this.currentTime,
            duration: this.duration,
            isPlaying: this.isPlaying,
            playbackSpeed: this.playbackSpeed,
            loopMode: this.loopMode,
            keyframes: this.cameraKeyframes.map((kf, i) => ({
                index: i,
                time: kf.time,
                formattedTime: this.formatTime(kf.time),
                isSelected: i === this.selectedKeyframe,
            })),
            exportProgress: this.exportProgress,
            isExporting: this.isExporting,
        };
    }

    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        const ms = Math.floor((seconds % 1) * 1000);
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
    }

    destroy() {
        if (this.mediaRecorder) {
            this.mediaRecorder.stop();
        }
    }
}
