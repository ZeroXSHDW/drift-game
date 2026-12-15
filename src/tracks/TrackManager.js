// Track Manager - Handles tracks, cones, and track-specific logic
import * as THREE from 'three';

export class TrackManager {
    constructor() {
        this.tracks = {};
        this.currentTrack = null;
        this.currentTrackId = 'drift_course_1';
        this.scene = null;
        this.physics = null;
        this.cones = [];
        this.trackMesh = null;
        this.checkpoints = [];
        this.currentCheckpoint = 0;
        this.lapStartTime = 0;
    }

    async init(scene, physics) {
        this.scene = scene;
        this.physics = physics;

        this.defineTracks();
        this.selectTrack(this.currentTrackId);
    }

    defineTracks() {
        this.tracks = {
            drift_course_1: {
                id: 'drift_course_1',
                name: 'Harbor Drift Course',
                description: 'Classic harbor layout with long sweepers and tight hairpins',
                difficulty: 'Medium',
                bestTime: null,
                layout: 'harbor',
                cones: this.generateHarborCones(),
                boundaries: this.generateHarborBoundaries(),
                startPosition: new THREE.Vector3(0, 1, 0),
                startRotation: new THREE.Euler(0, 0, 0),
                skyColor: 0x446688,
                fogColor: 0x446688,
                timeOfDay: 'day',
            },
            drift_course_2: {
                id: 'drift_course_2',
                name: 'Mountain Touge',
                description: 'Narrow mountain pass with elevation changes and blind corners',
                difficulty: 'Hard',
                bestTime: null,
                layout: 'mountain',
                cones: this.generateMountainCones(),
                boundaries: this.generateMountainBoundaries(),
                startPosition: new THREE.Vector3(-50, 1, -50),
                startRotation: new THREE.Euler(0, Math.PI / 4, 0),
                skyColor: 0x6688aa,
                fogColor: 0x6688aa,
                timeOfDay: 'dawn',
            },
            drift_course_3: {
                id: 'drift_course_3',
                name: 'Industrial Zone',
                description:
                    'Wide industrial streets perfect for high-speed entries and transitions',
                difficulty: 'Easy',
                bestTime: null,
                layout: 'industrial',
                cones: this.generateIndustrialCones(),
                boundaries: this.generateIndustrialBoundaries(),
                startPosition: new THREE.Vector3(0, 1, 50),
                startRotation: new THREE.Euler(0, Math.PI, 0),
                skyColor: 0x886644,
                fogColor: 0x886644,
                timeOfDay: 'sunset',
            },
            drift_course_4: {
                id: 'drift_course_4',
                name: 'Airport Runway',
                description: 'Massive open space for practicing figures-8 and long drifts',
                difficulty: 'Practice',
                bestTime: null,
                layout: 'airport',
                cones: this.generateAirportCones(),
                boundaries: this.generateAirportBoundaries(),
                startPosition: new THREE.Vector3(0, 1, 0),
                startRotation: new THREE.Euler(0, 0, 0),
                skyColor: 0x8888aa,
                fogColor: 0x8888aa,
                timeOfDay: 'day',
            },
            drift_course_5: {
                id: 'drift_course_5',
                name: 'City Night Circuit',
                description: 'Tight city streets under neon lights - technical and unforgiving',
                difficulty: 'Expert',
                bestTime: null,
                layout: 'city',
                cones: this.generateCityCones(),
                boundaries: this.generateCityBoundaries(),
                startPosition: new THREE.Vector3(20, 1, -20),
                startRotation: new THREE.Euler(0, -Math.PI / 2, 0),
                skyColor: 0x111133,
                fogColor: 0x111133,
                timeOfDay: 'night',
            },
            figure8: {
                id: 'figure8',
                name: 'Figure-8 Practice',
                description: 'Perfect symmetrical figure-8 for mastering transitions',
                difficulty: 'Practice',
                bestTime: null,
                layout: 'figure8',
                cones: this.generateFigure8Cones(),
                boundaries: this.generateFigure8Boundaries(),
                startPosition: new THREE.Vector3(0, 1, 30),
                startRotation: new THREE.Euler(0, Math.PI, 0),
                skyColor: 0x444466,
                fogColor: 0x444466,
                timeOfDay: 'day',
            },
            desert_canyon: {
                id: 'desert_canyon',
                name: 'Desert Canyon',
                description: 'Sweeping desert corners with red rock walls and dry lake beds',
                difficulty: 'Hard',
                bestTime: null,
                layout: 'desert',
                cones: this.generateDesertCones(),
                boundaries: this.generateDesertBoundaries(),
                startPosition: new THREE.Vector3(0, 1, 0),
                startRotation: new THREE.Euler(0, 0, 0),
                skyColor: 0xea8a44,
                fogColor: 0xea8a44,
                timeOfDay: 'sunset',
            },
            forest_run: {
                id: 'forest_run',
                name: 'Pine Forest Run',
                description: 'Tight technical track winding through dense pine forest',
                difficulty: 'Expert',
                bestTime: null,
                layout: 'forest',
                cones: this.generateForestCones(),
                boundaries: this.generateForestBoundaries(),
                startPosition: new THREE.Vector3(-30, 1, -30),
                startRotation: new THREE.Euler(0, Math.PI / 4, 0),
                skyColor: 0x2d4a2d,
                fogColor: 0x2d4a2d,
                timeOfDay: 'dawn',
            },
            coastal_cliffs: {
                id: 'coastal_cliffs',
                name: 'Coastal Cliffs',
                description: 'Ocean-side cliffs with blind crests and sweeping bends',
                difficulty: 'Medium',
                bestTime: null,
                layout: 'coastal',
                cones: this.generateCoastalCones(),
                boundaries: this.generateCoastalBoundaries(),
                startPosition: new THREE.Vector3(0, 1, 50),
                startRotation: new THREE.Euler(0, Math.PI, 0),
                skyColor: 0x4a8cc4,
                fogColor: 0x4a8cc4,
                timeOfDay: 'day',
            },
            nightclub: {
                id: 'nightclub',
                name: 'Neon Nightclub District',
                description: 'Tight urban circuit under neon signs and rain-slicked streets',
                difficulty: 'Expert',
                bestTime: null,
                layout: 'nightclub',
                cones: this.generateNightclubCones(),
                boundaries: this.generateNightclubBoundaries(),
                startPosition: new THREE.Vector3(20, 1, -20),
                startRotation: new THREE.Euler(0, -Math.PI / 2, 0),
                skyColor: 0x110022,
                fogColor: 0x110022,
                timeOfDay: 'night',
            },
            snow_mountain: {
                id: 'snow_mountain',
                name: 'Alpine Snow Drift',
                description: 'Snow-covered mountain pass with icy grip and frosty scenery',
                difficulty: 'Hard',
                bestTime: null,
                layout: 'snow',
                cones: this.generateSnowCones(),
                boundaries: this.generateSnowBoundaries(),
                startPosition: new THREE.Vector3(0, 1, 0),
                startRotation: new THREE.Euler(0, 0, 0),
                skyColor: 0x88aaff,
                fogColor: 0x88aaff,
                timeOfDay: 'day',
            },
            canyon_drift: {
                id: 'canyon_drift',
                name: 'Red Rock Canyon',
                description: 'Deep desert canyon with high-speed sweepers and elevation drops',
                difficulty: 'Medium',
                bestTime: null,
                layout: 'canyon',
                cones: this.generateCanyonCones(),
                boundaries: this.generateCanyonBoundaries(),
                startPosition: new THREE.Vector3(0, 1, 0),
                startRotation: new THREE.Euler(0, 0, 0),
                skyColor: 0xea8a44,
                fogColor: 0xea8a44,
                timeOfDay: 'sunset',
            },
            old_school: {
                id: 'old_school',
                name: 'Old School Touge',
                description: 'Classic 90s mountain touge - the spiritual home of drifting',
                difficulty: 'Expert',
                bestTime: null,
                layout: 'oldschool',
                cones: this.generateOldSchoolCones(),
                boundaries: this.generateOldSchoolBoundaries(),
                startPosition: new THREE.Vector3(-40, 1, -40),
                startRotation: new THREE.Euler(0, Math.PI / 4, 0),
                skyColor: 0x4a6a8a,
                fogColor: 0x4a6a8a,
                timeOfDay: 'dawn',
            },
        };

        // Generate racing lines for AI opponents
        this.generateAllRacingLines();
    }

    generateAllRacingLines() {
        const lineConfigs = {
            drift_course_1: [
                [0, 60],
                [25, 55],
                [50, 30],
                [55, 0],
                [50, -30],
                [25, -55],
                [0, -60],
                [-25, -55],
                [-50, -30],
                [-55, 0],
                [-50, 30],
                [-25, 55],
            ],
            drift_course_2: [],
            drift_course_3: [],
            drift_course_4: [],
            drift_course_5: [],
            figure8: [],
            desert_canyon: [],
            forest_run: [],
            coastal_cliffs: [],
            nightclub: [],
            snow_mountain: [
                [0, 65],
                [25, 60],
                [50, 35],
                [60, 0],
                [50, -35],
                [25, -60],
                [0, -65],
                [-25, -60],
                [-50, -35],
                [-60, 0],
                [-50, 35],
                [-25, 60],
            ],
            canyon_drift: [
                [0, 70],
                [30, 65],
                [55, 40],
                [65, 0],
                [55, -40],
                [30, -65],
                [0, -70],
                [-30, -65],
                [-55, -40],
                [-65, 0],
                [-55, 40],
                [-30, 65],
            ],
            old_school: [
                [-40, -35],
                [-20, -40],
                [0, -45],
                [20, -40],
                [40, -35],
                [45, -20],
                [45, 0],
                [45, 20],
                [40, 35],
                [20, 40],
                [0, 45],
                [-20, 40],
                [-40, 35],
                [-45, 20],
                [-45, 0],
                [-45, -20],
            ],
        };

        for (const [trackId, points] of Object.entries(lineConfigs)) {
            const track = this.tracks[trackId];
            if (!track) {
                continue;
            }

            const racingLine = [];
            if (points.length > 0) {
                points.forEach(([x, z]) => {
                    racingLine.push(new THREE.Vector3(x, 0.5, z));
                });
            } else {
                // Generate from cones - take apex cones as racing line
                const apexCones = (track.cones || []).filter(c => c.type === 'apex');
                if (apexCones.length > 0) {
                    apexCones.forEach(c => {
                        racingLine.push(c.position.clone());
                    });
                } else {
                    // Fallback: circle around start position
                    const start = track.startPosition;
                    for (let i = 0; i <= 16; i++) {
                        const t = (i / 16) * Math.PI * 2;
                        racingLine.push(
                            new THREE.Vector3(
                                start.x + Math.cos(t) * 40,
                                0.5,
                                start.z + Math.sin(t) * 40
                            )
                        );
                    }
                }
            }
            track.racingLine = racingLine;
        }
    }

    async createTrackMeshes() {
        // Create track meshes for each layout
        for (const [_id, track] of Object.entries(this.tracks)) {
            track.mesh = this.createTrackMesh(track.layout);
            track.mesh.visible = false;
        }
    }

    createAsphaltTexture(style = 'default') {
        if (!this._asphaltTextures) {
            this._asphaltTextures = {};
        }
        if (this._asphaltTextures[style]) {
            return this._asphaltTextures[style];
        }

        const S = 1024;
        const canvas = document.createElement('canvas');
        canvas.width = S;
        canvas.height = S;
        const ctx = canvas.getContext('2d');

        // Rich dark mineral-aggregate tarmac base
        const baseHex = style === 'snow' ? '#2b3341' : style === 'desert' ? '#292522' : '#1b1f28';
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, S, S);

        // Twin darkened rubbered-in racing grooves + subtle crown shading
        const grooveGrad = ctx.createLinearGradient(0, 0, S, 0);
        grooveGrad.addColorStop(0.0, 'rgba(255,255,255,0.04)');
        grooveGrad.addColorStop(0.14, 'rgba(0,0,0,0.06)');
        grooveGrad.addColorStop(0.28, 'rgba(0,0,0,0.26)');
        grooveGrad.addColorStop(0.5, 'rgba(0,0,0,0.14)');
        grooveGrad.addColorStop(0.72, 'rgba(0,0,0,0.26)');
        grooveGrad.addColorStop(0.86, 'rgba(0,0,0,0.06)');
        grooveGrad.addColorStop(1.0, 'rgba(255,255,255,0.04)');
        ctx.fillStyle = grooveGrad;
        ctx.fillRect(0, 0, S, S);

        // Subtle longitudinal tar-sealed asphalt seams & micro-cracks
        ctx.strokeStyle = 'rgba(8, 10, 14, 0.42)';
        ctx.lineWidth = 2.2;
        [268, 512, 758].forEach((seamX, idx) => {
            ctx.beginPath();
            ctx.moveTo(seamX, 0);
            for (let y = 64; y <= S; y += 64) {
                const wave = Math.sin(y * 0.025 + idx * 2.1) * 3.5;
                ctx.lineTo(seamX + wave, y);
            }
            ctx.stroke();
        });

        // Multi-scale mineral aggregate grain (basalt + subtle quartz glints)
        for (let i = 0; i < 18000; i++) {
            const x = Math.random() * S;
            const y = Math.random() * S;
            const isQuartz = i % 11 === 0;
            const lum = isQuartz
                ? 58 + ((Math.random() * 34) | 0)
                : 16 + ((Math.random() * 30) | 0);
            const sz = i % 5 === 0 ? 2.2 : 1.4;
            ctx.fillStyle = `rgba(${lum + 8},${lum + 10},${lum + 15},${isQuartz ? 0.3 : 0.44})`;
            ctx.fillRect(x, y, sz, sz);
        }

