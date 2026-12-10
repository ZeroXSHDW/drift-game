// Track Manager - Handles tracks, cones, and track-specific logic
import * as THREE from 'three';
import { MountainTrackGenerator } from './MountainTrackGenerator.js';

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
                timeOfDay: 'day'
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
                timeOfDay: 'dawn'
            },
            drift_course_3: {
                id: 'drift_course_3',
                name: 'Industrial Zone',
                description: 'Wide industrial streets perfect for high-speed entries and transitions',
                difficulty: 'Easy',
                bestTime: null,
                layout: 'industrial',
                cones: this.generateIndustrialCones(),
                boundaries: this.generateIndustrialBoundaries(),
                startPosition: new THREE.Vector3(0, 1, 50),
                startRotation: new THREE.Euler(0, Math.PI, 0),
                skyColor: 0x886644,
                fogColor: 0x886644,
                timeOfDay: 'sunset'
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
                timeOfDay: 'day'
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
                timeOfDay: 'night'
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
                timeOfDay: 'day'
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
                timeOfDay: 'sunset'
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
                timeOfDay: 'dawn'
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
                timeOfDay: 'day'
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
                timeOfDay: 'night'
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
                timeOfDay: 'day'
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
                timeOfDay: 'sunset'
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
                timeOfDay: 'dawn'
            }
        };

        // Generate racing lines for AI opponents
        this.generateAllRacingLines();
    }
    
    generateAllRacingLines() {
        const lineConfigs = {
            drift_course_1: [
                [0, 60], [25, 55], [50, 30], [55, 0], [50, -30], [25, -55],
                [0, -60], [-25, -55], [-50, -30], [-55, 0], [-50, 30], [-25, 55]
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
                [0, 65], [25, 60], [50, 35], [60, 0], [50, -35], [25, -60],
                [0, -65], [-25, -60], [-50, -35], [-60, 0], [-50, 35], [-25, 60]
            ],
            canyon_drift: [
                [0, 70], [30, 65], [55, 40], [65, 0], [55, -40], [30, -65],
                [0, -70], [-30, -65], [-55, -40], [-65, 0], [-55, 40], [-30, 65]
            ],
            old_school: [
                [-40, -35], [-20, -40], [0, -45], [20, -40], [40, -35],
                [45, -20], [45, 0], [45, 20], [40, 35], [20, 40], [0, 45],
                [-20, 40], [-40, 35], [-45, 20], [-45, 0], [-45, -20]
            ]
        };

        for (const [trackId, points] of Object.entries(lineConfigs)) {
            const track = this.tracks[trackId];
            if (!track) continue;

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
                        const t = i / 16 * Math.PI * 2;
                        racingLine.push(new THREE.Vector3(
                            start.x + Math.cos(t) * 40,
                            0.5,
                            start.z + Math.sin(t) * 40
                        ));
                    }
                }
            }
            track.racingLine = racingLine;
        }
    }
    
    async createTrackMeshes() {
        // Create track meshes for each layout
        for (const [id, track] of Object.entries(this.tracks)) {
            track.mesh = this.createTrackMesh(track.layout);
            track.mesh.visible = false;
        }
    }
    
    createTrackMesh(layout) {
        const group = new THREE.Group();
        
        switch (layout) {
            case 'harbor':
                this.createHarborTrack(group);
                break;
            case 'mountain':
                this.createMountainTrack(group);
                break;
            case 'industrial':
                this.createIndustrialTrack(group);
                break;
            case 'airport':
                this.createAirportTrack(group);
                break;
            case 'city':
                this.createCityTrack(group);
                break;
            case 'figure8':
                this.createFigure8Track(group);
                break;
            case 'desert':
                this.createDesertTrack(group);
                break;
            case 'forest':
                this.createForestTrack(group);
                break;
            case 'coastal':
                this.createCoastalTrack(group);
                break;
            case 'nightclub':
                this.createNightclubTrack(group);
                break;
        }
        
        return group;
    }
    
    createHarborTrack(group) {
        // Main track surface
        const trackMaterial = new THREE.MeshStandardMaterial({
            color: 0x2a2a3e,
            roughness: 0.85,
            metalness: 0.1
        });
        
        // Create a loop track using splines
        const points = [
            new THREE.Vector3(0, 0, 60),
            new THREE.Vector3(40, 0, 60),
            new THREE.Vector3(60, 0, 30),
            new THREE.Vector3(60, 0, -30),
            new THREE.Vector3(40, 0, -60),
            new THREE.Vector3(-40, 0, -60),
            new THREE.Vector3(-60, 0, -30),
            new THREE.Vector3(-60, 0, 30),
            new THREE.Vector3(-40, 0, 60),
            new THREE.Vector3(0, 0, 60)
        ];
        
        const curve = new THREE.CatmullRomCurve3(points, true);
        const trackGeo = new THREE.TubeGeometry(curve, 200, 12, 8, true);
        const track = new THREE.Mesh(trackGeo, trackMaterial);
        track.receiveShadow = true;
        track.position.y = 0.02;
        group.add(track);
        
        // Add curbs
        this.addCurbs(group, curve, 0xffffff, 0xcc0000);
        
        // Harbor details - containers, cranes, water
        this.addHarborDetails(group);
        
        // Lighting
        this.addTrackLighting(group, 'harbor');
    }
    
    createMountainTrack(group) {
        const trackMaterial = new THREE.MeshStandardMaterial({
            color: 0x333344,
            roughness: 0.9,
            metalness: 0.05
        });
        
        // Mountain road with elevation using generator (static API, closed touge loop)
        const trackData = MountainTrackGenerator.generateTrack();
        const posAttr = trackData.geometry.attributes.position;
        const points = [];
        for (let i = 0; i < posAttr.count; i++) {
            points.push(new THREE.Vector3(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)));
        }
        const curve = new THREE.CatmullRomCurve3(points, true);
        const trackGeo = new THREE.TubeGeometry(curve, 300, 8, 8, true);
        const track = new THREE.Mesh(trackGeo, trackMaterial);
        track.receiveShadow = true;
        track.position.y = 0.02;
        group.add(track);

        // Add gradient and hairpin data to surface properties
        this.addMountainGradientData(group, trackData);

        this.addCurbs(group, curve, 0xffffff, 0xffff00);
        this.addMountainDetails(group);
        this.addTrackLighting(group, 'mountain');
    }
    
    addMountainGradientData(group, trackData) {
        // Store gradient and hairpin point records for surface lookups
        const points = trackData.points || [];
        this.mountainGradientData = {
            points: points.map(p => ({
                x: p.x, y: p.y, z: p.z,
                gradient: p.gradient,
                isHairpin: p.isHairpin
            }))
        };

        // Wire into the surface manager so physics can query gradient/hairpin at any (x, z)
        if (this.physics && this.physics.trackSurfaceManager &&
            typeof this.physics.trackSurfaceManager.setGradientData === 'function') {
            this.physics.trackSurfaceManager.setGradientData(this.currentTrackId, this.mountainGradientData);
        }

        // Create hairpin markers on the track (visual indicators for tight hairpin corners)
        points.forEach(p => {
            if (p.isHairpin) {
                const marker = new THREE.Mesh(
                    new THREE.ConeGeometry(2, 5, 8),
                    new THREE.MeshStandardMaterial({ color: 0xff0000 })
                );
                marker.position.set(p.x, p.y + 2.5, p.z);
                group.add(marker);
            }
        });
    }
    
    createIndustrialTrack(group) {
        const trackMaterial = new THREE.MeshStandardMaterial({
            color: 0x2a2a2a,
            roughness: 0.8,
            metalness: 0.15
        });
        
        // Wide industrial layout
        const outerPoints = [
            new THREE.Vector3(-80, 0, 80),
            new THREE.Vector3(80, 0, 80),
            new THREE.Vector3(80, 0, -80),
            new THREE.Vector3(-80, 0, -80)
        ];
        
        const outerCurve = new THREE.CatmullRomCurve3(outerPoints, true);
        const outerGeo = new THREE.TubeGeometry(outerCurve, 100, 20, 8, true);
        const outerTrack = new THREE.Mesh(outerGeo, trackMaterial);
        outerTrack.receiveShadow = true;
        outerTrack.position.y = 0.02;
        group.add(outerTrack);
        
        // Inner loop
        const innerPoints = [
            new THREE.Vector3(-30, 0, 40),
            new THREE.Vector3(30, 0, 40),
            new THREE.Vector3(30, 0, -40),
            new THREE.Vector3(-30, 0, -40)
        ];
        const innerCurve = new THREE.CatmullRomCurve3(innerPoints, true);
        const innerGeo = new THREE.TubeGeometry(innerCurve, 100, 12, 8, true);
        const innerTrack = new THREE.Mesh(innerGeo, trackMaterial);
        innerTrack.receiveShadow = true;
        innerTrack.position.y = 0.03;
        group.add(innerTrack);
        
        this.addCurbs(group, outerCurve, 0xffff00, 0x000000);
        this.addIndustrialDetails(group);
        this.addTrackLighting(group, 'industrial');
    }
    
    createAirportTrack(group) {
        const trackMaterial = new THREE.MeshStandardMaterial({
            color: 0x3a3a4a,
            roughness: 0.7,
            metalness: 0.1
        });
        
        // Runway
        const runwayGeo = new THREE.BoxGeometry(60, 0.1, 400);
        const runway = new THREE.Mesh(runwayGeo, trackMaterial);
        runway.receiveShadow = true;
        runway.position.y = 0.02;
        group.add(runway);
        
        // Taxiways
        const taxiGeo = new THREE.BoxGeometry(30, 0.1, 200);
        const taxi1 = new THREE.Mesh(taxiGeo, trackMaterial);
        taxi1.position.set(-60, 0.03, 0);
        taxi1.receiveShadow = true;
        group.add(taxi1);
        
        const taxi2 = new THREE.Mesh(taxiGeo, trackMaterial);
        taxi2.position.set(60, 0.03, 0);
        taxi2.receiveShadow = true;
        group.add(taxi2);
        
        // Runway markings
        this.addRunwayMarkings(group);
        this.addAirportDetails(group);
    }
    
    createCityTrack(group) {
        const trackMaterial = new THREE.MeshStandardMaterial({
            color: 0x1a1a2e,
            roughness: 0.75,
            metalness: 0.1
        });
        
        // City block layout
        const points = [
            new THREE.Vector3(-60, 0, 60),
            new THREE.Vector3(60, 0, 60),
            new THREE.Vector3(60, 0, 20),
            new THREE.Vector3(20, 0, 20),
            new THREE.Vector3(20, 0, -20),
            new THREE.Vector3(60, 0, -20),
            new THREE.Vector3(60, 0, -60),
            new THREE.Vector3(-60, 0, -60),
            new THREE.Vector3(-60, 0, -20),
            new THREE.Vector3(-20, 0, -20),
            new THREE.Vector3(-20, 0, 20),
            new THREE.Vector3(-60, 0, 20)
        ];
        
        const curve = new THREE.CatmullRomCurve3(points, true);
        const trackGeo = new THREE.TubeGeometry(curve, 200, 14, 8, true);
        const track = new THREE.Mesh(trackGeo, trackMaterial);
        track.receiveShadow = true;
        track.position.y = 0.02;
        group.add(track);
        
        this.addCurbs(group, curve, 0xffffff, 0xff0000);
        this.addCityDetails(group);
        this.addTrackLighting(group, 'city');
    }
    
    createFigure8Track(group) {
        const trackMaterial = new THREE.MeshStandardMaterial({
            color: 0x2a2a3e,
            roughness: 0.85,
            metalness: 0.1
        });
        
        // Perfect figure-8
        const points = [];
        for (let i = 0; i <= 40; i++) {
            const t = i / 40 * Math.PI * 4;
            const x = 30 * Math.sin(t);
            const z = 30 * Math.sin(t / 2);
            points.push(new THREE.Vector3(x, 0, z));
        }
        
        const curve = new THREE.CatmullRomCurve3(points, true);
        const trackGeo = new THREE.TubeGeometry(curve, 200, 12, 8, true);
        const track = new THREE.Mesh(trackGeo, trackMaterial);
        track.receiveShadow = true;
        track.position.y = 0.02;
        group.add(track);
        
        this.addCurbs(group, curve, 0xffff00, 0x000000);
        
        // Center crossover marking
        const crossGeo = new THREE.BoxGeometry(20, 0.05, 20);
        const crossMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x444444 });
        const cross = new THREE.Mesh(crossGeo, crossMat);
        cross.position.y = 0.04;
        cross.receiveShadow = true;
        group.add(cross);
    }

    createDesertTrack(group) {
        const trackMaterial = new THREE.MeshStandardMaterial({
            color: 0x8b6b4a,
            roughness: 0.9,
            metalness: 0.05
        });

        // Desert canyon loop
        const points = [];
        for (let i = 0; i <= 30; i++) {
            const t = i / 30 * Math.PI * 2;
            const radius = 50 + Math.sin(t * 2) * 20;
            const x = Math.cos(t) * radius;
            const z = Math.sin(t) * radius;
            const y = Math.sin(t * 3) * 3;
            points.push(new THREE.Vector3(x, y, z));
        }

        const curve = new THREE.CatmullRomCurve3(points, true);
        const trackGeo = new THREE.TubeGeometry(curve, 250, 10, 8, true);
        const track = new THREE.Mesh(trackGeo, trackMaterial);
        track.receiveShadow = true;
        track.position.y = 0.02;
        group.add(track);

        this.addCurbs(group, curve, 0xffaa44, 0x8b4513);
        this.addDesertDetails(group);
    }

    createForestTrack(group) {
        const trackMaterial = new THREE.MeshStandardMaterial({
            color: 0x2d3a2d,
            roughness: 0.95,
            metalness: 0.05
        });

        // Forest technical track
        const points = [];
        for (let i = 0; i <= 40; i++) {
            const t = i / 40 * Math.PI * 2;
            const radius = 35 + Math.sin(t * 4) * 8;
            const x = Math.cos(t) * radius;
            const z = Math.sin(t) * radius;
            const y = Math.cos(t * 5) * 4 + Math.sin(t * 2) * 3;
            points.push(new THREE.Vector3(x, y, z));
        }

        const curve = new THREE.CatmullRomCurve3(points, true);
        const trackGeo = new THREE.TubeGeometry(curve, 300, 8, 8, true);
        const track = new THREE.Mesh(trackGeo, trackMaterial);
        track.receiveShadow = true;
        track.position.y = 0.02;
        group.add(track);

        this.addCurbs(group, curve, 0xaaaa44, 0x2d3a2d);
        this.addForestDetails(group);
    }

    createCoastalTrack(group) {
        const trackMaterial = new THREE.MeshStandardMaterial({
            color: 0x3a3a4a,
            roughness: 0.8,
            metalness: 0.1
        });

        // Coastal cliff road
        const points = [
            new THREE.Vector3(-80, 0, 60),
            new THREE.Vector3(80, 0, 60),
            new THREE.Vector3(100, 0, 0),
            new THREE.Vector3(80, 0, -60),
            new THREE.Vector3(-80, 0, -60),
            new THREE.Vector3(-100, 0, 0),
            new THREE.Vector3(-80, 0, 60)
        ];

        const curve = new THREE.CatmullRomCurve3(points, true);
        const trackGeo = new THREE.TubeGeometry(curve, 200, 10, 8, true);
        const track = new THREE.Mesh(trackGeo, trackMaterial);
        track.receiveShadow = true;
        track.position.y = 0.02;
        group.add(track);

        this.addCurbs(group, curve, 0xffffff, 0x4a8cc4);
        this.addCoastalDetails(group);
    }

    createNightclubTrack(group) {
        const trackMaterial = new THREE.MeshStandardMaterial({
            color: 0x1a1a2e,
            roughness: 0.7,
            metalness: 0.15
        });

        // Nightclub district - tight city blocks
        const points = [
            new THREE.Vector3(-60, 0, 60),
            new THREE.Vector3(60, 0, 60),
            new THREE.Vector3(60, 0, 10),
            new THREE.Vector3(30, 0, 10),
            new THREE.Vector3(30, 0, -30),
            new THREE.Vector3(60, 0, -30),
            new THREE.Vector3(60, 0, -60),
            new THREE.Vector3(-60, 0, -60),
            new THREE.Vector3(-60, 0, -10),
            new THREE.Vector3(-30, 0, -10),
            new THREE.Vector3(-30, 0, 40),
            new THREE.Vector3(-60, 0, 40)
        ];

        const curve = new THREE.CatmullRomCurve3(points, true);
        const trackGeo = new THREE.TubeGeometry(curve, 250, 12, 8, true);
        const track = new THREE.Mesh(trackGeo, trackMaterial);
        track.receiveShadow = true;
        track.position.y = 0.02;
        group.add(track);

        this.addCurbs(group, curve, 0xff00ff, 0x00ffff);
        this.addNightclubDetails(group);
    }

    addDesertDetails(group) {
        // Rock formations
        for (let i = 0; i < 40; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 60 + Math.random() * 200;
            const rockGeo = new THREE.ConeGeometry(4 + Math.random() * 6, 8 + Math.random() * 12, 6);
            const rockMat = new THREE.MeshStandardMaterial({ color: 0x8b6b4a, roughness: 0.9 });
            const rock = new THREE.Mesh(rockGeo, rockMat);
            rock.position.set(Math.cos(angle) * dist, 4, Math.sin(angle) * dist);
            rock.rotation.y = Math.random() * Math.PI;
            rock.castShadow = true;
            rock.receiveShadow = true;
            group.add(rock);
        }

        // Cacti
        for (let i = 0; i < 30; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 70 + Math.random() * 150;
            const cactus = this.createCactus();
            cactus.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
            group.add(cactus);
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

    addForestDetails(group) {
        // Pine trees
        for (let i = 0; i < 150; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 40 + Math.random() * 180;
            const tree = this.createPineTree();
            tree.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
            group.add(tree);
        }

        // Terrain
        const terrainGeo = new THREE.PlaneGeometry(500, 500, 40, 40);
        const positions = terrainGeo.attributes.position;
        for (let i = 0; i < positions.count; i++) {
            const x = positions.getX(i);
            const z = positions.getY(i);
            const y = Math.sin(x * 0.03) * Math.cos(z * 0.03) * 10 + Math.sin(x * 0.07) * 5;
            positions.setZ(i, y);
        }
        terrainGeo.computeVertexNormals();
        const terrainMat = new THREE.MeshStandardMaterial({ color: 0x2d4a2d, roughness: 0.9 });
        const terrain = new THREE.Mesh(terrainGeo, terrainMat);
        terrain.rotation.x = -Math.PI / 2;
        terrain.position.y = -8;
        terrain.receiveShadow = true;
        group.add(terrain);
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
            opacity: 0.8
        });
        const water = new THREE.Mesh(waterGeo, waterMat);
        water.rotation.x = -Math.PI / 2;
        water.position.y = -2;
        group.add(water);

        // Cliffs
        for (let i = 0; i < 12; i++) {
            const angle = i / 12 * Math.PI * 2;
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

    addNightclubDetails(group) {
        // Neon buildings
        for (let i = 0; i < 25; i++) {
            const w = 12 + Math.random() * 18;
            const h = 15 + Math.random() * 50;
            const d = 12 + Math.random() * 18;
            const bGeo = new THREE.BoxGeometry(w, h, d);
            const hue = Math.random();
            const bMat = new THREE.MeshStandardMaterial({
                color: new THREE.Color().setHSL(hue, 0.8, 0.2),
                roughness: 0.4,
                metalness: 0.6,
                emissive: new THREE.Color().setHSL(hue, 0.8, 0.1),
                emissiveIntensity: 0.5
            });
            const building = new THREE.Mesh(bGeo, bMat);
            building.position.set(
                (Math.random() - 0.5) * 220,
                h / 2,
                (Math.random() - 0.5) * 220
            );
            building.castShadow = true;
            building.receiveShadow = true;
            group.add(building);

            // Neon signs
            const signGeo = new THREE.PlaneGeometry(w * 0.9, 3);
            const signMat = new THREE.MeshBasicMaterial({
                color: new THREE.Color().setHSL(hue, 1, 0.5),
                emissive: new THREE.Color().setHSL(hue, 1, 0.5),
                emissiveIntensity: 2,
                transparent: true,
                opacity: 0.9
            });
            const sign = new THREE.Mesh(signGeo, signMat);
            sign.position.copy(building.position);
            sign.position.y = h - 2;
            sign.position.z += d / 2 + 0.1;
            group.add(sign);
        }

        // Street lights with neon
        for (let i = 0; i < 30; i++) {
            const light = this.createNeonStreetLight();
            light.position.set(
                (Math.random() - 0.5) * 200,
                0,
                (Math.random() - 0.5) * 200
            );
            group.add(light);
        }
    }

    createNeonStreetLight() {
        const group = new THREE.Group();
        const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.1, 7, 6),
            new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8 })
        );
        pole.position.y = 3.5;
        pole.castShadow = true;
        group.add(pole);

        const tube = new THREE.Mesh(
            new THREE.BoxGeometry(0.05, 0.05, 4),
            new THREE.MeshBasicMaterial({ color: 0x00ffff, emissive: 0x00ffff, emissiveIntensity: 2 })
        );
        tube.position.y = 7;
        group.add(tube);

        const pointLight = new THREE.PointLight(0x00ffff, 1, 25);
        pointLight.position.y = 7;
        group.add(pointLight);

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
                emissiveIntensity: 0.3
            });
            const curb = new THREE.Mesh(curbGeo, curbMat);
            curb.position.y = 0.1;
            group.add(curb);
        }
    }
    
    addHarborDetails(group) {
        // Water
        const waterGeo = new THREE.PlaneGeometry(500, 500);
        const waterMat = new THREE.MeshStandardMaterial({
            color: 0x003366,
            metalness: 0.9,
            roughness: 0.1,
            transparent: true,
            opacity: 0.7
        });
        const water = new THREE.Mesh(waterGeo, waterMat);
        water.rotation.x = -Math.PI / 2;
        water.position.y = -0.5;
        group.add(water);
        
        // Containers
        for (let i = 0; i < 20; i++) {
            const containerGeo = new THREE.BoxGeometry(2.4, 2.6, 6);
            const containerMat = new THREE.MeshStandardMaterial({
                color: new THREE.Color().setHSL(Math.random(), 0.5, 0.4),
                roughness: 0.7
            });
            const container = new THREE.Mesh(containerGeo, containerMat);
            container.position.set(
                (Math.random() - 0.5) * 200 + 80,
                1.3,
                (Math.random() - 0.5) * 200 - 100
            );
            container.rotation.y = Math.random() * Math.PI / 4;
            container.castShadow = true;
            container.receiveShadow = true;
            group.add(container);
        }
        
        // Cranes
        for (let i = 0; i < 3; i++) {
            const crane = this.createCrane();
            crane.position.set(100, 0, -120 + i * 80);
            group.add(crane);
        }
    }
    
    createCrane() {
        const group = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ color: 0xffcc00, roughness: 0.5 });
        
        // Tower
        const towerGeo = new THREE.BoxGeometry(3, 60, 3);
        const tower = new THREE.Mesh(towerGeo, mat);
        tower.position.y = 30;
        tower.castShadow = true;
        group.add(tower);
        
        // Boom
        const boomGeo = new THREE.BoxGeometry(1, 1, 80);
        const boom = new THREE.Mesh(boomGeo, mat);
        boom.position.set(0, 60, 40);
        boom.castShadow = true;
        group.add(boom);
        
        // Counterweight
        const cwGeo = new THREE.BoxGeometry(4, 4, 10);
        const cw = new THREE.Mesh(cwGeo, mat);
        cw.position.set(0, 60, -30);
        group.add(cw);
        
        return group;
    }
    
    addMountainDetails(group) {
        // Terrain
        const terrainGeo = new THREE.PlaneGeometry(400, 400, 50, 50);
        const positions = terrainGeo.attributes.position;
        for (let i = 0; i < positions.count; i++) {
            const x = positions.getX(i);
            const z = positions.getY(i);
            const y = Math.sin(x * 0.02) * Math.cos(z * 0.02) * 15 + Math.sin(x * 0.05) * 8;
            positions.setZ(i, y);
        }
        terrainGeo.computeVertexNormals();
        
        const terrainMat = new THREE.MeshStandardMaterial({
            color: 0x334433,
            roughness: 0.9,
            side: THREE.DoubleSide
        });
        const terrain = new THREE.Mesh(terrainGeo, terrainMat);
        terrain.rotation.x = -Math.PI / 2;
        terrain.position.y = -5;
        terrain.receiveShadow = true;
        group.add(terrain);
        
        // Trees
        for (let i = 0; i < 100; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 50 + Math.random() * 150;
            const tree = this.createTree();
            tree.position.set(
                Math.cos(angle) * dist,
                0,
                Math.sin(angle) * dist
            );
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
                roughness: 0.7 
            });
            const wh = new THREE.Mesh(whGeo, whMat);
            wh.position.set(
                (i % 2 === 0 ? -120 : 120),
                7.5,
                (i % 4) * 60 - 90
            );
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
                roughness: 0.2 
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
    
    addCityDetails(group) {
        // Buildings
        for (let i = 0; i < 30; i++) {
            const w = 15 + Math.random() * 20;
            const h = 20 + Math.random() * 60;
            const d = 15 + Math.random() * 20;
            
            const bGeo = new THREE.BoxGeometry(w, h, d);
            const bMat = new THREE.MeshStandardMaterial({ 
                color: new THREE.Color().setHSL(0.6, 0.1, 0.2 + Math.random() * 0.2),
                roughness: 0.6,
                metalness: 0.3
            });
            const building = new THREE.Mesh(bGeo, bMat);
            building.position.set(
                (Math.random() - 0.5) * 250,
                h / 2,
                (Math.random() - 0.5) * 250
            );
            building.castShadow = true;
            building.receiveShadow = true;
            group.add(building);
            
            // Windows (emissive)
            const winGeo = new THREE.PlaneGeometry(w * 0.8, h * 0.8);
            const winMat = new THREE.MeshBasicMaterial({
                color: 0xffffaa,
                transparent: true,
                opacity: 0.3,
                side: THREE.DoubleSide
            });
            const windows = new THREE.Mesh(winGeo, winMat);
            windows.position.copy(building.position);
            windows.position.z += d / 2 + 0.1;
            windows.rotation.y = Math.PI;
            group.add(windows);
        }
        
        // Street lights
        for (let i = 0; i < 40; i++) {
            const light = this.createStreetLight();
            light.position.set(
                (Math.random() - 0.5) * 200,
                0,
                (Math.random() - 0.5) * 200
            );
            group.add(light);
        }
    }
    
    createStreetLight() {
        const group = new THREE.Group();
        
        const poleGeo = new THREE.CylinderGeometry(0.1, 0.15, 8, 6);
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8 });
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.y = 4;
        pole.castShadow = true;
        group.add(pole);
        
        const lightGeo = new THREE.SphereGeometry(0.3, 8, 8);
        const lightMat = new THREE.MeshBasicMaterial({ color: 0xffee88 });
        const light = new THREE.Mesh(lightGeo, lightMat);
        light.position.y = 8;
        group.add(light);
        
        // Point light
        const pointLight = new THREE.PointLight(0xffee88, 1, 20);
        pointLight.position.y = 8;
        group.add(pointLight);
        
        return group;
    }
    
    addAirportDetails(group) {
        // Terminal
        const termGeo = new THREE.BoxGeometry(100, 15, 50);
        const termMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.5 });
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
        const cab = new THREE.Mesh(cabGeo, new THREE.MeshStandardMaterial({ color: 0x8888ff, transparent: true, opacity: 0.5 }));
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
    
    addTrackLighting(group, type) {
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
            ...this.createConeLine(new THREE.Vector3(-20, 0, -40), new THREE.Vector3(-40, 0, -20), 5),
        ];
        
        positions.forEach((pos, i) => {
            cones.push({
                position: pos,
                type: 'standard',
                points: 100,
                driftZone: true,
                id: `cone_${i}`
            });
        });
        
        return cones;
    }
    
    generateMountainCones() {
        const cones = [];
        // Mountain touge cones - tighter, more technical
        for (let i = 0; i < 15; i++) {
            const t = i / 15 * Math.PI * 2;
            const radius = 35 + Math.sin(i * 0.5) * 10;
            const x = Math.cos(t) * radius;
            const z = Math.sin(t) * radius;
            const y = Math.sin(t * 2) * 5 + Math.cos(t) * 3;
            
            cones.push({
                position: new THREE.Vector3(x + (Math.random() - 0.5) * 4, y, z + (Math.random() - 0.5) * 4),
                type: 'standard',
                points: 150,
                driftZone: true,
                id: `cone_mtn_${i}`
            });
            
            // Inside cones
            cones.push({
                position: new THREE.Vector3(x * 0.6, y, z * 0.6),
                type: 'apex',
                points: 200,
                driftZone: true,
                id: `apex_mtn_${i}`
            });
        }
        return cones;
    }
    
    generateIndustrialCones() {
        const cones = [];
        // Wide industrial - high speed entries
        // Outer loop
        for (let i = 0; i < 20; i++) {
            const angle = i / 20 * Math.PI * 2;
            const r = 70;
            cones.push({
                position: new THREE.Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r),
                type: 'standard',
                points: 100,
                driftZone: true,
                id: `ind_outer_${i}`
            });
        }
        
        // Inner loop
        for (let i = 0; i < 16; i++) {
            const angle = i / 16 * Math.PI * 2;
            const r = 35;
            cones.push({
                position: new THREE.Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r),
                type: 'apex',
                points: 150,
                driftZone: true,
                id: `ind_inner_${i}`
            });
        }
        
        // Cross connectors
        const crossPoints = [
            new THREE.Vector3(-50, 0, 0), new THREE.Vector3(50, 0, 0),
            new THREE.Vector3(0, 0, -50), new THREE.Vector3(0, 0, 50)
        ];
        crossPoints.forEach((p, i) => {
            cones.push({
                position: p,
                type: 'transition',
                points: 200,
                driftZone: true,
                id: `ind_cross_${i}`
            });
        });
        
        return cones;
    }
    
    generateAirportCones() {
        const cones = [];
        // Figure-8 on runway
        for (let i = 0; i < 30; i++) {
            const t = i / 30 * Math.PI * 4;
            const x = 25 * Math.sin(t);
            const z = 100 * Math.sin(t / 2);
            
            cones.push({
                position: new THREE.Vector3(x - 15, 0, z),
                type: 'standard',
                points: 100,
                driftZone: true,
                id: `apt_l_${i}`
            });
            cones.push({
                position: new THREE.Vector3(x + 15, 0, z),
                type: 'standard',
                points: 100,
                driftZone: true,
                id: `apt_r_${i}`
            });
        }
        
        // Long drift sections
        for (let z = -150; z <= 150; z += 30) {
            cones.push({
                position: new THREE.Vector3(-30, 0, z),
                type: 'standard',
                points: 80,
                driftZone: true,
                id: `apt_ls_${z}`
            });
            cones.push({
                position: new THREE.Vector3(30, 0, z),
                type: 'standard',
                points: 80,
                driftZone: true,
                id: `apt_rs_${z}`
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
            { pos: new THREE.Vector3(-10, 0, 40), radius: 6 }
        ];
        
        streetCorners.forEach((corner, ci) => {
            for (let i = 0; i < 6; i++) {
                const angle = -Math.PI / 2 + i * Math.PI / 5;
                cones.push({
                    position: new THREE.Vector3(
                        corner.pos.x + Math.cos(angle) * corner.radius,
                        0,
                        corner.pos.z + Math.sin(angle) * corner.radius
                    ),
                    type: i === 2 ? 'apex' : 'standard',
                    points: i === 2 ? 250 : 120,
                    driftZone: true,
                    id: `city_${ci}_${i}`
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
                const angle = i / 16 * Math.PI * 2;
                const r = 18;
                cones.push({
                    position: new THREE.Vector3(centerX + Math.cos(angle) * r, 0, Math.sin(angle) * r),
                    type: i === 4 || i === 12 ? 'apex' : 'standard',
                    points: (i === 4 || i === 12) ? 200 : 100,
                    driftZone: true,
                    id: `fig8_${loop}_${i}`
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
                id: `fig8_cross_${i}`
            });
        }
        
        return cones;
    }
    
    generateDesertCones() {
        const cones = [];
        for (let i = 0; i < 24; i++) {
            const t = i / 24 * Math.PI * 2;
            const radius = 45 + Math.sin(i * 0.7) * 15;
            const x = Math.cos(t) * radius;
            const z = Math.sin(t) * radius;
            cones.push({
                position: new THREE.Vector3(x + (Math.random() - 0.5) * 5, 0, z + (Math.random() - 0.5) * 5),
                type: i % 6 === 0 ? 'apex' : 'standard',
                points: i % 6 === 0 ? 200 : 100,
                driftZone: true,
                id: `desert_${i}`
            });
        }
        return cones;
    }
    
    generateForestCones() {
        const cones = [];
        for (let i = 0; i < 28; i++) {
            const t = i / 28 * Math.PI * 2;
            const radius = 32 + Math.sin(i * 0.9) * 8;
            const x = Math.cos(t) * radius;
            const z = Math.sin(t) * radius;
            cones.push({
                position: new THREE.Vector3(x + (Math.random() - 0.5) * 4, 0, z + (Math.random() - 0.5) * 4),
                type: i % 7 === 0 ? 'apex' : 'standard',
                points: i % 7 === 0 ? 250 : 120,
                driftZone: true,
                id: `forest_${i}`
            });
        }
        return cones;
    }
    
    generateCoastalCones() {
        const cones = [];
        const edgePoints = [
            new THREE.Vector3(-70, 0, 50), new THREE.Vector3(70, 0, 50),
            new THREE.Vector3(90, 0, 0), new THREE.Vector3(70, 0, -50),
            new THREE.Vector3(-70, 0, -50), new THREE.Vector3(-90, 0, 0)
        ];
        for (let i = 0; i < edgePoints.length; i++) {
            const p1 = edgePoints[i];
            const p2 = edgePoints[(i + 1) % edgePoints.length];
            for (let s = 0; s < 8; s++) {
                const u = s / 7;
                const pos = p1.clone().lerp(p2, u);
                cones.push({
                    position: new THREE.Vector3(pos.x + (Math.random() - 0.5) * 3, 0, pos.z + (Math.random() - 0.5) * 3),
                    type: s === 0 || s === 7 ? 'apex' : 'standard',
                    points: s === 0 || s === 7 ? 200 : 100,
                    driftZone: true,
                    id: `coastal_${i}_${s}`
                });
            }
        }
        return cones;
    }
    
    generateNightclubCones() {
        const cones = [];
        const blocks = [
            new THREE.Vector3(-45, 0, 45), new THREE.Vector3(45, 0, 45),
            new THREE.Vector3(45, 0, 0), new THREE.Vector3(15, 0, 0),
            new THREE.Vector3(15, 0, -45), new THREE.Vector3(45, 0, -45),
            new THREE.Vector3(-45, 0, -45), new THREE.Vector3(-45, 0, 0),
            new THREE.Vector3(-15, 0, 0), new THREE.Vector3(-15, 0, 45)
        ];
        blocks.forEach((corner, ci) => {
            for (let i = 0; i < 5; i++) {
                const angle = -Math.PI / 2 + i * Math.PI / 4;
                cones.push({
                    position: new THREE.Vector3(
                        corner.x + Math.cos(angle) * 7,
                        0,
                        corner.z + Math.sin(angle) * 7
                    ),
                    type: i === 2 ? 'apex' : 'standard',
                    points: i === 2 ? 300 : 150,
                    driftZone: true,
                    id: `nightclub_${ci}_${i}`
                });
            }
        });
        return cones;
    }

    generateSnowCones() {
        const cones = [];
        // Snow mountain - wide sweeping corners with elevation
        for (let i = 0; i < 20; i++) {
            const t = i / 20 * Math.PI * 2;
            const radius = 50 + Math.sin(i * 0.6) * 12;
            const x = Math.cos(t) * radius;
            const z = Math.sin(t) * radius;
            const y = Math.sin(t * 1.5) * 8 + Math.cos(t * 0.5) * 5;
            
            cones.push({
                position: new THREE.Vector3(x + (Math.random() - 0.5) * 6, y, z + (Math.random() - 0.5) * 6),
                type: i % 5 === 0 ? 'apex' : 'standard',
                points: i % 5 === 0 ? 250 : 150,
                driftZone: true,
                surface: 'snow',
                id: `snow_${i}`
            });
            
            // Inner banking cones
            cones.push({
                position: new THREE.Vector3(x * 0.65, y + 2, z * 0.65),
                type: 'banking',
                points: 180,
                driftZone: true,
                id: `snow_bank_${i}`
            });
        }
        return cones;
    }

    generateSnowBoundaries() {
        const boundaries = [];
        // Wide track boundaries for snow
        for (let i = 0; i < 40; i++) {
            const t = i / 40 * Math.PI * 2;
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
            const t = i / 24 * Math.PI * 2;
            const radius = 55 + Math.sin(i * 0.8) * 18;
            const x = Math.cos(t) * radius;
            const z = Math.sin(t) * radius;
            const y = Math.sin(t * 2) * 15 + Math.cos(t * 0.3) * 10;
            
            cones.push({
                position: new THREE.Vector3(x + (Math.random() - 0.5) * 5, y, z + (Math.random() - 0.5) * 5),
                type: i % 6 === 0 ? 'apex' : 'standard',
                points: i % 6 === 0 ? 300 : 150,
                driftZone: true,
                surface: 'asphalt',
                id: `canyon_${i}`
            });
            
            // Canyon wall proximity cones
            if (i % 3 === 0) {
                cones.push({
                    position: new THREE.Vector3(x * 0.55, y - 5, z * 0.55),
                    type: 'wall',
                    points: 200,
                    driftZone: true,
                    id: `canyon_wall_${i}`
                });
            }
        }
        return cones;
    }

    generateCanyonBoundaries() {
        const boundaries = [];
        // Canyon walls
        for (let i = 0; i < 48; i++) {
            const t = i / 48 * Math.PI * 2;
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
                const angle = -Math.PI / 2 + i * Math.PI / (coneCount - 1);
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
                    id: `oldschool_${ci}_${i}`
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
                    id: `oldschool_link_${i}_${s}`
                });
            }
        }
        
        return cones;
    }

    generateOldSchoolBoundaries() {
        const boundaries = [];
        // Tight touge boundaries
        for (let i = 0; i < 32; i++) {
            const t = i / 32 * Math.PI * 2;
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
        const offsets = [-width, -width/2, 0, width/2, width];
        offsets.forEach((offset, i) => {
            positions.push(new THREE.Vector3(center.x + offset, 0, center.z + (i % 2 === 0 ? -5 : 5)));
        });
        return positions;
    }
    
    createHairpin(center, radius) {
        const positions = [];
        for (let i = 0; i < 12; i++) {
            const angle = -Math.PI + i * Math.PI / 11;
            positions.push(new THREE.Vector3(
                center.x + Math.cos(angle) * radius,
                0,
                center.z + Math.sin(angle) * radius
            ));
        }
        return positions;
    }
    
    // Boundary generation (simplified)
    generateHarborBoundaries() { return []; }
    generateMountainBoundaries() { return []; }
    generateIndustrialBoundaries() { return []; }
    generateAirportBoundaries() { return []; }
    generateCityBoundaries() { return []; }
    generateFigure8Boundaries() { return []; }
    generateDesertBoundaries() { return []; }
    generateForestBoundaries() { return []; }
    generateCoastalBoundaries() { return []; }
    generateNightclubBoundaries() { return []; }
    
    selectTrack(trackId) {
        if (!this.tracks[trackId]) return false;
        
        // Hide current track
        if (this.currentTrack && this.currentTrack.mesh) {
            this.scene.remove(this.currentTrack.mesh);
        }
        
        // Remove old cones
        this.cones.forEach(cone => {
            if (cone.mesh) this.scene.remove(cone.mesh);
            if (cone.body) this.physics.removeCone(cone.body);
        });
        this.cones = [];
        
        this.currentTrackId = trackId;
        this.currentTrack = this.tracks[trackId];
        
        // Create track mesh on-demand if it doesn't exist yet (lazy loading)
        if (!this.currentTrack.mesh) {
            this.currentTrack.mesh = this.createTrackMesh(this.currentTrack.layout);
            this.currentTrack.mesh.visible = false;
        }
        
        // Show new track
        this.currentTrack.mesh.visible = true;
        this.scene.add(this.currentTrack.mesh);
        
        // Create cones
        this.createCones();
        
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
        const coneGeometry = new THREE.ConeGeometry(0.4, 0.8, 6);
        coneGeometry.rotateX(Math.PI / 2);
        coneGeometry.translate(0, 0.4, 0);
        
        const standardMat = new THREE.MeshStandardMaterial({ 
            color: 0xff6600, 
            roughness: 0.3,
            emissive: 0xff4400,
            emissiveIntensity: 0.3
        });
        
        const apexMat = new THREE.MeshStandardMaterial({ 
            color: 0xffff00, 
            roughness: 0.3,
            emissive: 0xffee00,
            emissiveIntensity: 0.5
        });
        
        const transitionMat = new THREE.MeshStandardMaterial({ 
            color: 0x00ff88, 
            roughness: 0.3,
            emissive: 0x00ff88,
            emissiveIntensity: 0.5
        });
        
        this.currentTrack.cones.forEach((coneData, i) => {
            const mat = coneData.type === 'apex' ? apexMat : 
                       coneData.type === 'transition' ? transitionMat : standardMat;
            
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
                coneData: coneData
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
        if (!container) return;
        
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
        if (!vehicle) return;
        if (!vehicle.position) return;
        
        const vehiclePos = vehicle.position;
        
        this.cones.forEach(cone => {
            if (cone.hit) return;
            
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
            cone.mesh.material.emissive.setHex(cone.type === 'apex' ? 0xffee00 : 
                                                cone.type === 'transition' ? 0x00ff88 : 0xff4400);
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
                // Add some rotation based on velocity
                cone.mesh.rotation.x += cone.body.velocity.x * delta * 0.5;
                cone.mesh.rotation.z += cone.body.velocity.z * delta * 0.5;
            }
        });
        
        // Check collisions
        this.checkConeCollisions(vehicle);
        
        // Check checkpoints
        this.checkCheckpoints(vehicle);
    }
    
    checkCheckpoints(vehicle) {
        // Simplified checkpoint system
        if (!vehicle) return;
        if (!vehicle.position) return;
        
        // Check if crossed start/finish
        const track = this.currentTrack;
        if (!track || !track.startPosition) return;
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
        this.currentCheckpoint = 0;
        this.lapStartTime = Date.now();
    }
}