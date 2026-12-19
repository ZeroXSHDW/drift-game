// Track Mesh Builder - Procedural track mesh generation from centerline with multiple surface materials
import * as THREE from 'three';
import { TrackSurfaceManager } from './TrackSurfaceManager.js';

export class TrackMeshBuilder {
    constructor(scene, trackSurfaceManager) {
        this.scene = scene;
        this.trackSurfaceManager = trackSurfaceManager;
        this.trackMesh = null;
        this.trackGroup = new THREE.Group();
        this.trackGroup.name = 'track_mesh';
        this.scene.add(this.trackGroup);
        
        // Mesh segments for different surface types
        this.surfaceMeshes = new Map();
        this.curbMeshes = [];
        this.barrierMeshes = [];
        this.environmentMeshes = [];
        
        // Material cache
        this.materials = new Map();
        this._initMaterials();
    }
    
    _initMaterials() {
        // Asphalt materials
        this.materials.set('asphalt_new', this._createAsphaltMaterial(0x1a1a1a, 0.15, 0.02));
        this.materials.set('asphalt_worn', this._createAsphaltMaterial(0x2a2a2a, 0.25, 0.03));
        this.materials.set('asphalt_cracked', this._createAsphaltMaterial(0x3a3a3a, 0.4, 0.05));
        
        // Concrete materials
        this.materials.set('concrete_smooth', this._createConcreteMaterial(0xaaaaaa, 0.1, 0.01));
        this.materials.set('concrete_rough', this._createConcreteMaterial(0x999999, 0.3, 0.02));
        this.materials.set('concrete_polished', this._createConcreteMaterial(0xcccccc, 0.05, 0.005));
        
        // Dirt/Gravel materials
        this.materials.set('dirt_packed', this._createDirtMaterial(0x8b7355, 0.7));
        this.materials.set('dirt_loose', this._createDirtMaterial(0xa08050, 0.85));
        this.materials.set('gravel', this._createGravelMaterial(0x777777));
        this.materials.set('sand', this._createDirtMaterial(0xe8dcc8, 0.6));
        
        // Grass materials
        this.materials.set('grass_short', this._createGrassMaterial(0x2d5a2d, 0.4));
        this.materials.set('grass_long', this._createGrassMaterial(0x1a4a1a, 0.6));
        this.materials.set('grass_wet', this._createGrassMaterial(0x1a3a1a, 0.5));
        
        // Special surfaces
        this.materials.set('rumble_strip', this._createRumbleStripMaterial());
        this.materials.set('kerb', this._createKerbMaterial());
        this.materials.set('painted_line', this._createPaintedLineMaterial());
        this.materials.set('tire_marks', this._createTireMarksMaterial());
        
        // Runoff materials
        this.materials.set('runoff_gravel', this._createGravelMaterial(0x888888));
        this.materials.set('runoff_asphalt', this._createAsphaltMaterial(0x3a3a3a, 0.5, 0.1));
        this.materials.set('runoff_grass', this._createGrassMaterial(0x2d4a2d, 0.7));
    }
    
    _createAsphaltMaterial(color, roughness, metalness) {
        return new THREE.MeshStandardMaterial({
            color,
            roughness,
            metalness,
            envMapIntensity: 0.3,
        });
    }
    
    _createConcreteMaterial(color, roughness, metalness) {
        return new THREE.MeshStandardMaterial({
            color,
            roughness,
            metalness,
            envMapIntensity: 0.2,
        });
    }
    
    _createDirtMaterial(color, roughness) {
        return new THREE.MeshStandardMaterial({
            color,
            roughness,
            metalness: 0.05,
            envMapIntensity: 0.1,
        });
    }
    
    _createGravelMaterial(color) {
        return new THREE.MeshStandardMaterial({
            color,
            roughness: 0.9,
            metalness: 0.1,
            envMapIntensity: 0.15,
        });
    }
    
    _createGrassMaterial(color, roughness) {
        return new THREE.MeshStandardMaterial({
            color,
            roughness,
            metalness: 0.02,
            envMapIntensity: 0.1,
        });
    }
    
    _createRumbleStripMaterial() {
        return new THREE.MeshStandardMaterial({
            color: 0xff3333,
            roughness: 0.8,
            metalness: 0.1,
            emissive: 0x330000,
            emissiveIntensity: 0.2,
            envMapIntensity: 0.3,
        });
    }
    