        // Crisp motorsport double shoulder lines
        const edgeColor = style === 'nightclub' ? '#00f0ff' : '#eef3fb';
        ctx.fillStyle = edgeColor;
        ctx.fillRect(42, 0, 18, S);
        ctx.fillRect(964, 0, 18, S);
        ctx.fillStyle = style === 'nightclub' ? 'rgba(0,240,255,0.35)' : 'rgba(238,243,251,0.35)';
        ctx.fillRect(66, 0, 4, S);
        ctx.fillRect(954, 0, 4, S);

        // Center touge dashed line + metallic retro-reflective cat's-eye road studs
        const isAmberCenter = style === 'mountain' || style === 'city' || style === 'oldschool';
        const dashColor = isAmberCenter ? '#f59e0b' : 'rgba(248,250,255,0.62)';
        for (let y = 44; y < S; y += 256) {
            ctx.fillStyle = dashColor;
            ctx.fillRect(504, y, 16, 136);

            // Cat's-eye road stud housing midway between dashes
            const studY = (y + 190) % S;
            ctx.fillStyle = '#3a4252';
            ctx.fillRect(502, studY - 7, 20, 14);
            ctx.fillStyle =
                style === 'nightclub' ? '#00f0ff' : isAmberCenter ? '#fbbf24' : '#ffffff';
            ctx.fillRect(506, studY - 4, 12, 8);
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 16;
        tex.needsUpdate = true;
        this._asphaltTextures[style] = tex;
        return tex;
    }

    buildRoadRibbon(group, rawPoints, options = {}) {
        const roadWidth = options.width || 16;
        const halfW = roadWidth * 0.5;
        const segments = options.segments || 280;
        const curbColor1 = options.curbColor1 !== undefined ? options.curbColor1 : 0xeef4ff;
        const curbColor2 = options.curbColor2 !== undefined ? options.curbColor2 : 0xe11d48;
        const style = options.style || 'default';

        // Flatten spline onto y = 0 plane so physics & tires stay 100% flush with the road ribbon
        const flatPts = rawPoints.map(p => new THREE.Vector3(p.x, 0, p.z));
        // Deduplicate trailing closing point if identical to first point in closed CatmullRomCurve3
        if (flatPts.length > 3 && flatPts[0].distanceTo(flatPts[flatPts.length - 1]) < 0.5) {
            flatPts.pop();
        }
        const curve = new THREE.CatmullRomCurve3(flatPts, true, 'centripetal', 0.5);
        const _totalLength = curve.getLength();

        const positions = new Float32Array((segments + 1) * 2 * 3);
        const normals = new Float32Array((segments + 1) * 2 * 3);
        const uvs = new Float32Array((segments + 1) * 2 * 2);
        const indices = [];

        const sampled = [];
        let distAcc = 0;
        let prevPt = curve.getPointAt(0);

        for (let i = 0; i <= segments; i++) {
            const u = (i % segments) / segments;
            const pt = curve.getPointAt(u);
            const tan = curve.getTangentAt(u).setY(0).normalize();
            const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

            if (i > 0) {
                distAcc += pt.distanceTo(prevPt);
            }
            prevPt = pt;

            if (i < segments) {
                sampled.push({ pt: pt.clone(), tan: tan.clone(), right: right.clone(), u });
            }

            const lx = pt.x - right.x * halfW;
            const lz = pt.z - right.z * halfW;
            const rx = pt.x + right.x * halfW;
            const rz = pt.z + right.z * halfW;

            const vBase = i * 2;
            positions[vBase * 3] = lx;
            positions[vBase * 3 + 1] = 0.035;
            positions[vBase * 3 + 2] = lz;

            positions[(vBase + 1) * 3] = rx;
            positions[(vBase + 1) * 3 + 1] = 0.035;
            positions[(vBase + 1) * 3 + 2] = rz;

            normals[vBase * 3 + 1] = 1;
            normals[(vBase + 1) * 3 + 1] = 1;

            const vCoord = distAcc / 14.0;
            uvs[vBase * 2] = 0;
            uvs[vBase * 2 + 1] = vCoord;
            uvs[(vBase + 1) * 2] = 1;
            uvs[(vBase + 1) * 2 + 1] = vCoord;

            if (i < segments) {
                const a = vBase;
                const b = vBase + 1;
                const c = vBase + 2;
                const d = vBase + 3;
                indices.push(a, b, c, b, d, c);
            }
        }

        const roadGeo = new THREE.BufferGeometry();
        roadGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        roadGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
        roadGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        roadGeo.setIndex(indices);

        const roadMat = new THREE.MeshStandardMaterial({
            map: this.createAsphaltTexture(style),
            color: 0xffffff,
            roughness: style === 'nightclub' || style === 'city' ? 0.52 : 0.78,
            metalness: style === 'nightclub' || style === 'city' ? 0.22 : 0.08,
            envMapIntensity: style === 'nightclub' || style === 'city' ? 1.15 : 0.65,
            side: THREE.DoubleSide,
        });
        const roadMesh = new THREE.Mesh(roadGeo, roadMat);
        roadMesh.receiveShadow = true;
        roadMesh.name = 'asphalt_ribbon';
        group.add(roadMesh);

        // Alternating raised rumble curbs along both edges in 1 batched BufferGeometry
        this.buildRumbleCurbs(group, sampled, halfW, curbColor1, curbColor2);

        // Start/Finish Gantry Arch & Checkered Grid at u = 0
        this.buildStartFinishGantry(group, sampled[0], roadWidth, style);

        // Mid-Circuit Sector 2 Drift Archway at u = 0.5 for sense-of-speed landmarking
        const midSample = sampled[Math.floor(sampled.length * 0.5)];
        if (midSample) {
            this.buildSectorArchway(group, midSample, roadWidth, style);
        }

        // Official Glowing Drift Clipping Zones + Tire-Wall Stacks & Braking Boards at high-curvature corners
        const clippingZones = this.buildClippingZones(group, sampled, halfW, style);

        // Outer Armco steel guardrails along high-curvature bends
        this.buildCornerGuardrails(group, sampled, halfW);

        // Cantilevered overhead motorsport circuit streetlamps along outer shoulder
        this.buildCircuitStreetlamps(group, sampled, halfW, style);

        return { curve, sampled, halfW, totalLength: distAcc, clippingZones };
    }

    buildRumbleCurbs(group, sampled, halfW, color1Hex, color2Hex) {
        const curbW = 0.9;
        const n = sampled.length;
        const positions = [];
        const colors = [];
        const normals = [];
        const c1 = new THREE.Color(color1Hex);
        const c2 = new THREE.Color(color2Hex);

        [-1, 1].forEach(side => {
            for (let i = 0; i < n; i++) {
                const curr = sampled[i];
                const next = sampled[(i + 1) % n];
                const col = Math.floor(i / 2) % 2 === 0 ? c1 : c2;

                const innerOff = halfW - 0.1;
                const outerOff = halfW + curbW;

                const p0x = curr.pt.x + curr.right.x * side * innerOff;
                const p0z = curr.pt.z + curr.right.z * side * innerOff;
                const p1x = curr.pt.x + curr.right.x * side * outerOff;
                const p1z = curr.pt.z + curr.right.z * side * outerOff;
                const p2x = next.pt.x + next.right.x * side * outerOff;
                const p2z = next.pt.z + next.right.z * side * outerOff;
                const p3x = next.pt.x + next.right.x * side * innerOff;
                const p3z = next.pt.z + next.right.z * side * innerOff;

                const y = 0.052;
                const tris =
                    side > 0
                        ? [
                              [p0x, y, p0z],
                              [p3x, y, p3z],
                              [p1x, y, p1z],
                              [p1x, y, p1z],
                              [p3x, y, p3z],
                              [p2x, y, p2z],
                          ]
                        : [
                              [p0x, y, p0z],
                              [p1x, y, p1z],
                              [p3x, y, p3z],
                              [p1x, y, p1z],
                              [p2x, y, p2z],
                              [p3x, y, p3z],
                          ];

                tris.forEach(v => {
                    positions.push(v[0], v[1], v[2]);
                    normals.push(0, 1, 0);
                    colors.push(col.r, col.g, col.b);
                });
            }
        });

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        const mat = new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.55,
            metalness: 0.1,
            side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.receiveShadow = true;
        group.add(mesh);
    }

    buildStartFinishGantry(group, startSample, roadWidth, style) {
        if (!startSample) {
            return;
        }
        const { pt, tan, _right } = startSample;
        const yaw = Math.atan2(tan.x, tan.z);

        const gantry = new THREE.Group();
        gantry.position.set(pt.x, 0, pt.z);
        gantry.rotation.y = yaw;

        // Painted checkered start/finish strip flush on asphalt
        const checkCanvas = document.createElement('canvas');
        checkCanvas.width = 256;
        checkCanvas.height = 64;
        const ctx = checkCanvas.getContext('2d');
        for (let r = 0; r < 2; r++) {
            for (let c = 0; c < 16; c++) {
                ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111318';
                ctx.fillRect(c * 16, r * 32, 16, 32);
            }
        }
        const checkTex = new THREE.CanvasTexture(checkCanvas);
        const startLine = new THREE.Mesh(
            new THREE.PlaneGeometry(roadWidth - 0.6, 2.2),
            new THREE.MeshBasicMaterial({ map: checkTex })
        );
        startLine.rotation.x = -Math.PI / 2;
        startLine.position.y = 0.056;
        gantry.add(startLine);

        // Twin steel truss pillars + overhead banner beam
        const trussMat = new THREE.MeshStandardMaterial({
            color: 0x1e2430,
            metalness: 0.8,
            roughness: 0.3,
        });
        const span = roadWidth + 3.2;
        [-1, 1].forEach(side => {
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 6.6, 0.65), trussMat);
            pillar.position.set(side * (span * 0.5), 3.3, 0);
            pillar.castShadow = true;
            gantry.add(pillar);
        });

        const bannerCanvas = document.createElement('canvas');
        bannerCanvas.width = 512;
        bannerCanvas.height = 96;
        const bctx = bannerCanvas.getContext('2d');
        bctx.fillStyle = '#0b0f19';
        bctx.fillRect(0, 0, 512, 96);
        bctx.strokeStyle = style === 'nightclub' ? '#00f0ff' : '#ff5500';
        bctx.lineWidth = 6;
        bctx.strokeRect(3, 3, 506, 90);
        bctx.fillStyle = '#ffffff';
        bctx.font = 'bold 36px system-ui, -apple-system, sans-serif';
        bctx.textAlign = 'center';
        bctx.textBaseline = 'middle';
        bctx.fillText('APEX DRIFT // START', 256, 50);
        const bannerTex = new THREE.CanvasTexture(bannerCanvas);

        const beam = new THREE.Mesh(
            new THREE.BoxGeometry(span + 0.8, 1.35, 0.8),
            new THREE.MeshStandardMaterial({
                map: bannerTex,
                emissive: style === 'nightclub' ? 0x003344 : 0x220c00,
                emissiveIntensity: 0.9,
                roughness: 0.3,
            })
        );
        beam.position.set(0, 6.2, 0);
        beam.castShadow = true;
        gantry.add(beam);

        // 5 glowing start-light pods on overhead gantry
        const podMat = new THREE.MeshStandardMaterial({
            color: 0x00ff88,
            emissive: 0x00ff66,
            emissiveIntensity: 2.5,
        });
        for (let p = -2; p <= 2; p++) {
            const pod = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), podMat);
            pod.position.set(p * 0.9, 5.35, 0.42);
            gantry.add(pod);
        }

        group.add(gantry);
    }

    buildSectorArchway(group, sample, roadWidth, _style) {
        const { pt, tan } = sample;
        const yaw = Math.atan2(tan.x, tan.z);
        const arch = new THREE.Group();
        arch.position.set(pt.x, 0, pt.z);
        arch.rotation.y = yaw;

        const frameMat = new THREE.MeshStandardMaterial({
            color: 0x181e29,
            metalness: 0.85,
            roughness: 0.28,
        });
        const span = roadWidth + 2.8;
        [-1, 1].forEach(side => {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.8, 0.55), frameMat);
            leg.position.set(side * span * 0.5, 2.9, 0);
            arch.add(leg);
        });

        const signCanvas = document.createElement('canvas');
        signCanvas.width = 512;
        signCanvas.height = 80;
        const ctx = signCanvas.getContext('2d');
        ctx.fillStyle = '#090d16';
        ctx.fillRect(0, 0, 512, 80);
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 5;
        ctx.strokeRect(3, 3, 506, 74);
        ctx.fillStyle = '#00e5ff';
        ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('CLIPPING SECTOR // FULL LOCK', 256, 41);

        const banner = new THREE.Mesh(
            new THREE.BoxGeometry(span + 0.6, 1.1, 0.65),
            new THREE.MeshStandardMaterial({
                map: new THREE.CanvasTexture(signCanvas),
                emissive: 0x002633,
                emissiveIntensity: 0.95,
                roughness: 0.3,
            })
        );
        banner.position.set(0, 5.5, 0);
        arch.add(banner);
        group.add(arch);
    }

    buildClippingZones(group, sampled, halfW, style) {
        const zones = [];
        const n = sampled.length;
        if (n < 20) {
            return zones;
        }

        // Detect top apex corners by signed curvature between consecutive tangents
        const step = Math.max(4, Math.floor(n / 40));
        let lastPlacedIdx = -999;
        const minGap = Math.floor(n / 7);

        for (let i = minGap; i < n - Math.floor(minGap * 0.5); i += 2) {
            if (i - lastPlacedIdx < minGap) {
                continue;
            }
            const prev = sampled[(i - step + n) % n];
            const curr = sampled[i];
            const next = sampled[(i + step) % n];
            const crossY = prev.tan.x * next.tan.z - prev.tan.z * next.tan.x;
            if (Math.abs(crossY) > 0.26) {
                lastPlacedIdx = i;
                // Place clipping box along outside or inside apex
                const side = crossY > 0 ? 1 : -1;
                const zoneCenter = curr.pt
                    .clone()
                    .addScaledVector(curr.right, side * (halfW - 2.1));
                const yaw = Math.atan2(curr.tan.x, curr.tan.z);

                const zoneMat = new THREE.MeshStandardMaterial({
                    color: style === 'nightclub' ? 0x00f0ff : 0xff6b00,
                    emissive: style === 'nightclub' ? 0x00d0ff : 0xff5500,
                    emissiveIntensity: 1.5,
                    transparent: true,
                    opacity: 0.46,
                    depthWrite: false,
                });
                const pad = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 9.5), zoneMat);
                pad.rotation.x = -Math.PI / 2;
                pad.rotation.z = -yaw;
                pad.position.set(zoneCenter.x, 0.06, zoneCenter.z);
                group.add(pad);

                // Glowing LED clipping pylon just outside the curb
                const pylonPos = curr.pt.clone().addScaledVector(curr.right, side * (halfW + 1.25));
                const pylon = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.11, 0.14, 1.65, 10),
                    new THREE.MeshStandardMaterial({
                        color: 0x00f0ff,
                        emissive: 0x00e5ff,
                        emissiveIntensity: 2.4,
                    })
                );
                pylon.position.set(pylonPos.x, 0.82, pylonPos.z);
                group.add(pylon);

                // Red-and-white painted motorsport tire-wall barrier stack outside the apex curb
                if (!this._tireWallRedMat) {
                    this._tireWallRedMat = new THREE.MeshStandardMaterial({
                        color: 0xdc2626,
                        roughness: 0.75,
                    });
                    this._tireWallWhiteMat = new THREE.MeshStandardMaterial({
                        color: 0xf1f5f9,
                        roughness: 0.75,
                    });
                    this._tireWallGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12);
                }
                for (let stackIdx = -1; stackIdx <= 1; stackIdx++) {
                    const stackBase = curr.pt
                        .clone()
                        .addScaledVector(curr.right, side * (halfW + 1.85))
                        .addScaledVector(curr.tan, stackIdx * 0.86);
                    for (let tier = 0; tier < 3; tier++) {
                        const tire = new THREE.Mesh(
                            this._tireWallGeo,
                            (stackIdx + tier + 2) % 2 === 0
                                ? this._tireWallRedMat
                                : this._tireWallWhiteMat
                        );
                        tire.position.set(stackBase.x, 0.15 + tier * 0.29, stackBase.z);
                        group.add(tire);
                    }
                }

                // 100m / 50m motorsport turn-in braking distance marker board upstream of corner
                const entrySample = sampled[(i - Math.min(10, Math.floor(minGap * 0.45)) + n) % n];
                if (entrySample) {
                    if (!this._brakeBoardMat) {
                        const bc = document.createElement('canvas');
                        bc.width = 128;
                        bc.height = 64;
                        const bctx = bc.getContext('2d');
                        bctx.fillStyle = '#059669';
                        bctx.fillRect(0, 0, 128, 64);
                        bctx.strokeStyle = '#ffffff';
                        bctx.lineWidth = 5;
                        bctx.strokeRect(3, 3, 122, 58);
                        bctx.fillStyle = '#ffffff';
                        bctx.font = 'bold 34px monospace';
                        bctx.textAlign = 'center';
                        bctx.textBaseline = 'middle';
                        bctx.fillText('100m', 64, 34);
                        this._brakeBoardMat = new THREE.MeshStandardMaterial({
                            map: new THREE.CanvasTexture(bc),
                            roughness: 0.4,
                        });
                    }
                    const boardPos = entrySample.pt
                        .clone()
                        .addScaledVector(entrySample.right, -side * (halfW + 1.6));
                    const board = new THREE.Mesh(
                        new THREE.BoxGeometry(1.25, 0.65, 0.08),
                        this._brakeBoardMat
                    );
                    board.position.set(boardPos.x, 0.95, boardPos.z);
                    board.lookAt(
                        entrySample.pt.x - entrySample.tan.x * 12,
                        0.95,
                        entrySample.pt.z - entrySample.tan.z * 12
                    );
                    group.add(board);
                }

                // Determine min drift angle based on corner sharpness
                const cornerAngle = Math.abs(crossY);
                const minAngle = THREE.MathUtils.lerp(
                    25,
                    45,
                    THREE.MathUtils.clamp((cornerAngle - 0.26) / 0.4, 0, 1)
                );

                zones.push({
                    id: `clip_${zones.length}`,
                    position: zoneCenter,
                    radius: 5.8,
                    minAngle: minAngle,
                    padMesh: pad,
                    pylonMesh: pylon,
                    baseColor: style === 'nightclub' ? 0x00f0ff : 0xff6b00,
                    cooldownUntil: 0,
                });
            }
        }
        return zones;
    }

    buildCornerGuardrails(group, sampled, halfW) {
        const n = sampled.length;
        const railMat = new THREE.MeshStandardMaterial({
            color: 0xb8c4d4,
            metalness: 0.82,
            roughness: 0.32,
        });
        const chevronCanvas = document.createElement('canvas');
        chevronCanvas.width = 128;
        chevronCanvas.height = 64;
        const ctx = chevronCanvas.getContext('2d');
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, 0, 128, 64);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(28, 8);
        ctx.lineTo(64, 8);
        ctx.lineTo(92, 32);
        ctx.lineTo(64, 56);
        ctx.lineTo(28, 56);
        ctx.lineTo(56, 32);
        ctx.closePath();
        ctx.fill();
        const chevronMat = new THREE.MeshStandardMaterial({
            map: new THREE.CanvasTexture(chevronCanvas),
            emissive: 0x332800,
            emissiveIntensity: 0.6,
            roughness: 0.4,
        });

        const postGeo = new THREE.BoxGeometry(0.16, 0.9, 0.16);
        const reflMat = new THREE.MeshStandardMaterial({
            color: 0xff2a3c,
            emissive: 0xff1e32,
            emissiveIntensity: 1.35,
            roughness: 0.3,
        });
        const reflGeo = new THREE.BoxGeometry(0.08, 0.12, 0.18);

        const step = 6;
        for (let i = 0; i < n; i += step) {
            const prev = sampled[(i - step + n) % n];
            const curr = sampled[i];
            const next = sampled[(i + step) % n];
            const crossY = prev.tan.x * next.tan.z - prev.tan.z * next.tan.x;
            if (Math.abs(crossY) > 0.2) {
                const outerSide = crossY > 0 ? -1 : 1;
                const railPos = curr.pt
                    .clone()
                    .addScaledVector(curr.right, outerSide * (halfW + 2.4));
                const nextPos = next.pt
                    .clone()
                    .addScaledVector(next.right, outerSide * (halfW + 2.4));
                const segLen = railPos.distanceTo(nextPos);
                const mid = railPos.clone().lerp(nextPos, 0.5);
                const yaw = Math.atan2(nextPos.x - railPos.x, nextPos.z - railPos.z);

                // Dual corrugated W-beam Armco horizontal rails (upper + lower)
                const railSpanGeo = new THREE.BoxGeometry(0.14, 0.21, segLen + 0.26);
                const upperBeam = new THREE.Mesh(railSpanGeo, railMat);
                upperBeam.position.set(mid.x, 0.73, mid.z);
                upperBeam.rotation.y = yaw;
                upperBeam.castShadow = true;
                group.add(upperBeam);

                const lowerBeam = new THREE.Mesh(railSpanGeo, railMat);
                lowerBeam.position.set(mid.x, 0.45, mid.z);
                lowerBeam.rotation.y = yaw;
                lowerBeam.castShadow = true;
                group.add(lowerBeam);

                // Grounded steel I-beam posts at start, midpoint, and end so no rail segment ever floats
                [railPos, mid, nextPos].forEach((p, pIdx) => {
                    const post = new THREE.Mesh(postGeo, railMat);
                    post.position.set(p.x, 0.45, p.z);
                    post.rotation.y = yaw;
                    post.castShadow = true;
                    group.add(post);

                    if (pIdx === 1) {
                        const cap = new THREE.Mesh(reflGeo, reflMat);
                        cap.position.set(p.x, 0.92, p.z);
                        cap.rotation.y = yaw;
                        group.add(cap);
                    }
                });

                if (i % (step * 2) === 0) {
                    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 0.08), chevronMat);
                    sign.position.set(railPos.x, 1.48, railPos.z);
                    sign.lookAt(curr.pt.x, 1.2, curr.pt.z);
                    group.add(sign);
                }
            }
        }
    }

    buildCircuitStreetlamps(group, sampled, halfW, style) {
        const n = sampled.length;
        if (n < 24) {
            return;
        }

        const poleMat = new THREE.MeshStandardMaterial({
            color: 0x262f3d,
            metalness: 0.82,
            roughness: 0.34,
        });
        const baseMat = new THREE.MeshStandardMaterial({
            color: 0x3b4250,
            roughness: 0.85,
            metalness: 0.1,
        });
        const bulbColor = style === 'nightclub' ? 0x00f0ff : style === 'city' ? 0xffb347 : 0xfff3d6;
        const bulbMat = new THREE.MeshStandardMaterial({
            color: bulbColor,
            emissive: bulbColor,
            emissiveIntensity: 2.3,
            roughness: 0.2,
        });

        const pedGeo = new THREE.BoxGeometry(0.46, 0.56, 0.46);
        const poleGeo = new THREE.CylinderGeometry(0.085, 0.135, 6.4, 8);
        const armGeo = new THREE.CylinderGeometry(0.065, 0.085, 2.5, 8);
        const headGeo = new THREE.BoxGeometry(0.42, 0.14, 0.82);
        const lensGeo = new THREE.PlaneGeometry(0.34, 0.68);

        const lampStep = Math.max(18, Math.floor(n / 14));
        for (let i = 8; i < n - 6; i += lampStep) {
            const curr = sampled[i];
            const side = Math.floor(i / lampStep) % 2 === 0 ? 1 : -1;
            const poleBase = curr.pt.clone().addScaledVector(curr.right, side * (halfW + 3.4));
            const inwardAngle = Math.atan2(-curr.right.x * side, -curr.right.z * side);

            const lamp = new THREE.Group();
            lamp.position.set(poleBase.x, 0, poleBase.z);
            lamp.rotation.y = inwardAngle;

            const ped = new THREE.Mesh(pedGeo, baseMat);
            ped.position.y = 0.28;
            lamp.add(ped);

            const pole = new THREE.Mesh(poleGeo, poleMat);
            pole.position.y = 3.45;
            pole.castShadow = true;
            lamp.add(pole);

            const arm = new THREE.Mesh(armGeo, poleMat);
            arm.position.set(0, 6.82, 1.05);
            arm.rotation.x = Math.PI * 0.39;
            lamp.add(arm);

            const head = new THREE.Mesh(headGeo, poleMat);
            head.position.set(0, 7.18, 2.15);
            lamp.add(head);

            const lens = new THREE.Mesh(lensGeo, bulbMat);
            lens.position.set(0, 7.1, 2.15);
            lens.rotation.x = Math.PI / 2;
            lamp.add(lens);

            group.add(lamp);
        }
    }

    isNearRoad(x, z, sampled, minDist) {
        if (!sampled || sampled.length === 0) {
            return false;
        }
        const minSq = minDist * minDist;
        for (let i = 0; i < sampled.length; i += 3) {
            const dx = x - sampled[i].pt.x;
            const dz = z - sampled[i].pt.z;
            if (dx * dx + dz * dz < minSq) {
                return true;
            }
        }
        return false;
    }

    /**
     * Get the nearest track ribbon sample to the given (x, z) position.
     * Uses a cached start index for performance (car moves continuously).
     * Returns {sample: THREE.Vector3, index: number, lateralOffset: number}
     * where lateralOffset is distance from the sample's road center (positive = right side).
     */
    getNearestTrackSample(x, z, cachedIndex = null) {
        const track = this.currentTrack;
        // Guard: need track and valid sampled points array
        if (!track || !Array.isArray(track.sampledPoints) || track.sampledPoints.length === 0) {
            return null;
        }

        // Use cached index as starting point if provided and valid
        let startIndex;
        if (cachedIndex !== null && typeof cachedIndex === 'number' && cachedIndex >= 0 && cachedIndex < track.sampledPoints.length) {
            startIndex = cachedIndex;
        } else {
            startIndex = 0;
        }

        // Search locally around cached index first (±60 samples)
        // then fall back to full scan
        const searchRadius = 60;
        // Store signed lateral offset: positive = right of center, negative = left of center
        const nearest = { sample: null, index: -1, lateralOffset: 0, distSq: Infinity };
        const n = track.sampledPoints.length;

        // Helper: safely compute lateral offset for a sampled point
        const computeLateralOffset = (s) => {
            if (!s || !s.pt || !s.right) return null;
            // Ensure right vector has valid components (not NaN/Infinity)
            const rx = Number.isFinite(s.right.x) ? s.right.x : 1;
            const rz = Number.isFinite(s.right.z) ? s.right.z : 0;
            const dx = x - s.pt.x;
            const dz = z - s.pt.z;
            return dx * rx + dz * rz;
        };

        // Determine search range
        let searchStart, searchEnd, step;
        if (startIndex >= 0) {
            searchStart = Math.max(0, startIndex - searchRadius);
            searchEnd = Math.min(n, startIndex + searchRadius + 1);
            step = 1;
        } else {
            searchStart = 0;
            searchEnd = n;
            step = 1;
        }

        for (let i = searchStart; i < searchEnd; i += step) {
            const s = track.sampledPoints[i];
            if (!s) continue;

            const lateralOffset = computeLateralOffset(s);
            if (lateralOffset === null) continue; // skip invalid samples

            const dx = x - s.pt.x;
            const dz = z - s.pt.z;
            const distSq = dx * dx + dz * dz;

            // Use absolute lateral offset for tie-breaking, but keep sign for final result
            const shouldUpdate = distSq < nearest.distSq || (distSq === nearest.distSq && Math.abs(lateralOffset) < Math.abs(nearest.lateralOffset));
            if (shouldUpdate) {
                nearest.sample = s;
                nearest.index = i;
                nearest.lateralOffset = lateralOffset;
                nearest.distSq = distSq;
            }
        }

        // If not found in local search, do a full scan (rare)
        if (nearest.index === -1) {
            for (let i = 0; i < n; i++) {
                const s = track.sampledPoints[i];
                if (!s) continue;

                const lateralOffset = computeLateralOffset(s);
                if (lateralOffset === null) continue; // skip invalid samples

                const dx = x - s.pt.x;
                const dz = z - s.pt.z;
                const distSq = dx * dx + dz * dz;

                const shouldUpdate = distSq < nearest.distSq || (distSq === nearest.distSq && Math.abs(lateralOffset) < Math.abs(nearest.lateralOffset));
                if (shouldUpdate) {
                    nearest.sample = s;
                    nearest.index = i;
                    nearest.lateralOffset = lateralOffset;
                    nearest.distSq = distSq;
                }
            }
        }

        // Only return if we actually found a valid sample
        if (!nearest.sample) return null;

        return nearest;
    }

    /**
     * Check if a position (x, z) is on the current track's ribbon.
     * @param {number} x - World x coordinate
     * @param {number} z - World z coordinate
     * @param {number} [margin=0] - Additional margin beyond roadHalfWidth (default 0).
     *   Positive margin checks "beyond the curb" (useful for off-track detection).
     * @returns {{onTrack: boolean, lateralDist: number, nearestSample: Object|null}}
     *   - onTrack: true if within roadHalfWidth + margin from the ribbon center
     *   - lateralDist: absolute lateral distance from ribbon center (negative = left/outside, positive = right/outside)
     *   - nearestSample: the closest ribbon sample, if found
     */
    isOnTrack(x, z, margin = 0) {
        const sample = this.getNearestTrackSample(x, z);
        if (!sample) {
            return { onTrack: false, lateralDist: Infinity, nearestSample: null };
        }

        // sample.lateralOffset is SIGNED: positive = right of center, negative = left of center
        // roadHalfWidth is how far the curb extends from center
        // total edge = roadHalfWidth + margin
        const totalEdge = (this.currentTrack?.roadHalfWidth || 8.0) + margin;
        const lateralDistAbs = Math.abs(sample.lateralOffset); // absolute distance from center

        const isWithin = lateralDistAbs <= totalEdge;

        // Return signed lateralDist: negative = inside (on track), positive = outside (off track)
        const lateralDist = sample.lateralOffset - totalEdge;

        return {
            onTrack: isWithin,
            lateralDist, // signed: negative = on track, positive = off track
            nearestSample: sample,
        };
    }

    alignTrackToRibbon(track, ribbon) {
        if (!track || !ribbon || !ribbon.sampled || !ribbon.sampled.length) {
            return;
        }
        track.curve = ribbon.curve;
        track.sampledPoints = ribbon.sampled;
        track.roadHalfWidth = ribbon.halfW;
        track.totalLength = ribbon.totalLength || 420;
        track.clippingZones = ribbon.clippingZones || [];

        // Align vehicle spawn & heading directly onto the Start/Finish straight!
        const s0 = ribbon.sampled[0];
        track.startPosition = new THREE.Vector3(s0.pt.x, 0.5, s0.pt.z);
        track.startRotation = new THREE.Euler(0, Math.atan2(s0.tan.x, s0.tan.z), 0);

        // Update AI racing line to follow the exact asphalt circuit!
        track.racingLine = [];
        const step = Math.max(1, Math.floor(ribbon.sampled.length / 36));
        for (let i = 0; i < ribbon.sampled.length; i += step) {
            const p = ribbon.sampled[i].pt;
            track.racingLine.push(new THREE.Vector3(p.x, 0.5, p.z));
        }

        // Pull any out-of-bounds cones onto clean apex/outside positions along the real road
        track.cones = [];
        const coneStep = Math.max(4, Math.floor(ribbon.sampled.length / 24));
        for (let i = coneStep; i < ribbon.sampled.length - 4; i += coneStep) {
            const s = ribbon.sampled[i];
            const side = (i / coneStep) % 2 === 0 ? 1 : -1;
            const cPos = s.pt.clone().addScaledVector(s.right, side * (ribbon.halfW - 1.35));
            cPos.y = 0;
            track.cones.push({
                position: cPos,
                type: i % (coneStep * 2) === 0 ? 'apex' : 'standard',
                points: i % (coneStep * 2) === 0 ? 200 : 100,
                driftZone: true,
                id: `${track.id}_cone_${i}`,
            });
        }
    }

    createTrackMesh(layout, trackObj = null) {
        const group = new THREE.Group();
        let ribbon = null;

        switch (layout) {
            case 'harbor':
                ribbon = this.createHarborTrack(group);
                break;
            case 'mountain':
                ribbon = this.createMountainTrack(group);
                break;
            case 'industrial':
                ribbon = this.createIndustrialTrack(group);
                break;
            case 'airport':
                ribbon = this.createAirportTrack(group);
                break;
            case 'city':
                ribbon = this.createCityTrack(group);
                break;
            case 'figure8':
                ribbon = this.createFigure8Track(group);
                break;
            case 'desert':
                ribbon = this.createDesertTrack(group);
                break;
            case 'forest':
                ribbon = this.createForestTrack(group);
                break;
            case 'coastal':
                ribbon = this.createCoastalTrack(group);
                break;
            case 'nightclub':
                ribbon = this.createNightclubTrack(group);
                break;
            case 'snow':
                ribbon = this.createSnowTrack(group);
                break;
            case 'canyon':
                ribbon = this.createCanyonTrack(group);
                break;
            case 'oldschool':
                ribbon = this.createOldSchoolTrack(group);
                break;
            default:
                ribbon = this.createHarborTrack(group);
                break;
        }

        if (trackObj && ribbon) {
            this.alignTrackToRibbon(trackObj, ribbon);
        }

        return group;
    }

    createHarborTrack(group) {
        const points = [
            new THREE.Vector3(0, 0, -75),
            new THREE.Vector3(58, 0, -75),
            new THREE.Vector3(92, 0, -35),
            new THREE.Vector3(82, 0, 28),
            new THREE.Vector3(36, 0, 44),
            new THREE.Vector3(18, 0, 12),
            new THREE.Vector3(-22, 0, 18),
            new THREE.Vector3(-48, 0, 66),
            new THREE.Vector3(-92, 0, 46),
            new THREE.Vector3(-88, 0, -28),
            new THREE.Vector3(-54, 0, -75),
        ];
        const ribbon = this.buildRoadRibbon(group, points, {
            width: 17,
            segments: 300,
            curbColor1: 0xf8fafc,
            curbColor2: 0xdc2626,
            style: 'harbor',
        });
        this._activeRibbonSampled = ribbon.sampled;
        this.addHarborDetails(group, ribbon.sampled);
        return ribbon;
    }

    createMountainTrack(group) {
        const points = [
            new THREE.Vector3(-65, 0, -60),
            new THREE.Vector3(10, 0, -78),
            new THREE.Vector3(75, 0, -52),
            new THREE.Vector3(88, 0, -5),
            new THREE.Vector3(42, 0, 14),
            new THREE.Vector3(76, 0, 56),
            new THREE.Vector3(24, 0, 86),
            new THREE.Vector3(-28, 0, 52),
            new THREE.Vector3(-76, 0, 74),
            new THREE.Vector3(-95, 0, 18),
            new THREE.Vector3(-44, 0, -14),
        ];
        const ribbon = this.buildRoadRibbon(group, points, {
            width: 15,
            segments: 320,
            curbColor1: 0xfef08a,
            curbColor2: 0x1e293b,
            style: 'mountain',
        });
        this.addMountainDetails(group, ribbon.sampled);
        return ribbon;
    }

    addMountainGradientData() {}

    createIndustrialTrack(group) {
        const outerPoints = [
            new THREE.Vector3(0, 0, -90),
            new THREE.Vector3(85, 0, -85),
            new THREE.Vector3(105, 0, -15),
            new THREE.Vector3(75, 0, 75),
            new THREE.Vector3(0, 0, 55),
            new THREE.Vector3(-75, 0, 80),
            new THREE.Vector3(-105, 0, 0),
            new THREE.Vector3(-82, 0, -85),
        ];
        const ribbon = this.buildRoadRibbon(group, outerPoints, {
            width: 19,
            segments: 280,
            curbColor1: 0xfacc15,
            curbColor2: 0x18181b,
            style: 'industrial',
        });
        this.addIndustrialDetails(group, ribbon.sampled);
        return ribbon;
    }

    createAirportTrack(group) {
        // Wide gymkhana oval + runway hairpins
        const points = [
            new THREE.Vector3(-42, 0, -110),
            new THREE.Vector3(-42, 0, 110),
            new THREE.Vector3(0, 0, 145),
            new THREE.Vector3(42, 0, 110),
            new THREE.Vector3(42, 0, -110),
            new THREE.Vector3(0, 0, -145),
        ];
        const ribbon = this.buildRoadRibbon(group, points, {
            width: 22,
            segments: 280,
            curbColor1: 0xffffff,
            curbColor2: 0x0284c7,
            style: 'airport',
        });
        this.addRunwayMarkings(group);
        this.addAirportDetails(group);
        return ribbon;
    }

    createCityTrack(group) {
        const points = [
            new THREE.Vector3(-75, 0, 75),
            new THREE.Vector3(75, 0, 75),
            new THREE.Vector3(75, 0, 22),
            new THREE.Vector3(24, 0, 22),
            new THREE.Vector3(24, 0, -22),
            new THREE.Vector3(75, 0, -22),
            new THREE.Vector3(75, 0, -75),
            new THREE.Vector3(-75, 0, -75),
            new THREE.Vector3(-75, 0, -22),
            new THREE.Vector3(-24, 0, -22),
            new THREE.Vector3(-24, 0, 22),
            new THREE.Vector3(-75, 0, 22),
        ];
        const ribbon = this.buildRoadRibbon(group, points, {
            width: 16,
            segments: 320,
            curbColor1: 0xf8fafc,
            curbColor2: 0xef4444,
            style: 'city',
        });
        this.addCityDetails(group, ribbon.sampled);
        return ribbon;
    }

    createFigure8Track(group) {
        const points = [];
        for (let i = 0; i < 40; i++) {
            const t = (i / 40) * Math.PI * 2;
            const x = 68 * Math.sin(t);
            const z = 44 * Math.sin(t * 2);
            points.push(new THREE.Vector3(x, 0, z));
        }
        return this.buildRoadRibbon(group, points, {
            width: 17,
            segments: 300,
            curbColor1: 0xfacc15,
            curbColor2: 0x111827,
            style: 'default',
        });
    }

    createDesertTrack(group) {
        const points = [];
        for (let i = 0; i < 30; i++) {
            const t = (i / 30) * Math.PI * 2;
            const radius = 72 + Math.sin(t * 3) * 24;
            points.push(new THREE.Vector3(Math.cos(t) * radius, 0, Math.sin(t) * radius));
        }
        const ribbon = this.buildRoadRibbon(group, points, {
            width: 17,
            segments: 280,
            curbColor1: 0xfdba74,
            curbColor2: 0x7c2d12,
            style: 'desert',
        });
        this.addDesertDetails(group, ribbon.sampled);
        return ribbon;
    }

    createForestTrack(group) {
        const points = [];
        for (let i = 0; i < 36; i++) {
            const t = (i / 36) * Math.PI * 2;
            const radius = 64 + Math.sin(t * 4) * 18;
            points.push(new THREE.Vector3(Math.cos(t) * radius, 0, Math.sin(t) * radius));
        }
        const ribbon = this.buildRoadRibbon(group, points, {
            width: 15,
            segments: 300,
            curbColor1: 0xd9f99d,
            curbColor2: 0x14532d,
            style: 'forest',
        });
        this.addForestDetails(group, ribbon.sampled);
        return ribbon;
    }

    createCoastalTrack(group) {
        const points = [
            new THREE.Vector3(-82, 0, 64),
            new THREE.Vector3(82, 0, 64),
            new THREE.Vector3(112, 0, 0),
            new THREE.Vector3(82, 0, -64),
            new THREE.Vector3(0, 0, -42),
            new THREE.Vector3(-82, 0, -64),
            new THREE.Vector3(-112, 0, 0),
        ];
        const ribbon = this.buildRoadRibbon(group, points, {
            width: 17,
            segments: 280,
            curbColor1: 0xffffff,
            curbColor2: 0x0284c7,
            style: 'coastal',
        });
        this.addCoastalDetails(group);
        return ribbon;
    }

    createNightclubTrack(group) {
        const points = [
            new THREE.Vector3(-72, 0, 72),
            new THREE.Vector3(72, 0, 72),
            new THREE.Vector3(72, 0, 14),
            new THREE.Vector3(32, 0, 14),
            new THREE.Vector3(32, 0, -32),
            new THREE.Vector3(72, 0, -32),
            new THREE.Vector3(72, 0, -72),
            new THREE.Vector3(-72, 0, -72),
            new THREE.Vector3(-72, 0, -14),
            new THREE.Vector3(-32, 0, -14),
            new THREE.Vector3(-32, 0, 38),
            new THREE.Vector3(-72, 0, 38),
        ];
        const ribbon = this.buildRoadRibbon(group, points, {
            width: 16.5,
            segments: 320,
            curbColor1: 0xf43f5e,
            curbColor2: 0x06b6d4,
            style: 'nightclub',
        });
        this.addNightclubDetails(group, ribbon.sampled);
        return ribbon;
    }

    createSnowTrack(group) {
        const points = [];
        for (let i = 0; i < 32; i++) {
            const t = (i / 32) * Math.PI * 2;
            const r = 74 + Math.sin(t * 3) * 20;
            points.push(new THREE.Vector3(Math.cos(t) * r, 0, Math.sin(t) * r));
        }
        const ribbon = this.buildRoadRibbon(group, points, {
            width: 17,
            segments: 280,
            curbColor1: 0xe0f2fe,
            curbColor2: 0x0284c7,
            style: 'snow',
        });
        this.addForestDetails(group, ribbon.sampled);
        return ribbon;
    }

    createCanyonTrack(group) {
        const points = [];
        for (let i = 0; i < 32; i++) {
            const t = (i / 32) * Math.PI * 2;
            const r = 78 + Math.cos(t * 2) * 24 + Math.sin(t * 4) * 12;
            points.push(new THREE.Vector3(Math.cos(t) * r, 0, Math.sin(t) * r));
        }
        const ribbon = this.buildRoadRibbon(group, points, {
            width: 17,
            segments: 300,
            curbColor1: 0xfb923c,
            curbColor2: 0x7c2d12,
            style: 'desert',
        });
        this.addDesertDetails(group, ribbon.sampled);
        return ribbon;
    }

    createOldSchoolTrack(group) {
        const points = [
            new THREE.Vector3(-68, 0, -56),
            new THREE.Vector3(0, 0, -76),
            new THREE.Vector3(68, 0, -56),
            new THREE.Vector3(52, 0, -8),
            new THREE.Vector3(82, 0, 38),
            new THREE.Vector3(28, 0, 76),
            new THREE.Vector3(-24, 0, 42),
            new THREE.Vector3(-76, 0, 68),
            new THREE.Vector3(-88, 0, 10),
        ];
        const ribbon = this.buildRoadRibbon(group, points, {
            width: 14.5,
            segments: 320,
            curbColor1: 0xfef08a,
            curbColor2: 0xdc2626,
            style: 'oldschool',
        });
        this.addMountainDetails(group, ribbon.sampled);
        return ribbon;
    }

    addDesertDetails(group, sampled = null) {
        for (let i = 0; i < 40; i++) {
            const angle = (i / 40) * Math.PI * 2 + i * 0.37;
            const dist = 115 + (i % 5) * 28;
            const x = Math.cos(angle) * dist;
            const z = Math.sin(angle) * dist;
            if (this.isNearRoad(x, z, sampled, 20)) {
                continue;
            }
            const rockGeo = new THREE.ConeGeometry(5 + (i % 6), 10 + (i % 10), 6);
            const rockMat = new THREE.MeshStandardMaterial({ color: 0x8b5a3c, roughness: 0.9 });
            const rock = new THREE.Mesh(rockGeo, rockMat);
            rock.position.set(x, 4, z);
            rock.rotation.y = i;
            rock.castShadow = true;
            group.add(rock);
        }
    }

    createCactus() {
        const group = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ color: 0x2d5a2d, roughness: 0.8 });
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 3, 6), mat);
        trunk.position.y = 1.5;
        trunk.castShadow = true;
        group.add(trunk);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 2, 6), mat);
        arm.position.set(0.6, 1.5, 0);
        arm.rotation.z = Math.PI / 4;
        arm.castShadow = true;
        group.add(arm);
        return group;
    }

    addForestDetails(group, sampled = null) {
        for (let i = 0; i < 110; i++) {
            const angle = (i / 110) * Math.PI * 2 + (i % 7) * 0.13;
            const dist = i % 3 === 0 ? 18 + (i % 18) : 102 + (i % 65);
            const x = Math.cos(angle) * dist;
            const z = Math.sin(angle) * dist;
            if (this.isNearRoad(x, z, sampled, 16)) {
                continue;
            }
            const tree = this.createPineTree();
            tree.position.set(x, 0, z);
            group.add(tree);
        }
    }

    createPineTree() {
        const group = new THREE.Group();
        const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.2, 0.3, 3, 6),
            new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.9 })
        );
        trunk.position.y = 1.5;
        trunk.castShadow = true;
        group.add(trunk);
        for (let tier = 0; tier < 4; tier++) {
            const leaves = new THREE.Mesh(
                new THREE.ConeGeometry(2 - tier * 0.4, 3, 8),
                new THREE.MeshStandardMaterial({ color: 0x1a3a1a, roughness: 0.8 })
            );
            leaves.position.y = 3 + tier * 2.2;
            leaves.castShadow = true;
            group.add(leaves);
        }
        return group;
    }

    addCoastalDetails(group) {
        // Water
        const waterGeo = new THREE.PlaneGeometry(600, 600);
        const waterMat = new THREE.MeshStandardMaterial({
            color: 0x004477,
            metalness: 0.8,
            roughness: 0.2,
            transparent: true,
            opacity: 0.8,
        });
        const water = new THREE.Mesh(waterGeo, waterMat);
        water.rotation.x = -Math.PI / 2;
        water.position.y = -2;
        group.add(water);

        // Cliffs
        for (let i = 0; i < 12; i++) {
            const angle = (i / 12) * Math.PI * 2;
            const cliffGeo = new THREE.BoxGeometry(30, 20, 5);
            const cliffMat = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.8 });
            const cliff = new THREE.Mesh(cliffGeo, cliffMat);
            cliff.position.set(Math.cos(angle) * 130, 10, Math.sin(angle) * 130);
            cliff.rotation.y = angle;
            cliff.castShadow = true;
            cliff.receiveShadow = true;
            group.add(cliff);
        }
    }

    addNightclubDetails(group, sampled = null) {
        for (let i = 0; i < 28; i++) {
            const angle = (i / 28) * Math.PI * 2;
            const dist = i % 4 === 0 ? 0 : 108 + (i % 4) * 24;
            const x = dist === 0 ? 0 : Math.cos(angle) * dist;
            const z = dist === 0 ? 0 : Math.sin(angle) * dist;
            if (this.isNearRoad(x, z, sampled, 22)) {
                continue;
            }

            const w = 14 + (i % 4) * 5;
            const h = 20 + (i % 6) * 9;
            const d = 14 + ((i + 2) % 4) * 5;
            const hue = (i * 0.14) % 1.0;
            const bMat = new THREE.MeshStandardMaterial({
                color: new THREE.Color().setHSL(hue, 0.55, 0.12),
                roughness: 0.35,
                metalness: 0.65,
            });
            const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
            building.position.set(x, h * 0.5, z);
            building.castShadow = true;
            group.add(building);

            const signMat = new THREE.MeshStandardMaterial({
                color: new THREE.Color().setHSL(hue, 1, 0.55),
                emissive: new THREE.Color().setHSL(hue, 1, 0.5),
                emissiveIntensity: 2.6,
            });
            const sign = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 2.4, d + 0.3), signMat);
            sign.position.set(x, h - 3, z);
            group.add(sign);
        }
    }

    createNeonStreetLight() {
        const group = new THREE.Group();
        const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.1, 7, 6),
            new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8 })
        );
        pole.position.y = 3.5;
        group.add(pole);

        const tube = new THREE.Mesh(
            new THREE.BoxGeometry(0.12, 0.12, 3.2),
            new THREE.MeshStandardMaterial({
                color: 0x00ffff,
                emissive: 0x00ffff,
                emissiveIntensity: 2.5,
            })
        );
        tube.position.y = 7;
        group.add(tube);
        return group;
    }

    addCurbs(group, curve, color1, color2) {
        // Inner and outer curbs
        for (let side = -1; side <= 1; side += 2) {
            const curbPoints = [];
            for (let i = 0; i <= 200; i++) {
                const t = i / 200;
                const pos = curve.getPoint(t);
                const tangent = curve.getTangent(t);
                const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
                const offset = normal.clone().multiplyScalar(12.5 * side);
                curbPoints.push(pos.clone().add(offset));
            }

            const curbCurve = new THREE.CatmullRomCurve3(curbPoints, true);
            const curbGeo = new THREE.TubeGeometry(curbCurve, 200, 0.3, 4, true);
            const curbMat = new THREE.MeshStandardMaterial({
                color: side === 1 ? color1 : color2,
                emissive: side === 1 ? color1 : color2,
                emissiveIntensity: 0.3,
            });
            const curb = new THREE.Mesh(curbGeo, curbMat);
            curb.position.y = 0.1;
            group.add(curb);
        }
    }

    addHarborDetails(group, sampled = null) {
        // Deep reflective harbor basin outside the dockyard pier
        const waterGeo = new THREE.PlaneGeometry(900, 350);
        const waterMat = new THREE.MeshStandardMaterial({
            color: 0x07233b,
            metalness: 0.92,
            roughness: 0.14,
        });
        const water = new THREE.Mesh(waterGeo, waterMat);
        water.rotation.x = -Math.PI / 2;
        water.position.set(0, -0.01, -295);
        group.add(water);

        // Stacked corrugated shipping container yards placed cleanly outside the drift ribbon
        const containerTex = this.getContainerTexture();
        const containerPalette = [0xc2410c, 0x0369a1, 0x15803d, 0xb91c1c, 0xd97706, 0x334155];
        const containerGeo = new THREE.BoxGeometry(2.6, 2.7, 12.2);
        const stacks = [
            [-128, -45, 0],
            [-128, -20, 0],
            [-128, 5, 0],
            [-128, 30, 0],
            [126, -45, 0],
            [126, -15, 0],
            [126, 18, 0],
            [126, 48, 0],
            [-35, -112, Math.PI / 2],
            [0, -112, Math.PI / 2],
            [35, -112, Math.PI / 2],
            [0, 82, Math.PI / 2],
            [38, 88, Math.PI / 2],
            [-18, -25, 0.35],
        ];
        stacks.forEach(([sx, sz, rot], idx) => {
            if (this.isNearRoad(sx, sz, sampled, 18)) {
                return;
            }
            const levels = 1 + (idx % 3);
            for (let lv = 0; lv < levels; lv++) {
                const cMat = new THREE.MeshStandardMaterial({
                    color: containerPalette[(idx + lv) % containerPalette.length],
                    map: containerTex,
                    roughness: 0.56,
                    metalness: 0.38,
                });
                const box = new THREE.Mesh(containerGeo, cMat);
                box.position.set(sx, 1.35 + lv * 2.72, sz);
                box.rotation.y = rot;
                box.castShadow = true;
                box.receiveShadow = true;
                group.add(box);
            }
        });

        // Iconic illuminated yellow port gantry cranes along the waterfront
        [-80, 0, 80].forEach(cx => {
            const crane = this.createCrane();
            crane.position.set(cx, 0, -124);
            group.add(crane);
        });
    }

    getContainerTexture() {
        if (this._containerTexture) {
            return this._containerTexture;
        }
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        // Neutral mid-light grey base so material.color multiplies cleanly into rich container hues
        ctx.fillStyle = '#d4dae3';
        ctx.fillRect(0, 0, 512, 256);

        // Vertical corrugated steel ribs
        for (let x = 16; x < 496; x += 12) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
            ctx.fillRect(x, 14, 4, 228);
            ctx.fillStyle = 'rgba(15, 20, 30, 0.34)';
            ctx.fillRect(x + 4, 14, 5, 228);
        }

        // Heavy corner casting frame rails & locking bars
        ctx.strokeStyle = 'rgba(25, 30, 40, 0.55)';
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, 502, 246);

        // Crisp logistics stencil lettering
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.font = '900 34px system-ui, -apple-system, sans-serif';
        ctx.fillText('APEX CARGO', 42, 92);
        ctx.font = '700 18px ui-monospace, monospace';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fillText('APXU 482910-4  //  45G1  MAX GROSS 32,500 KG', 44, 124);

        const tex = new THREE.CanvasTexture(canvas);
        tex.anisotropy = 8;
        tex.needsUpdate = true;
        this._containerTexture = tex;
        return tex;
    }

    createCrane() {
        const group = new THREE.Group();
        const yellowMat = new THREE.MeshStandardMaterial({
            color: 0xf5b800,
            roughness: 0.44,
            metalness: 0.45,
        });
        const darkSteelMat = new THREE.MeshStandardMaterial({
            color: 0x1e2532,
            roughness: 0.5,
            metalness: 0.72,
        });
        const cabinGlassMat = new THREE.MeshStandardMaterial({
            color: 0x8ad8ff,
            emissive: 0x164e63,
            emissiveIntensity: 0.75,
            roughness: 0.15,
            metalness: 0.85,
        });

        // 4 splayed portal gantry legs straddling the dockside apron
        const legGeo = new THREE.BoxGeometry(1.35, 44, 1.35);
        [
            [-5.2, -6.5],
            [5.2, -6.5],
            [-5.2, 6.5],
            [5.2, 6.5],
        ].forEach(([lx, lz]) => {
            const leg = new THREE.Mesh(legGeo, yellowMat);
            leg.position.set(lx, 22, lz);
            leg.rotation.z = lx > 0 ? 0.045 : -0.045;
            leg.castShadow = true;
            group.add(leg);
        });

        // Lower & mid portal tie-beams + diagonal X-braces
        [14, 29, 43.5].forEach(by => {
            const crossBeam = new THREE.Mesh(
                new THREE.BoxGeometry(11.4, 1.2, 14.2),
                by === 43.5 ? yellowMat : darkSteelMat
            );
            crossBeam.position.y = by;
            group.add(crossBeam);
        });

        // Upper machinery house & glass operator cab
        const house = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.6, 11.5), darkSteelMat);
        house.position.set(0, 46.5, -2);
        group.add(house);

        const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 3.2), cabinGlassMat);
        cab.position.set(0, 42.0, 9.5);
        group.add(cab);

        // Twin A-frame apex mast + red aviation beacon
        [-3.6, 3.6].forEach(ax => {
            const mast = new THREE.Mesh(new THREE.BoxGeometry(1.0, 15, 1.0), yellowMat);
            mast.position.set(ax, 51, 0);
            group.add(mast);
        });
        const apexBar = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.0, 1.2), yellowMat);
        apexBar.position.set(0, 58.2, 0);
        group.add(apexBar);

        const beacon = new THREE.Mesh(
            new THREE.SphereGeometry(0.45, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0xff2a3c })
        );
        beacon.position.set(0, 59.1, 0);
        group.add(beacon);

        // Twin horizontal waterside boom girders + rear counterweight deck
        [-2.8, 2.8].forEach(bx => {
            const boom = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.4, 84), yellowMat);
            boom.position.set(bx, 44.6, 14);
            boom.castShadow = true;
            group.add(boom);

            // Forestay suspension tension cable from apex to forward boom tip
            const cable = new THREE.Mesh(
                new THREE.CylinderGeometry(0.09, 0.09, 52, 6),
                darkSteelMat
            );
            cable.position.set(bx, 51.4, 26);
            cable.rotation.x = Math.PI * 0.42;
            group.add(cable);
        });

        const cw = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.6, 9.5), darkSteelMat);
        cw.position.set(0, 45.2, -24);
        group.add(cw);

        // Trolley + suspended container spreader block
        const spreader = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 12.2), yellowMat);
        spreader.position.set(0, 24, 32);
        group.add(spreader);
        [-4.5, 4.5].forEach(hz => {
            const hoist = new THREE.Mesh(
                new THREE.CylinderGeometry(0.06, 0.06, 20, 6),
                darkSteelMat
            );
            hoist.position.set(0, 34.3, 32 + hz);
            group.add(hoist);
        });

        return group;
    }

    addMountainDetails(group, sampled = null) {
        for (let i = 0; i < 95; i++) {
            const angle = (i / 95) * Math.PI * 2 + (i % 5) * 0.2;
            const dist = i % 4 === 0 ? 15 + (i % 16) : 112 + (i % 60);
            const x = Math.cos(angle) * dist;
            const z = Math.sin(angle) * dist;
            if (this.isNearRoad(x, z, sampled, 17)) {
                continue;
            }
            const tree = this.createTree();
            tree.position.set(x, 0, z);
            group.add(tree);
        }
    }

    createTree() {
        const group = new THREE.Group();

        const trunkGeo = new THREE.CylinderGeometry(0.3, 0.5, 4, 6);
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x442211, roughness: 0.9 });
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 2;
        trunk.castShadow = true;
        group.add(trunk);

        const leavesGeo = new THREE.ConeGeometry(2, 5, 8);
        const leavesMat = new THREE.MeshStandardMaterial({ color: 0x225522, roughness: 0.8 });
        const leaves = new THREE.Mesh(leavesGeo, leavesMat);
        leaves.position.y = 5.5;
        leaves.castShadow = true;
        group.add(leaves);

        return group;
    }

    addIndustrialDetails(group) {
        // Warehouses
        for (let i = 0; i < 8; i++) {
            const whGeo = new THREE.BoxGeometry(40, 15, 60);
            const whMat = new THREE.MeshStandardMaterial({
                color: 0x444455,
                roughness: 0.7,
            });
            const wh = new THREE.Mesh(whGeo, whMat);
            wh.position.set(i % 2 === 0 ? -120 : 120, 7.5, (i % 4) * 60 - 90);
            wh.castShadow = true;
            wh.receiveShadow = true;
            group.add(wh);

            // Loading docks
            const dockGeo = new THREE.BoxGeometry(20, 3, 5);
            const dockMat = new THREE.MeshStandardMaterial({ color: 0x333344 });
            const dock = new THREE.Mesh(dockGeo, dockMat);
            dock.position.copy(wh.position);
            dock.position.z += 32.5;
            dock.position.y = 1.5;
            group.add(dock);
        }

        // Pipes and tanks
        for (let i = 0; i < 10; i++) {
            const tankGeo = new THREE.CylinderGeometry(3, 3, 15, 12);
            const tankMat = new THREE.MeshStandardMaterial({
                color: 0x666677,
                metalness: 0.8,
                roughness: 0.2,
            });
            const tank = new THREE.Mesh(tankGeo, tankMat);
            tank.position.set(
                (Math.random() - 0.5) * 150 + (Math.random() > 0.5 ? 100 : -100),
                7.5,
                (Math.random() - 0.5) * 150
            );
            tank.castShadow = true;
            group.add(tank);
        }
    }

    addCityDetails(group, sampled = null) {
        for (let i = 0; i < 28; i++) {
            const angle = (i / 28) * Math.PI * 2;
            const dist = 115 + (i % 4) * 22;
            const x = Math.cos(angle) * dist;
            const z = Math.sin(angle) * dist;
            if (this.isNearRoad(x, z, sampled, 22)) {
                continue;
            }

            const w = 16 + (i % 4) * 5;
            const h = 24 + (i % 6) * 10;
            const d = 16 + ((i + 1) % 4) * 5;
            const bMat = new THREE.MeshStandardMaterial({
                color: new THREE.Color().setHSL(0.6, 0.16, 0.14 + (i % 3) * 0.04),
                roughness: 0.5,
                metalness: 0.4,
            });
            const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
            building.position.set(x, h * 0.5, z);
            building.castShadow = true;
            group.add(building);

            const winBand = new THREE.Mesh(
                new THREE.BoxGeometry(w + 0.25, 1.5, d + 0.25),
                new THREE.MeshStandardMaterial({
                    color: 0xffe08a,
                    emissive: 0xffb74d,
                    emissiveIntensity: 1.5,
                })
            );
            winBand.position.set(x, h * 0.65, z);
            group.add(winBand);
        }
    }

    createStreetLight() {
        const group = new THREE.Group();
        const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.1, 0.15, 8, 6),
            new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8 })
        );
        pole.position.y = 4;
        group.add(pole);

        const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.28, 8, 8),
            new THREE.MeshStandardMaterial({
                color: 0xffee88,
                emissive: 0xffcc44,
                emissiveIntensity: 2.2,
            })
        );
        bulb.position.y = 8;
        group.add(bulb);
        return group;
    }

    addAirportDetails(group) {
        // Terminal
        const termGeo = new THREE.BoxGeometry(100, 15, 50);
        const termMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.3,
            metalness: 0.5,
        });
        const terminal = new THREE.Mesh(termGeo, termMat);
        terminal.position.set(0, 7.5, 180);
        terminal.castShadow = true;
        group.add(terminal);

        // Control tower
        const towerGeo = new THREE.CylinderGeometry(2, 4, 40, 8);
        const towerMat = new THREE.MeshStandardMaterial({ color: 0xcccccc });
        const tower = new THREE.Mesh(towerGeo, towerMat);
        tower.position.set(-60, 20, 180);
        tower.castShadow = true;
        group.add(tower);

        const cabGeo = new THREE.BoxGeometry(8, 4, 8);
        const cab = new THREE.Mesh(
            cabGeo,
            new THREE.MeshStandardMaterial({ color: 0x8888ff, transparent: true, opacity: 0.5 })
        );
        cab.position.set(-60, 42, 180);
        group.add(cab);
    }

    addRunwayMarkings(group) {
        const markMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });

        // Center line
        for (let i = -180; i <= 180; i += 30) {
            const markGeo = new THREE.PlaneGeometry(1, 15);
            const mark = new THREE.Mesh(markGeo, markMat);
            mark.rotation.x = -Math.PI / 2;
            mark.position.set(0, 0.05, i);
            group.add(mark);
        }

        // Threshold markings
        const threshGeo = new THREE.PlaneGeometry(60, 2);
        const thresh1 = new THREE.Mesh(threshGeo, markMat);
        thresh1.rotation.x = -Math.PI / 2;
        thresh1.position.set(0, 0.05, -190);
        group.add(thresh1);

        const thresh2 = new THREE.Mesh(threshGeo, markMat);
        thresh2.rotation.x = -Math.PI / 2;
        thresh2.position.set(0, 0.05, 190);
        group.add(thresh2);
    }

    addTrackLighting(group, _type) {
        // Ambient track lighting
        const light = new THREE.HemisphereLight(0xffffff, 0x444466, 0.5);
        group.add(light);
    }

    // Cone generation for each track
    generateHarborCones() {
        const cones = [];
        // Layout cones for harbor drift course
        const positions = [
            // First sweeping corner
            ...this.createConeLine(new THREE.Vector3(-50, 0, 40), new THREE.Vector3(-20, 0, 55), 8),
            ...this.createConeLine(new THREE.Vector3(-20, 0, 55), new THREE.Vector3(20, 0, 55), 6),
            // Second corner
            ...this.createConeLine(new THREE.Vector3(40, 0, 30), new THREE.Vector3(55, 0, 0), 8),
            // Back straight chicanes
            ...this.createChicane(new THREE.Vector3(0, 0, -20), 15),
            // Third corner
            ...this.createConeLine(new THREE.Vector3(-40, 0, -30), new THREE.Vector3(-55, 0, 0), 8),
            // Hairpin
            ...this.createHairpin(new THREE.Vector3(0, 0, -50), 12),
            // Transition
            ...this.createConeLine(
                new THREE.Vector3(-20, 0, -40),
                new THREE.Vector3(-40, 0, -20),
                5
            ),
        ];

        positions.forEach((pos, i) => {
            cones.push({
                position: pos,
                type: 'standard',
                points: 100,
                driftZone: true,
                id: `cone_${i}`,
            });
        });

        return cones;
    }

    generateSampledPoints(cones) {
        // Generate ribbon sampled points from track cones
        // Each point has: pt (position), tan (tangent), right (right vector), u (progress)
        const sampledPoints = [];
        if (!cones || cones.length < 3) {
            return sampledPoints;
        }

        // Sort cones by their general order along the track
        // Cones are already roughly in order from the generation methods

        // Calculate total track length and normalize cone positions
        let totalLength = 0;
        const conePoses = cones.map(c => c.position.clone());

        for (let i = 1; i < conePoses.length; i++) {
            const dx = conePoses[i].x - conePoses[i - 1].x;
            const dz = conePoses[i].z - conePoses[i - 1].z;
            totalLength += Math.sqrt(dx * dx + dz * dz);
        }

        // Determine number of samples based on track length
        const numSamples = Math.max(20, Math.floor(totalLength / 10));

        // Generate evenly spaced samples along the center line
        for (let i = 0; i < numSamples; i++) {
            const t = i / (numSamples - 1); // 0 to 1

            // Find the segment this point falls on
            let remaining = t * totalLength;
            let segmentIdx = 0;
            let segmentLen = 0;

            for (let j = 1; j < conePoses.length; j++) {
                const dx = conePoses[j].x - conePoses[j - 1].x;
                const dz = conePoses[j].z - conePoses[j - 1].z;
                segmentLen = Math.sqrt(dx * dx + dz * dz);
                if (remaining <= segmentLen) {
                    segmentIdx = j - 1;
                    break;
                }
                remaining -= segmentLen;
            }

            // Interpolate within the segment
            const prevPos = conePoses[segmentIdx];
            const nextPos = conePoses[segmentIdx + 1] || prevPos;
            const segmentTotal = segmentLen || 0.1;
            const segmentT = remaining / Math.max(segmentTotal, 0.1);

            const pt = new THREE.Vector3()
                .copy(prevPos)
                .lerp(nextPos, segmentT);

            // Calculate tangent (direction) from segment
            const tan = new THREE.Vector3()
                .copy(nextPos)
                .sub(prevPos)
                .normalize();

            // Calculate right vector (perpendicular to tangent in XZ plane)
            // Use a safe 90-degree rotation: (x, z) -> (-z, x)
            let right = new THREE.Vector3(-tan.z, 0, tan.x);
            // If the tangent is near-zero, use a fallback right vector
            if (tan.lengthSq() < 0.0001) {
                right = new THREE.Vector3(1, 0, 0); // Default: X axis
            } else {
                right.normalize();
            }

            // Progress along track
            const u = t;

            sampledPoints.push({ pt, tan, right, u });
        }

        return sampledPoints;
    }

    generateMountainCones() {
        const cones = [];
        // Mountain touge cones - tighter, more technical
        for (let i = 0; i < 15; i++) {
            const t = (i / 15) * Math.PI * 2;
            const radius = 35 + Math.sin(i * 0.5) * 10;
            const x = Math.cos(t) * radius;
            const z = Math.sin(t) * radius;
            const y = Math.sin(t * 2) * 5 + Math.cos(t) * 3;

            cones.push({
                position: new THREE.Vector3(
                    x + (Math.random() - 0.5) * 4,
                    y,
                    z + (Math.random() - 0.5) * 4
                ),
                type: 'standard',
                points: 150,
                driftZone: true,
                id: `cone_mtn_${i}`,
            });

            // Inside cones
            cones.push({
                position: new THREE.Vector3(x * 0.6, y, z * 0.6),
                type: 'apex',
                points: 200,
                driftZone: true,
                id: `apex_mtn_${i}`,
            });
        }
        return cones;
    }

    generateIndustrialCones() {
        const cones = [];
        // Wide industrial - high speed entries
        // Outer loop
        for (let i = 0; i < 20; i++) {
            const angle = (i / 20) * Math.PI * 2;
            const r = 70;
            cones.push({
                position: new THREE.Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r),
                type: 'standard',
                points: 100,
                driftZone: true,
                id: `ind_outer_${i}`,
            });
        }

        // Inner loop
        for (let i = 0; i < 16; i++) {
            const angle = (i / 16) * Math.PI * 2;
            const r = 35;
            cones.push({
                position: new THREE.Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r),
                type: 'apex',
                points: 150,
                driftZone: true,
                id: `ind_inner_${i}`,
            });
        }

        // Cross connectors
        const crossPoints = [
            new THREE.Vector3(-50, 0, 0),
            new THREE.Vector3(50, 0, 0),
            new THREE.Vector3(0, 0, -50),
            new THREE.Vector3(0, 0, 50),
        ];
        crossPoints.forEach((p, i) => {
            cones.push({
                position: p,
                type: 'transition',
                points: 200,
                driftZone: true,
                id: `ind_cross_${i}`,
            });
        });

        return cones;
    }

    generateAirportCones() {
        const cones = [];
        // Figure-8 on runway
        for (let i = 0; i < 30; i++) {
            const t = (i / 30) * Math.PI * 4;
            const x = 25 * Math.sin(t);
            const z = 100 * Math.sin(t / 2);

            cones.push({
                position: new THREE.Vector3(x - 15, 0, z),
                type: 'standard',
                points: 100,
                driftZone: true,
                id: `apt_l_${i}`,
            });
            cones.push({
                position: new THREE.Vector3(x + 15, 0, z),
                type: 'standard',
                points: 100,
                driftZone: true,
                id: `apt_r_${i}`,
            });
        }

        // Long drift sections
        for (let z = -150; z <= 150; z += 30) {
            cones.push({
                position: new THREE.Vector3(-30, 0, z),
                type: 'standard',
                points: 80,
                driftZone: true,
                id: `apt_ls_${z}`,
            });
            cones.push({
                position: new THREE.Vector3(30, 0, z),
                type: 'standard',
                points: 80,
                driftZone: true,
                id: `apt_rs_${z}`,
            });
        }

        return cones;
    }

    generateCityCones() {
        const cones = [];
        // Tight city streets
        const streetCorners = [
            { pos: new THREE.Vector3(-50, 0, 40), radius: 8 },
            { pos: new THREE.Vector3(50, 0, 40), radius: 8 },
            { pos: new THREE.Vector3(50, 0, 0), radius: 6 },
            { pos: new THREE.Vector3(10, 0, 0), radius: 5 },
            { pos: new THREE.Vector3(10, 0, -40), radius: 6 },
            { pos: new THREE.Vector3(50, 0, -40), radius: 8 },
            { pos: new THREE.Vector3(-50, 0, -40), radius: 8 },
            { pos: new THREE.Vector3(-50, 0, 0), radius: 6 },
            { pos: new THREE.Vector3(-10, 0, 0), radius: 5 },
            { pos: new THREE.Vector3(-10, 0, 40), radius: 6 },
        ];

        streetCorners.forEach((corner, ci) => {
            for (let i = 0; i < 6; i++) {
                const angle = -Math.PI / 2 + (i * Math.PI) / 5;
                cones.push({
                    position: new THREE.Vector3(
                        corner.pos.x + Math.cos(angle) * corner.radius,
                        0,
                        corner.pos.z + Math.sin(angle) * corner.radius
                    ),
                    type: i === 2 ? 'apex' : 'standard',
                    points: i === 2 ? 250 : 120,
                    driftZone: true,
                    id: `city_${ci}_${i}`,
                });
            }
        });

        return cones;
    }

    generateFigure8Cones() {
        const cones = [];
        // Perfect figure-8 cones
        for (let loop = 0; loop < 2; loop++) {
            const centerX = loop === 0 ? -20 : 20;
            for (let i = 0; i < 16; i++) {
                const angle = (i / 16) * Math.PI * 2;
                const r = 18;
                cones.push({
                    position: new THREE.Vector3(
                        centerX + Math.cos(angle) * r,
                        0,
                        Math.sin(angle) * r
                    ),
                    type: i === 4 || i === 12 ? 'apex' : 'standard',
                    points: i === 4 || i === 12 ? 200 : 100,
                    driftZone: true,
                    id: `fig8_${loop}_${i}`,
                });
            }
        }

        // Crossover cones
        for (let i = -3; i <= 3; i++) {
            cones.push({
                position: new THREE.Vector3(i * 3, 0, 0),
                type: 'transition',
                points: 150,
                driftZone: true,
                id: `fig8_cross_${i}`,
            });
        }

        return cones;
    }

    generateDesertCones() {
        const cones = [];
        for (let i = 0; i < 24; i++) {
            const t = (i / 24) * Math.PI * 2;
            const radius = 45 + Math.sin(i * 0.7) * 15;
            const x = Math.cos(t) * radius;
            const z = Math.sin(t) * radius;
            cones.push({
                position: new THREE.Vector3(
                    x + (Math.random() - 0.5) * 5,
                    0,
                    z + (Math.random() - 0.5) * 5
                ),
                type: i % 6 === 0 ? 'apex' : 'standard',
                points: i % 6 === 0 ? 200 : 100,
                driftZone: true,
                id: `desert_${i}`,
            });
        }
        return cones;
    }

    generateForestCones() {
        const cones = [];
        for (let i = 0; i < 28; i++) {
            const t = (i / 28) * Math.PI * 2;
            const radius = 32 + Math.sin(i * 0.9) * 8;
            const x = Math.cos(t) * radius;
            const z = Math.sin(t) * radius;
            cones.push({
                position: new THREE.Vector3(
                    x + (Math.random() - 0.5) * 4,
                    0,
                    z + (Math.random() - 0.5) * 4
                ),
                type: i % 7 === 0 ? 'apex' : 'standard',
                points: i % 7 === 0 ? 250 : 120,
                driftZone: true,
                id: `forest_${i}`,
            });
        }
        return cones;
    }

    generateCoastalCones() {
        const cones = [];
        const edgePoints = [
            new THREE.Vector3(-70, 0, 50),
            new THREE.Vector3(70, 0, 50),
            new THREE.Vector3(90, 0, 0),
            new THREE.Vector3(70, 0, -50),
            new THREE.Vector3(-70, 0, -50),
            new THREE.Vector3(-90, 0, 0),
        ];
        for (let i = 0; i < edgePoints.length; i++) {
            const p1 = edgePoints[i];
            const p2 = edgePoints[(i + 1) % edgePoints.length];
            for (let s = 0; s < 8; s++) {
                const u = s / 7;
                const pos = p1.clone().lerp(p2, u);
                cones.push({
                    position: new THREE.Vector3(
                        pos.x + (Math.random() - 0.5) * 3,
                        0,
                        pos.z + (Math.random() - 0.5) * 3
                    ),
                    type: s === 0 || s === 7 ? 'apex' : 'standard',
                    points: s === 0 || s === 7 ? 200 : 100,
                    driftZone: true,
                    id: `coastal_${i}_${s}`,
                });
            }
        }
        return cones;
    }

    generateNightclubCones() {
        const cones = [];
        const blocks = [
            new THREE.Vector3(-45, 0, 45),
            new THREE.Vector3(45, 0, 45),
            new THREE.Vector3(45, 0, 0),
            new THREE.Vector3(15, 0, 0),
            new THREE.Vector3(15, 0, -45),
            new THREE.Vector3(45, 0, -45),
            new THREE.Vector3(-45, 0, -45),
            new THREE.Vector3(-45, 0, 0),
            new THREE.Vector3(-15, 0, 0),
            new THREE.Vector3(-15, 0, 45),
        ];
        blocks.forEach((corner, ci) => {
            for (let i = 0; i < 5; i++) {
                const angle = -Math.PI / 2 + (i * Math.PI) / 4;
                cones.push({
                    position: new THREE.Vector3(
                        corner.x + Math.cos(angle) * 7,
                        0,
                        corner.z + Math.sin(angle) * 7
                    ),
                    type: i === 2 ? 'apex' : 'standard',
                    points: i === 2 ? 300 : 150,
                    driftZone: true,
                    id: `nightclub_${ci}_${i}`,
                });
            }
        });
        return cones;
    }

    generateSnowCones() {
        const cones = [];
        // Snow mountain - wide sweeping corners with elevation
        for (let i = 0; i < 20; i++) {
            const t = (i / 20) * Math.PI * 2;
            const radius = 50 + Math.sin(i * 0.6) * 12;
            const x = Math.cos(t) * radius;
            const z = Math.sin(t) * radius;
            const y = Math.sin(t * 1.5) * 8 + Math.cos(t * 0.5) * 5;

            cones.push({
                position: new THREE.Vector3(
                    x + (Math.random() - 0.5) * 6,
                    y,
                    z + (Math.random() - 0.5) * 6
                ),
                type: i % 5 === 0 ? 'apex' : 'standard',
                points: i % 5 === 0 ? 250 : 150,
                driftZone: true,
                surface: 'snow',
                id: `snow_${i}`,
            });

            // Inner banking cones
            cones.push({
                position: new THREE.Vector3(x * 0.65, y + 2, z * 0.65),
                type: 'banking',
                points: 180,
                driftZone: true,
                id: `snow_bank_${i}`,
            });
        }
        return cones;
    }

    generateSnowBoundaries() {
        const boundaries = [];
        // Wide track boundaries for snow
        for (let i = 0; i < 40; i++) {
            const t = (i / 40) * Math.PI * 2;
            const outerR = 70;
            const innerR = 35;
            boundaries.push(new THREE.Vector3(Math.cos(t) * outerR, 0, Math.sin(t) * outerR));
            boundaries.push(new THREE.Vector3(Math.cos(t) * innerR, 0, Math.sin(t) * innerR));
        }
        return boundaries;
    }

    generateCanyonCones() {
        const cones = [];
        // Canyon - high speed sweepers with dramatic elevation
        for (let i = 0; i < 24; i++) {
            const t = (i / 24) * Math.PI * 2;
            const radius = 55 + Math.sin(i * 0.8) * 18;
            const x = Math.cos(t) * radius;
            const z = Math.sin(t) * radius;
            const y = Math.sin(t * 2) * 15 + Math.cos(t * 0.3) * 10;

            cones.push({
                position: new THREE.Vector3(
                    x + (Math.random() - 0.5) * 5,
                    y,
                    z + (Math.random() - 0.5) * 5
                ),
                type: i % 6 === 0 ? 'apex' : 'standard',
                points: i % 6 === 0 ? 300 : 150,
                driftZone: true,
                surface: 'asphalt',
                id: `canyon_${i}`,
            });

            // Canyon wall proximity cones
            if (i % 3 === 0) {
                cones.push({
                    position: new THREE.Vector3(x * 0.55, y - 5, z * 0.55),
                    type: 'wall',
                    points: 200,
                    driftZone: true,
                    id: `canyon_wall_${i}`,
                });
            }
        }
        return cones;
    }

    generateCanyonBoundaries() {
        const boundaries = [];
        // Canyon walls
        for (let i = 0; i < 48; i++) {
            const t = (i / 48) * Math.PI * 2;
            const outerR = 85;
            const innerR = 25;
            boundaries.push(new THREE.Vector3(Math.cos(t) * outerR, 0, Math.sin(t) * outerR));
            boundaries.push(new THREE.Vector3(Math.cos(t) * innerR, 0, Math.sin(t) * innerR));
        }
        return boundaries;
    }

    generateOldSchoolCones() {
        const cones = [];
        // Old school touge - tight, technical, authentic 90s feel
        const tougeCorners = [
            { center: new THREE.Vector3(-45, 0, -45), radius: 12, banking: 5 },
            { center: new THREE.Vector3(0, 0, -45), radius: 8, banking: 0 },
            { center: new THREE.Vector3(45, 0, -45), radius: 12, banking: 5 },
            { center: new THREE.Vector3(45, 0, 0), radius: 10, banking: 3 },
            { center: new THREE.Vector3(45, 0, 45), radius: 12, banking: 5 },
            { center: new THREE.Vector3(0, 0, 45), radius: 8, banking: 0 },
            { center: new THREE.Vector3(-45, 0, 45), radius: 12, banking: 5 },
            { center: new THREE.Vector3(-45, 0, 0), radius: 10, banking: 3 },
        ];

        tougeCorners.forEach((corner, ci) => {
            const coneCount = Math.floor(corner.radius);
            for (let i = 0; i < coneCount; i++) {
                const angle = -Math.PI / 2 + (i * Math.PI) / (coneCount - 1);
                const y = corner.banking;
                cones.push({
                    position: new THREE.Vector3(
                        corner.center.x + Math.cos(angle) * corner.radius,
                        y,
                        corner.center.z + Math.sin(angle) * corner.radius
                    ),
                    type: i === Math.floor(coneCount / 2) ? 'apex' : 'standard',
                    points: i === Math.floor(coneCount / 2) ? 300 : 120,
                    driftZone: true,
                    surface: 'asphalt',
                    id: `oldschool_${ci}_${i}`,
                });
            }
        });

        // Linking straights with transition cones
        for (let i = 0; i < 8; i++) {
            const p1 = tougeCorners[i].center;
            const p2 = tougeCorners[(i + 1) % tougeCorners.length].center;
            for (let s = 1; s < 4; s++) {
                const u = s / 4;
                const pos = p1.clone().lerp(p2, u);
                cones.push({
                    position: new THREE.Vector3(pos.x, 0, pos.z),
                    type: 'transition',
                    points: 100,
                    driftZone: true,
                    id: `oldschool_link_${i}_${s}`,
                });
            }
        }

        return cones;
    }

    generateOldSchoolBoundaries() {
        const boundaries = [];
        // Tight touge boundaries
        for (let i = 0; i < 32; i++) {
            const t = (i / 32) * Math.PI * 2;
            const outerR = 55;
            const innerR = 22;
            boundaries.push(new THREE.Vector3(Math.cos(t) * outerR, 0, Math.sin(t) * outerR));
            boundaries.push(new THREE.Vector3(Math.cos(t) * innerR, 0, Math.sin(t) * innerR));
        }
        return boundaries;
    }

    createConeLine(start, end, count) {
        const positions = [];
        for (let i = 0; i < count; i++) {
            const t = i / (count - 1);
            const pos = start.clone().lerp(end, t);
            pos.y = 0;
            positions.push(pos);
        }
        return positions;
    }

    createChicane(center, width) {
        const positions = [];
        const offsets = [-width, -width / 2, 0, width / 2, width];
        offsets.forEach((offset, i) => {
            positions.push(
                new THREE.Vector3(center.x + offset, 0, center.z + (i % 2 === 0 ? -5 : 5))
            );
        });
        return positions;
    }

    createHairpin(center, radius) {
        const positions = [];
        for (let i = 0; i < 12; i++) {
            const angle = -Math.PI + (i * Math.PI) / 11;
            positions.push(
                new THREE.Vector3(
                    center.x + Math.cos(angle) * radius,
                    0,
                    center.z + Math.sin(angle) * radius
                )
            );
        }
        return positions;
    }

    // Boundary generation (simplified)
    generateHarborBoundaries() {
        return [];
    }
    generateMountainBoundaries() {
        return [];
    }
    generateIndustrialBoundaries() {
        return [];
    }
    generateAirportBoundaries() {
        return [];
    }
    generateCityBoundaries() {
        return [];
    }
    generateFigure8Boundaries() {
        return [];
    }
    generateDesertBoundaries() {
        return [];
    }
    generateForestBoundaries() {
        return [];
    }
    generateCoastalBoundaries() {
        return [];
    }
    generateNightclubBoundaries() {
        return [];
    }

    selectTrack(trackId) {
        if (!this.tracks[trackId]) {
            return false;
        }

        // Hide current track
        if (this.currentTrack && this.currentTrack.mesh) {
            this.scene.remove(this.currentTrack.mesh);
        }

        // Remove old cones
        this.cones.forEach(cone => {
            if (cone.mesh) {
                this.scene.remove(cone.mesh);
            }
            if (cone.body) {
                this.physics.removeCone(cone.body);
            }
        });
        this.cones = [];

        this.currentTrackId = trackId;
        this.currentTrack = this.tracks[trackId];

        // Create track mesh on-demand if it doesn't exist yet (lazy loading)
        if (!this.currentTrack.mesh) {
            this.currentTrack.mesh = this.createTrackMesh(
                this.currentTrack.layout,
                this.currentTrack
            );
            this.currentTrack.mesh.visible = false;
        }

        // Show new track
        this.currentTrack.mesh.visible = true;
        this.scene.add(this.currentTrack.mesh);

        // Create cones
        this.createCones();

        // Generate sampled points from cones for track ribbon detection
        this.currentTrack.sampledPoints = this.generateSampledPoints(this.currentTrack.cones);

        // Wire track geometry to TrackSurfaceManager so it can detect off-ribbon surfaces
        if (this.game && this.game.physics && this.game.physics.trackSurfaceManager) {
            this.game.physics.trackSurfaceManager.trackGeometryProvider = () => ({
                sampledPoints: this.currentTrack?.sampledPoints || [],
                roadHalfWidth: this.currentTrack?.roadHalfWidth || 8.0,
            });
        }

        // Update environment
        this.updateEnvironment();

        // Update UI
        this.updateTrackSelectorUI();

        // Reset checkpoints
        this.currentCheckpoint = 0;
        this.lapStartTime = Date.now();

        return true;
    }

    createCones() {
        // Upright traffic cone with reflective white collar
        const coneGeometry = new THREE.ConeGeometry(0.28, 0.76, 12);
        coneGeometry.translate(0, 0.38, 0);

        const standardMat = new THREE.MeshStandardMaterial({
            color: 0xff6600,
            roughness: 0.3,
            emissive: 0xff4400,
            emissiveIntensity: 0.3,
        });

        const apexMat = new THREE.MeshStandardMaterial({
            color: 0xffff00,
            roughness: 0.3,
            emissive: 0xffee00,
            emissiveIntensity: 0.5,
        });

        const transitionMat = new THREE.MeshStandardMaterial({
            color: 0x00ff88,
            roughness: 0.3,
            emissive: 0x00ff88,
            emissiveIntensity: 0.5,
        });

        this.currentTrack.cones.forEach((coneData, i) => {
            const mat =
                coneData.type === 'apex'
                    ? apexMat
                    : coneData.type === 'transition'
                      ? transitionMat
                      : standardMat;

            coneData.position.y = 0;
            const mesh = new THREE.Mesh(coneGeometry, mat);
            mesh.position.copy(coneData.position);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.userData = { coneData, index: i };

            // Physics body for cone
            const body = {
                dynamic: true,
                position: coneData.position.clone(),
                velocity: new THREE.Vector3(),
                mesh: mesh,
                coneData: coneData,
            };

            this.physics.addCone(body);

            coneData.mesh = mesh;
            coneData.body = body;
            coneData.hit = false;
            coneData.hitTime = 0;

            this.scene.add(mesh);
            this.cones.push(coneData);
        });
    }

    updateEnvironment() {
        const track = this.currentTrack;

        // Update scene fog
        if (this.scene.fog) {
            this.scene.fog.color.setHex(track.fogColor);
        }

        // Update background (only when it's a plain Color; env-map/texture
        // backgrounds set by EnvironmentMap/Weather take precedence)
        if (this.scene.background && this.scene.background.isColor) {
            this.scene.background.setHex(track.skyColor);
        }

        // Time of day lighting adjustments
        const sun = this.scene.children.find(c => c.type === 'DirectionalLight');
        if (sun) {
            switch (track.timeOfDay) {
                case 'dawn':
                    sun.color.setHex(0xffaa66);
                    sun.intensity = 1.5;
                    sun.position.set(50, 100, 50);
                    break;
                case 'sunset':
                    sun.color.setHex(0xff6644);
                    sun.intensity = 1.2;
                    sun.position.set(-50, 50, -50);
                    break;
                case 'night':
                    sun.color.setHex(0x444466);
                    sun.intensity = 0.3;
                    sun.position.set(0, 200, 0);
                    break;
                default:
                    sun.color.setHex(0xffeecc);
                    sun.intensity = 2;
                    sun.position.set(100, 200, 50);
            }
        }
    }

    updateTrackSelectorUI() {
        const container = document.getElementById('track-selector');
        if (!container) {
            return;
        }

        container.innerHTML = '';

        Object.entries(this.tracks).forEach(([id, track]) => {
            const btn = document.createElement('button');
            btn.className = 'track-btn' + (id === this.currentTrackId ? ' active' : '');
            btn.textContent = track.name;
            btn.addEventListener('click', () => {
                window.driftGame.changeTrack(id);
            });
            container.appendChild(btn);
        });

        // Update track hint
        const hint = document.getElementById('menu-track-hint');
        if (hint) {
            const track = this.tracks[this.currentTrackId];
            hint.textContent = track ? `${track.layout} · ${track.timeOfDay}` : '';
        }
    }

    checkConeCollisions(vehicle) {
        if (!vehicle) {
            return;
        }
        if (!vehicle.position) {
            return;
        }

        const vehiclePos = vehicle.position;

        this.cones.forEach(cone => {
            if (cone.hit) {
                return;
            }

            const distance = vehiclePos.distanceTo(cone.position);
            if (distance < 2.5) {
                // Cone hit!
                cone.hit = true;
                cone.hitTime = Date.now();

                // Visual feedback
                if (cone.mesh) {
                    cone.mesh.material.emissive.setHex(0xff0000);
                    cone.mesh.material.emissiveIntensity = 1;

                    // Knock over animation
                    cone.body.dynamic = true;
                    const dir = cone.position.clone().sub(vehiclePos).normalize();
                    cone.body.velocity.set(dir.x * 10, 5, dir.z * 10);
                }

                // Score
                const driftAngle = Math.abs(vehicle.getDriftAngle ? vehicle.getDriftAngle() : 0);
                window.driftGame?.onConeHit?.({ ...cone, driftAngle });

                // Respawn after 5 seconds
                setTimeout(() => {
                    this.respawnCone(cone);
                }, 5000);
            }
        });
    }

    respawnCone(cone) {
        cone.hit = false;
        if (cone.mesh) {
            cone.mesh.material.emissive.setHex(
                cone.type === 'apex' ? 0xffee00 : cone.type === 'transition' ? 0x00ff88 : 0xff4400
            );
            cone.mesh.material.emissiveIntensity = cone.type === 'standard' ? 0.3 : 0.5;
            cone.mesh.position.copy(cone.position);
            cone.mesh.rotation.set(0, 0, 0);
        }
        if (cone.body) {
            cone.body.dynamic = false;
            cone.body.position.copy(cone.position);
            cone.body.velocity.set(0, 0, 0);
        }
    }

    getCurrentTrack() {
        return this.currentTrack;
    }

    getCurrentTrackId() {
        return this.currentTrackId;
    }

    getCones() {
        return this.cones;
    }

    update(delta, vehicle) {
        // Update cone physics
        this.cones.forEach(cone => {
            if (cone.body && cone.body.dynamic && cone.mesh) {
                cone.mesh.position.copy(cone.body.position);
                cone.mesh.rotation.x += cone.body.velocity.x * delta * 0.5;
                cone.mesh.rotation.z += cone.body.velocity.z * delta * 0.5;
            }
        });

        // Check Drift Clipping Zones (awards bonus points + flashes pad green/gold!)
        const zones = this.currentTrack?.clippingZones;
        if (zones && vehicle && vehicle.position) {
            const now = performance.now();
            const driftDeg = Math.abs(vehicle.getDriftAngle ? vehicle.getDriftAngle() : 0);
            const speedKmh = vehicle.getSpeedKmh ? vehicle.getSpeedKmh() : 0;
            zones.forEach(zone => {
                if (now < zone.cooldownUntil) {
                    return;
                }
                const dx = vehicle.position.x - zone.position.x;
                const dz = vehicle.position.z - zone.position.z;
                if (
                    dx * dx + dz * dz < zone.radius * zone.radius &&
                    driftDeg > 13 &&
                    speedKmh > 24
                ) {
                    zone.cooldownUntil = now + 4500;
                    const bonus = Math.round(250 + Math.min(350, driftDeg * 6));
                    if (zone.padMesh?.material) {
                        zone.padMesh.material.color.setHex(0x22c55e);
                        zone.padMesh.material.emissive.setHex(0x4ade80);
                        zone.padMesh.material.emissiveIntensity = 3.2;
                        setTimeout(() => {
                            if (zone.padMesh?.material) {
                                zone.padMesh.material.color.setHex(zone.baseColor);
                                zone.padMesh.material.emissive.setHex(zone.baseColor);
                                zone.padMesh.material.emissiveIntensity = 1.5;
                            }
                        }, 1600);
                    }
                    window.driftGame?.onClippingZoneHit?.({
                        zone,
                        bonus,
                        driftAngle: driftDeg,
                        speed: speedKmh,
                    });
                }
            });
        }

        // Outer guardrail Wall-Tap proximity check (awards WALL TAP bonus + metallic spark shower!)
        const samples = this.currentTrack?.sampledPoints;
        const halfW = this.currentTrack?.roadHalfWidth || 8.0;
        if (samples && samples.length > 10 && vehicle && vehicle.position) {
            const now = performance.now();
            const driftDeg = Math.abs(vehicle.getDriftAngle ? vehicle.getDriftAngle() : 0);
            const speedKmh = vehicle.getSpeedKmh ? vehicle.getSpeedKmh() : 0;
            if (driftDeg > 22 && speedKmh > 34 && now > (this._wallTapCooldownUntil || 0)) {
                let bestDistSq = Infinity;
                let nearestSample = null;
                for (let i = 0; i < samples.length; i += 3) {
                    const dx = vehicle.position.x - samples[i].pt.x;
                    const dz = vehicle.position.z - samples[i].pt.z;
                    const dSq = dx * dx + dz * dz;
                    if (dSq < bestDistSq) {
                        bestDistSq = dSq;
                        nearestSample = samples[i];
                    }
                }
                if (nearestSample) {
                    const relX = vehicle.position.x - nearestSample.pt.x;
                    const relZ = vehicle.position.z - nearestSample.pt.z;
                    const latOffset = Math.abs(
                        relX * nearestSample.right.x + relZ * nearestSample.right.z
                    );
                    if (latOffset >= halfW - 1.75 && latOffset <= halfW + 0.85) {
                        this._wallTapCooldownUntil = now + 2200;
                        window.driftGame?.onWallTap?.({
                            position: vehicle.position.clone(),
                            driftAngle: driftDeg,
                            speed: speedKmh,
                        });
                    }
                }
            }
        }

        // Check collisions
        this.checkConeCollisions(vehicle);

        // Check checkpoints
        this.checkCheckpoints(vehicle);
    }

    checkCheckpoints(vehicle) {
        // Simplified checkpoint system
        if (!vehicle) {
            return;
        }
        if (!vehicle.position) {
            return;
        }

        // Check if crossed start/finish
        const track = this.currentTrack;
        if (!track || !track.startPosition) {
            return;
        }
        const startPos = track.startPosition;
        const dist = vehicle.position.distanceTo(startPos);

        if (dist < 10 && this.currentCheckpoint === track.cones.length - 1) {
            // Completed lap
            this.currentCheckpoint = 0;
            const lapTime = Date.now() - this.lapStartTime;
            this.lapStartTime = Date.now();

            if (lapTime < (track.bestTime || Infinity)) {
                track.bestTime = lapTime;
            }

            window.driftGame?.onLapComplete?.(lapTime);
        }
    }

    reset() {
        this.cones.forEach(cone => {
            this.respawnCone(cone);
        });

        // Reset clipping zones for new lap/race
        if (this.currentTrack?.clippingZones) {
            this.currentTrack.clippingZones.forEach(zone => {
                zone.hit = false;
                zone.cooldownUntil = 0;
                if (zone.padMesh) {
                    zone.padMesh.material.opacity = 0.46;
                    zone.padMesh.material.emissiveIntensity = 1.5;
                }
                if (zone.pylonMesh) {
                    zone.pylonMesh.material.emissiveIntensity = 2.4;
                }
            });
        }

        this.currentCheckpoint = 0;
        this.lapStartTime = Date.now();
    }
}