    _createKerbMaterial() {
        return new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.3,
            metalness: 0.2,
            envMapIntensity: 0.5,
        });
    }
    
    _createPaintedLineMaterial() {
        return new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.2,
            metalness: 0.1,
            emissive: 0x222222,
            emissiveIntensity: 0.3,
        });
    }
    
    _createTireMarksMaterial() {
        return new THREE.MeshStandardMaterial({
            color: 0x0a0a0a,
            roughness: 0.9,
            metalness: 0.05,
            transparent: true,
            opacity: 0.7,
            depthWrite: false,
        });
    }
    
    // Build track from centerline points
    buildTrack(trackId, centerline, trackWidth = 12, options = {}) {
        this.clearTrack();
        
        const {
            banking = 0,           // Superelevation angle (radians)
            elevation = null,      // Optional elevation array per point
            curbWidth = 0.6,       // Curb width on each side
            runoffWidth = 4,       // Runoff area width
            segmentLength = 2,     // Length of each segment
            resolution = 1,        // Cross-section resolution
            generateCurbs = true,
            generateRunoff = true,
            generateBarriers = true,
            generateEnvironment = true,
        } = options;
        
        // Get track layout from surface manager
        const layout = this.trackSurfaceManager.trackLayouts[trackId];
        const defaultSurface = layout?.default || 'asphalt_worn';
        
        // Build segments
        const segments = this._buildSegments(centerline, trackWidth, segmentLength, banking, elevation);
        
        // Create surface meshes per surface type
        this._createSurfaceMeshes(segments, layout, defaultSurface);
        
        // Create curbs
        if (generateCurbs) {
            this._createCurbs(segments, trackWidth, curbWidth);
        }
        
        // Create painted lines (center, edges)
        this._createPaintedLines(segments, trackWidth);
        
        // Create runoff areas
        if (generateRunoff) {
            this._createRunoff(segments, trackWidth, runoffWidth, defaultSurface);
        }
        
        // Create barriers
        if (generateBarriers) {
            this._createBarriers(segments, trackWidth + curbWidth + runoffWidth + 1);
        }
        
        // Create environment (grandstands, tire walls, buildings)
        if (generateEnvironment) {
            this._createEnvironment(segments, trackWidth + curbWidth + runoffWidth + 5, trackId);
        }
        
        // Create tire mark layer (dynamic, updated at runtime)
        this._createTireMarkLayer(centerline, trackWidth);
        
        return this.trackGroup;
    }
    
    _buildSegments(centerline, trackWidth, segmentLength, banking, elevation) {
        const segments = [];
        const halfWidth = trackWidth / 2;
        
        for (let i = 0; i < centerline.length - 1; i++) {
            const p1 = centerline[i];
            const p2 = centerline[i + 1];
            
            // Direction vector
            const dir = new THREE.Vector3().subVectors(p2, p1);
            const length = dir.length();
            dir.normalize();
            
            // Right vector (perpendicular to direction)
            const right = new THREE.Vector3(-dir.z, 0, dir.x);
            
            // Number of sub-segments
            const numSubSegments = Math.max(1, Math.ceil(length / segmentLength));
            
            for (let s = 0; s < numSubSegments; s++) {
                const t = s / numSubSegments;
                const tNext = (s + 1) / numSubSegments;
                
                const segStart = p1.clone().addScaledVector(dir, length * t);
                const segEnd = p1.clone().addScaledVector(dir, length * tNext);
                const segCenter = segStart.clone().lerp(segEnd, 0.5);
                
                // Elevation
                let elev = 0;
                if (elevation) {
                    elev = THREE.MathUtils.lerp(elevation[i], elevation[i + 1], t + 0.5 / numSubSegments);
                    segCenter.y = elev;
                    segStart.y = elev;
                    segEnd.y = elev;
                }
                
                // Banking
                const bankAngle = typeof banking === 'function' ? banking(segCenter) : banking;
                
                segments.push({
                    start: segStart,
                    end: segEnd,
                    center: segCenter,
                    direction: dir.clone(),
                    right: right.clone(),
                    length: segEnd.distanceTo(segStart),
                    width: trackWidth,
                    banking: bankAngle,
                    index: segments.length,
                });
            }
        }
        
        return segments;
    }
    
    _createSurfaceMeshes(segments, layout, defaultSurface) {
        // Group segments by surface type
        const surfaceGroups = new Map();
        
        segments.forEach(seg => {
            // Determine surface type at this segment
            let surfaceType = defaultSurface;
            if (layout && layout.zones) {
                for (const zone of layout.zones) {
                    if (this._pointInBounds(seg.center, zone.bounds)) {
                        surfaceType = zone.surface;
                        break;
                    }
                }
            }
            
            if (!surfaceGroups.has(surfaceType)) {
                surfaceGroups.set(surfaceType, []);
            }
            surfaceGroups.get(surfaceType).push(seg);
        });
        
        // Create mesh for each surface type
        surfaceGroups.forEach((segs, surfaceType) => {
            const mesh = this._createSurfaceMesh(segs, surfaceType);
            if (mesh) {
                this.trackGroup.add(mesh);
                this.surfaceMeshes.set(surfaceType, mesh);
            }
        });
    }
    
    _createSurfaceMesh(segments, surfaceType) {
        if (segments.length === 0) return null;
        
        const material = this.materials.get(surfaceType) || this.materials.get('asphalt_worn');
        const geometry = new THREE.BufferGeometry();
        
        const positions = [];
        const normals = [];
        const uvs = [];
        const indices = [];
        
        let vertexIndex = 0;
        
        segments.forEach((seg, i) => {
            const halfWidth = seg.width / 2;
            const bankAngle = seg.banking;
            
            // Calculate banking rotation
            const cosBank = Math.cos(bankAngle);
            const sinBank = Math.sin(bankAngle);
            
            // Four corners of the segment
            const right = seg.right.clone();
            const up = new THREE.Vector3(0, cosBank, sinBank).normalize();
            const rightBanked = right.clone().multiplyScalar(cosBank);
            
            const v1 = seg.start.clone().addScaledVector(rightBanked, -halfWidth).addScaledVector(up, sinBank * halfWidth);
            const v2 = seg.start.clone().addScaledVector(rightBanked, halfWidth).addScaledVector(up, -sinBank * halfWidth);
            const v3 = seg.end.clone().addScaledVector(rightBanked, halfWidth).addScaledVector(up, -sinBank * halfWidth);
            const v4 = seg.end.clone().addScaledVector(rightBanked, -halfWidth).addScaledVector(up, sinBank * halfWidth);
            
            // Add vertices
            [v1, v2, v3, v4].forEach(v => {
                positions.push(v.x, v.y, v.z);
                normals.push(0, 1, 0); // Will be recalculated
            });
            
            // UVs (stretch along track)
            const v = i / segments.length;
            uvs.push(0, v, 1, v, 1, v + 1/segments.length, 0, v + 1/segments.length);
            
            // Indices (two triangles per quad)
            const base = vertexIndex;
            indices.push(base, base + 1, base + 2);
            indices.push(base, base + 2, base + 3);
            
            vertexIndex += 4;
        });
        
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        
        const mesh = new THREE.Mesh(geometry, material);
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        mesh.userData = { surfaceType };
        
        return mesh;
    }
    
    _createCurbs(segments, trackWidth, curbWidth) {
        const halfWidth = trackWidth / 2;
        const curbGeometry = new THREE.BoxGeometry(curbWidth, 0.15, 1);
        const curbMaterial = this.materials.get('kerb');
        
        segments.forEach((seg, i) => {
            if (i % 2 === 0) return; // Skip every other for gap
            
            const right = seg.right.clone();
            const bankAngle = seg.banking;
            const cosBank = Math.cos(bankAngle);
            const sinBank = Math.sin(bankAngle);
            const up = new THREE.Vector3(0, cosBank, sinBank).normalize();
            
            // Left curb
            const leftPos = seg.center.clone()
                .addScaledVector(right, -(halfWidth + curbWidth/2))
                .addScaledVector(up, 0.15/2 + sinBank * halfWidth);
            
            const leftCurb = new THREE.Mesh(curbGeometry, curbMaterial);
            leftCurb.position.copy(leftPos);
            leftCurb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), seg.direction);
            leftCurb.rotateX(bankAngle);
            leftCurb.castShadow = true;
            leftCurb.receiveShadow = true;
            this.trackGroup.add(leftCurb);
            this.curbMeshes.push(leftCurb);
            
            // Right curb
            const rightPos = seg.center.clone()
                .addScaledVector(right, halfWidth + curbWidth/2)
                .addScaledVector(up, 0.15/2 - sinBank * halfWidth);
            
            const rightCurb = new THREE.Mesh(curbGeometry, curbMaterial);
            rightCurb.position.copy(rightPos);
            rightCurb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), seg.direction);
            rightCurb.rotateX(bankAngle);
            rightCurb.castShadow = true;
            rightCurb.receiveShadow = true;
            this.trackGroup.add(rightCurb);
            this.curbMeshes.push(rightCurb);
        });
    }
    
    _createPaintedLines(segments, trackWidth) {
        const halfWidth = trackWidth / 2;
        const lineMaterial = this.materials.get('painted_line');
        const lineHeight = 0.02;
        
        // Center line (dashed)
        segments.forEach((seg, i) => {
            if (i % 6 < 3) { // Dashed pattern
                const lineGeo = new THREE.BoxGeometry(0.15, lineHeight, seg.length);
                const line = new THREE.Mesh(lineGeo, lineMaterial);
                line.position.copy(seg.center);
                line.position.y += lineHeight/2 + 0.001;
                line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), seg.direction);
                line.rotateX(seg.banking);
                line.renderOrder = 1;
                this.trackGroup.add(line);
            }
        });
        
        // Edge lines (solid)
        const edgeMaterial = this.materials.get('painted_line');
        const edgeGeo = new THREE.BoxGeometry(0.1, lineHeight, 1);
        
        segments.forEach(seg => {
            const right = seg.right.clone();
            const bankAngle = seg.banking;
            const cosBank = Math.cos(bankAngle);
            const sinBank = Math.sin(bankAngle);
            const up = new THREE.Vector3(0, cosBank, sinBank).normalize();
            
            // Left edge
            const leftPos = seg.center.clone()
                .addScaledVector(right, -halfWidth)
                .addScaledVector(up, lineHeight/2 + sinBank * halfWidth);
            
            const leftLine = new THREE.Mesh(edgeGeo.clone(), edgeMaterial);
            leftLine.position.copy(leftPos);
            leftLine.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), seg.direction);
            leftLine.rotateX(bankAngle);
            leftLine.scale.z = seg.length;
            leftLine.renderOrder = 1;
            this.trackGroup.add(leftLine);
            
            // Right edge
            const rightPos = seg.center.clone()
                .addScaledVector(right, halfWidth)
                .addScaledVector(up, lineHeight/2 - sinBank * halfWidth);
            
            const rightLine = new THREE.Mesh(edgeGeo.clone(), edgeMaterial);
            rightLine.position.copy(rightPos);
            rightLine.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), seg.direction);
            rightLine.rotateX(bankAngle);
            rightLine.scale.z = seg.length;
            rightLine.renderOrder = 1;
            this.trackGroup.add(rightLine);
        });
    }
    
    _createRunoff(segments, trackWidth, runoffWidth, defaultSurface) {
        const halfWidth = trackWidth / 2;
        const runoffMaterial = this.materials.get('runoff_' + defaultSurface) || this.materials.get('runoff_asphalt');
        const runoffHeight = -0.05; // Slightly below track
        
        segments.forEach(seg => {
            const right = seg.right.clone();
            const bankAngle = seg.banking;
            const cosBank = Math.cos(bankAngle);
            const sinBank = Math.sin(bankAngle);
            const up = new THREE.Vector3(0, cosBank, sinBank).normalize();
            
            // Left runoff
            const leftPos = seg.center.clone()
                .addScaledVector(right, -(halfWidth + runoffWidth/2))
                .addScaledVector(up, runoffHeight + sinBank * (halfWidth + runoffWidth/2));
            
            const leftRunoff = new THREE.Mesh(
                new THREE.BoxGeometry(runoffWidth, 0.1, seg.length),
                runoffMaterial
            );
            leftRunoff.position.copy(leftPos);
            leftRunoff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), seg.direction);
            leftRunoff.rotateX(bankAngle);
            leftRunoff.receiveShadow = true;
            this.trackGroup.add(leftRunoff);
            
            // Right runoff
            const rightPos = seg.center.clone()
                .addScaledVector(right, halfWidth + runoffWidth/2)
                .addScaledVector(up, runoffHeight - sinBank * (halfWidth + runoffWidth/2));
            
            const rightRunoff = new THREE.Mesh(
                new THREE.BoxGeometry(runoffWidth, 0.1, seg.length),
                runoffMaterial
            );
            rightRunoff.position.copy(rightPos);
            rightRunoff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), seg.direction);
            rightRunoff.rotateX(bankAngle);
            rightRunoff.receiveShadow = true;
            this.trackGroup.add(rightRunoff);
        });
    }
    
    _createBarriers(segments, distanceFromCenter) {
        const barrierMaterial = new THREE.MeshStandardMaterial({
            color: 0x333333,
            roughness: 0.7,
            metalness: 0.3,
        });
        
        const postGeo = new THREE.CylinderGeometry(0.15, 0.15, 1.2, 8);
        const railGeo = new THREE.BoxGeometry(0.2, 0.3, 1);
        const postMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 });
        const railMat = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.6 });
        
        segments.forEach((seg, i) => {
            if (i % 4 !== 0) return; // Posts every 4 segments
            
            const right = seg.right.clone();
            const bankAngle = seg.banking;
            
            // Left barrier
            const leftPos = seg.center.clone().addScaledVector(right, -distanceFromCenter);
            leftPos.y += 0.6;
            
            const leftPost = new THREE.Mesh(postGeo, postMat);
            leftPost.position.copy(leftPost);
            leftPost.castShadow = true;
            this.trackGroup.add(leftPost);
            this.barrierMeshes.push(leftPost);
            
            // Right barrier
            const rightPos = seg.center.clone().addScaledVector(right, distanceFromCenter);
            rightPos.y += 0.6;
            
            const rightPost = new THREE.Mesh(postGeo, postMat);
            rightPost.position.copy(rightPost);
            rightPost.castShadow = true;
            this.trackGroup.add(rightPost);
            this.barrierMeshes.push(rightPost);
            
            // Rails between posts (simplified)
        });
    }
    
    _createEnvironment(segments, distanceFromCenter, trackId) {
        // Environment objects based on track type
        const envConfigs = {
            drift_course_1: { // Harbor
                objects: ['container', 'crane', 'warehouse', 'ship'],
                colors: [0x888888, 0xcc6600, 0x444466, 0x224488],
            },
            drift_course_2: { // Mountain
                objects: ['tree', 'rock', 'guardrail', 'sign'],
                colors: [0x2d5a2d, 0x666666, 0x888888, 0xffff00],
            },
            drift_course_3: { // Industrial
                objects: ['tank', 'pipe', 'warehouse', 'chimney'],
                colors: [0x888888, 0x555555, 0x666666, 0x999999],
            },
            drift_course_4: { // Airport
                objects: ['hangar', 'tower', 'radar', 'light'],
                colors: [0xaaaaaa, 0xffffff, 0xcccccc, 0xffff00],
            },
            drift_course_5: { // City
                objects: ['building', 'billboard', 'lightpole', 'fence'],
                colors: [0x333355, 0xff6600, 0x888888, 0x444444],
            },
        };
        
        const config = envConfigs[trackId] || { objects: ['generic'], colors: [0x888888] };
        
        // Place environment objects at strategic points
        segments.forEach((seg, i) => {
            if (i % 20 !== 0) return; // Sparse placement
            
            const right = seg.right.clone();
            const side = Math.random() > 0.5 ? 1 : -1;
            const dist = distanceFromCenter + 5 + Math.random() * 15;
            const pos = seg.center.clone().addScaledVector(right, side * dist);
            pos.y = 0;
            
            const objType = config.objects[Math.floor(Math.random() * config.objects.length)];
            const color = config.colors[Math.floor(Math.random() * config.colors.length)];
            
            this._createEnvironmentObject(objType, pos, color, seg.direction);
        });
    }
    
    _createEnvironmentObject(type, position, color, direction) {
        let mesh;
        
        switch (type) {
            case 'container':
                mesh = new THREE.Mesh(
                    new THREE.BoxGeometry(6, 2.6, 12),
                    new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
                );
                mesh.position.copy(position);
                mesh.position.y = 1.3;
                mesh.rotation.y = Math.random() * Math.PI * 2;
                break;
                
            case 'warehouse':
                mesh = new THREE.Mesh(
                    new THREE.BoxGeometry(20, 8, 30),
                    new THREE.MeshStandardMaterial({ color, roughness: 0.6 })
                );
                mesh.position.copy(position);
                mesh.position.y = 4;
                break;
                
            case 'tree':
                const trunk = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.5, 0.8, 5, 8),
                    new THREE.MeshStandardMaterial({ color: 0x4a3728, roughness: 0.9 })
                );
                trunk.position.copy(position);
                trunk.position.y = 2.5;
                
                const leaves = new THREE.Mesh(
                    new THREE.ConeGeometry(3, 6, 8),
                    new THREE.MeshStandardMaterial({ color: 0x2d5a2d, roughness: 0.8 })
                );
                leaves.position.copy(position);
                leaves.position.y = 7;
                
                this.trackGroup.add(trunk);
                this.trackGroup.add(leaves);
                this.environmentMeshes.push(trunk, leaves);
                return;
                
            case 'building':
                mesh = new THREE.Mesh(
                    new THREE.BoxGeometry(15 + Math.random() * 10, 10 + Math.random() * 15, 15 + Math.random() * 10),
                    new THREE.MeshStandardMaterial({ color, roughness: 0.5 })
                );
                mesh.position.copy(position);
                mesh.position.y = mesh.geometry.parameters.height / 2;
                break;
                
            default:
                mesh = new THREE.Mesh(
                    new THREE.BoxGeometry(5, 5, 5),
                    new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
                );
                mesh.position.copy(position);
                mesh.position.y = 2.5;
        }
        
        if (mesh) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            this.trackGroup.add(mesh);
            this.environmentMeshes.push(mesh);
        }
    }
    
    _createTireMarkLayer(centerline, trackWidth) {
        // Dynamic tire mark mesh - updated at runtime
        const markGeometry = new THREE.BufferGeometry();
        const maxMarks = 5000;
        
        const positions = new Float32Array(maxMarks * 3);
        const colors = new Float32Array(maxMarks * 3);
        const alphas = new Float32Array(maxMarks);
        const sizes = new Float32Array(maxMarks);
        
        markGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
        markGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
        markGeometry.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1).setUsage(THREE.DynamicDrawUsage));
        markGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1).setUsage(THREE.DynamicDrawUsage));
        markGeometry.setDrawRange(0, 0);
        
        const markMaterial = new THREE.PointsMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 1,
            sizeAttenuation: false,
            depthWrite: false,
            blending: THREE.NormalBlending,
        });
        
        this.tireMarkPoints = new THREE.Points(markGeometry, markMaterial);
        this.tireMarkPoints.renderOrder = 2;
        this.tireMarkPoints.userData = { maxMarks, count: 0 };
        this.trackGroup.add(this.tireMarkPoints);
        
        this._tireMarkData = {
            positions,
            colors,
            alphas,
            sizes,
            count: 0,
            maxMarks,
        };
    }
    
    // Add tire mark at runtime
    addTireMark(position, intensity = 1, color = 0x0a0a0a, size = 0.3) {
        if (!this._tireMarkData) return;
        
        const { positions, colors, alphas, sizes, count, maxMarks } = this._tireMarkData;
        const idx = count % maxMarks;
        
        positions[idx * 3] = position.x;
        positions[idx * 3 + 1] = position.y + 0.02; // Slightly above surface
        positions[idx * 3 + 2] = position.z;
        
        const c = new THREE.Color(color);
        colors[idx * 3] = c.r;
        colors[idx * 3 + 1] = c.g;
        colors[idx * 3 + 2] = c.b;
        
        alphas[idx] = intensity * 0.8;
        sizes[idx] = size;
        
        this._tireMarkData.count = count + 1;
        this.tireMarkPoints.geometry.setDrawRange(0, Math.min(count + 1, maxMarks));
        this.tireMarkPoints.geometry.attributes.position.needsUpdate = true;
        this.tireMarkPoints.geometry.attributes.color.needsUpdate = true;
        this.tireMarkPoints.geometry.attributes.alpha.needsUpdate = true;
        this.tireMarkPoints.geometry.attributes.size.needsUpdate = true;
    }
    
    _pointInBounds(point, bounds) {
        return point.x >= bounds.min[0] && point.x <= bounds.max[0] &&
               point.z >= bounds.min[1] && point.z <= bounds.max[1];
    }
    
    clearTrack() {
        // Remove all meshes
        this.trackGroup.clear();
        this.surfaceMeshes.clear();
        this.curbMeshes = [];
        this.barrierMeshes = [];
        this.environmentMeshes = [];
        this.tireMarkPoints = null;
        this._tireMarkData = null;
    }
    
    getTrackGroup() {
        return this.trackGroup;
    }
}