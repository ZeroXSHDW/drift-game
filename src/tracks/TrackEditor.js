// Track Editor - Custom Track Creation with Spline-based Layout
// Supports: points, curves, banking, width, surface types, objects, checkpoints

import * as THREE from 'three';

export class TrackEditor {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.options = {
            gridSize: 1000,
            gridDivisions: 100,
            snapToGrid: true,
            gridSnapSize: 10,
            minPointDistance: 5,
            maxPoints: 200,
            ...options,
        };

        // Track data
        this.track = {
            id: 'custom_' + Date.now(),
            name: 'Custom Track',
            author: 'Player',
            description: '',
            points: [], // { x, y, z, width, banking, surfaceType, objects, checkpoint }
            spline: null,
            length: 0,
            boundingBox: new THREE.Box3(),
            startPosition: new THREE.Vector3(0, 0.5, 0),
            startRotation: new THREE.Quaternion(),
            sectorTriggers: [],
            pitLane: null,
            metadata: {
                created: Date.now(),
                modified: Date.now(),
                version: 1,
            },
        };

        // Editing state
        this.isEditing = false;
        this.selectedPointIndex = -1;
        this.hoveredPointIndex = -1;
        this.editMode = 'points'; // 'points', 'width', 'banking', 'surface', 'objects', 'checkpoints'
        this.tool = 'select'; // 'select', 'add', 'remove', 'move', 'rotate', 'scale'

        // Visual helpers
        this.helpers = new THREE.Group();
        this.helpers.name = 'TrackEditorHelpers';
        this.pointMarkers = [];
        this.splineVisual = null;
        this.widthVisual = null;
        this.bankingVisual = null;
        this.gridHelper = null;
        this.gizmo = null;

        // Undo/Redo
        this.history = [];
        this.historyIndex = -1;
        this.maxHistory = 50;

        // Preview
        this.previewVehicle = null;
        this.previewCamera = null;

        // Callbacks
        this.onChange = null;
        this.onSave = null;
        this.onTestDrive = null;
    }

    init() {
        this.createGrid();
        this.createHelpers();
        this.isEditing = true;
        console.warn('TrackEditor initialized');
    }

    createGrid() {
        const size = this.options.gridSize;
        const divisions = this.options.gridDivisions;
        this.gridHelper = new THREE.GridHelper(size, divisions, 0x444466, 0x222244);
        this.gridHelper.position.y = -0.1;
        this.helpers.add(this.gridHelper);

        // Center marker
        const centerGeo = new THREE.RingGeometry(5, 6, 32);
        const centerMat = new THREE.MeshBasicMaterial({
            color: 0x00ff00,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.5,
        });
        this.centerMarker = new THREE.Mesh(centerGeo, centerMat);
        this.centerMarker.rotation.x = -Math.PI / 2;
        this.helpers.add(this.centerMarker);
    }

    createHelpers() {
        // Point markers group
        this.pointMarkersGroup = new THREE.Group();
        this.pointMarkersGroup.name = 'PointMarkers';
        this.helpers.add(this.pointMarkersGroup);

        // Spline visual
        const splineGeo = new THREE.BufferGeometry();
        this.splineVisual = new THREE.Line(
            splineGeo,
            new THREE.LineBasicMaterial({
                color: 0x00ffff,
                linewidth: 3,
                transparent: true,
                opacity: 0.8,
            })
        );
        this.splineVisual.name = 'SplineVisual';
        this.helpers.add(this.splineVisual);

        // Width visual (side lines)
        const widthGeo = new THREE.BufferGeometry();
        this.widthVisual = new THREE.LineSegments(
            widthGeo,
            new THREE.LineBasicMaterial({
                color: 0xffff00,
                linewidth: 2,
                transparent: true,
                opacity: 0.6,
            })
        );
        this.widthVisual.name = 'WidthVisual';
        this.helpers.add(this.widthVisual);

        // Banking visual
        const bankGeo = new THREE.BufferGeometry();
        this.bankingVisual = new THREE.Line(
            bankGeo,
            new THREE.LineBasicMaterial({
                color: 0xff8800,
                linewidth: 2,
                transparent: true,
                opacity: 0.5,
            })
        );
        this.bankingVisual.name = 'BankingVisual';
        this.helpers.add(this.bankingVisual);

        // Gizmo for selected point
        this.createGizmo();

        this.scene.add(this.helpers);
    }

    createGizmo() {
        this.gizmo = new THREE.Group();
        this.gizmo.name = 'TrackGizmo';
        this.gizmo.visible = false;

        // Translation arrows
        const arrowGeo = new THREE.ConeGeometry(0.3, 1, 8);
        const colors = [0xff0000, 0x00ff00, 0x0000ff];
        const axes = [
            new THREE.Vector3(1, 0, 0),
            new THREE.Vector3(0, 1, 0),
            new THREE.Vector3(0, 0, 1),
        ];

        axes.forEach((axis, i) => {
            const arrow = new THREE.Mesh(
                arrowGeo,
                new THREE.MeshBasicMaterial({ color: colors[i], transparent: true, opacity: 0.8 })
            );
            arrow.position.copy(axis).multiplyScalar(2);
            arrow.lookAt(new THREE.Vector3(0, 0, 0));
            arrow.rotateX(Math.PI / 2);
            arrow.userData.axis = axis;
            arrow.userData.type = 'translate';
            this.gizmo.add(arrow);
        });

        // Rotation rings
        const ringGeo = new THREE.RingGeometry(1.5, 1.7, 32);
        axes.forEach((axis, i) => {
            const ring = new THREE.Mesh(
                ringGeo,
                new THREE.MeshBasicMaterial({
                    color: colors[i],
                    side: THREE.DoubleSide,
                    transparent: true,
                    opacity: 0.5,
                })
            );
            if (axis.x) {
                ring.rotation.y = Math.PI / 2;
            }
            if (axis.y) {
                ring.rotation.x = -Math.PI / 2;
            }
            ring.userData.axis = axis;
            ring.userData.type = 'rotate';
            this.gizmo.add(ring);
        });

        // Scale handles
        const boxGeo = new THREE.BoxGeometry(0.4, 0.4, 0.4);
        axes.forEach((axis, i) => {
            const handle = new THREE.Mesh(
                boxGeo,
                new THREE.MeshBasicMaterial({ color: colors[i], transparent: true, opacity: 0.8 })
            );
            handle.position.copy(axis).multiplyScalar(2.5);
            handle.userData.axis = axis;
            handle.userData.type = 'scale';
            this.gizmo.add(handle);
        });

        this.helpers.add(this.gizmo);
    }

    // Point Management
    addPoint(worldPosition, options = {}) {
        if (this.track.points.length >= this.options.maxPoints) {
            console.warn('Max points reached');
            return -1;
        }

        // Snap to grid
        const pos = worldPosition.clone();
        if (this.options.snapToGrid) {
            const snap = this.options.gridSnapSize;
            pos.x = Math.round(pos.x / snap) * snap;
            pos.z = Math.round(pos.z / snap) * snap;
        }

        // Check minimum distance
        if (this.track.points.length > 0) {
            const lastPoint = this.track.points[this.track.points.length - 1];
            const dist = pos.distanceTo(new THREE.Vector3(lastPoint.x, lastPoint.y, lastPoint.z));
            if (dist < this.options.minPointDistance) {
                return -1;
            }
        }

        const point = {
            x: pos.x,
            y: pos.y || 0,
            z: pos.z,
            width: options.width || 12,
            banking: options.banking || 0,
            surfaceType: options.surfaceType || 'asphalt',
            objects: options.objects || [],
            checkpoint: options.checkpoint || false,
            checkpointIndex: -1,
            // Handles for curve control
            handleIn: options.handleIn || { x: 0, y: 0, z: -10 },
            handleOut: options.handleOut || { x: 0, y: 0, z: 10 },
            // Metadata
            id: 'pt_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
        };

        this.saveToHistory('addPoint', { index: this.track.points.length });
        this.track.points.push(point);
        this.updateVisuals();
        this.updateSpline();
        return this.track.points.length - 1;
    }

    removePoint(index) {
        if (index < 0 || index >= this.track.points.length) {
            return false;
        }
        if (this.track.points.length <= 4) {
            console.warn('Minimum 4 points required for a track');
            return false;
        }

        this.saveToHistory('removePoint', { index, point: { ...this.track.points[index] } });
        this.track.points.splice(index, 1);
        this.selectedPointIndex = -1;
        this.updateVisuals();
        this.updateSpline();
        return true;
    }

    movePoint(index, newPosition) {
        if (index < 0 || index >= this.track.points.length) {
            return false;
        }

        const pos = newPosition.clone();
        if (this.options.snapToGrid) {
            const snap = this.options.gridSnapSize;
            pos.x = Math.round(pos.x / snap) * snap;
            pos.z = Math.round(pos.z / snap) * snap;
        }

        this.saveToHistory('movePoint', { index, oldPos: { ...this.track.points[index] } });
        this.track.points[index].x = pos.x;
        this.track.points[index].y = pos.y;
        this.track.points[index].z = pos.z;
        this.updateVisuals();
        this.updateSpline();
        return true;
    }

    setPointProperty(index, property, value) {
        if (index < 0 || index >= this.track.points.length) {
            return false;
        }
        if (!this.track.points[index].hasOwnProperty(property)) {
            return false;
        }

        this.saveToHistory('setProperty', {
            index,
            property,
            oldValue: this.track.points[index][property],
        });
        this.track.points[index][property] = value;
        this.updateVisuals();
        if (property === 'width' || property === 'banking') {
            this.updateSpline();
        }
        return true;
    }

    insertPoint(index, worldPosition) {
        if (index < 0 || index > this.track.points.length) {
            return -1;
        }
        return this.addPoint(worldPosition); // Simplified - adds to end
    }

    // Spline Generation
    updateSpline() {
        const points = this.track.points;
        if (points.length < 2) {
            return;
        }

        // Create Catmull-Rom spline for smooth curves
        const vectors = points.map(p => new THREE.Vector3(p.x, p.y, p.z));
        this.track.spline = new THREE.CatmullRomCurve3(vectors, true, 'centripetal', 0.5); // Closed loop

        // Calculate track length
        const divisions = Math.max(points.length * 20, 100);
        this.track.length = this.track.spline.getLength(divisions);

        // Update start position/rotation
        const startPoint = this.track.spline.getPoint(0);
        const nextPoint = this.track.spline.getPoint(1 / divisions);
        this.track.startPosition.copy(startPoint);
        this.track.startPosition.y = 0.5;

        const dir = nextPoint.clone().sub(startPoint).normalize();
        this.track.startRotation.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);

        // Generate sector triggers (3 sectors)
        this.track.sectorTriggers = [
            { sector: 1, distance: this.track.length / 3 },
            { sector: 2, distance: (this.track.length * 2) / 3 },
            { sector: 3, distance: this.track.length },
        ];

        // Update bounding box
        this.track.boundingBox.makeEmpty();
        points.forEach(p => this.track.boundingBox.expandByPoint(new THREE.Vector3(p.x, p.y, p.z)));
        this.track.boundingBox.expandByScalar(50); // Padding

        this.updateSplineVisual();
        this.updateWidthVisual();
        this.updateBankingVisual();

        if (this.onChange) {
            this.onChange(this.getTrackData());
        }
    }

    updateSplineVisual() {
        if (!this.track.spline) {
            return;
        }

        const divisions = Math.max(this.track.points.length * 20, 200);
        const positions = [];

        for (let i = 0; i <= divisions; i++) {
            const t = i / divisions;
            const point = this.track.spline.getPoint(t);
            positions.push(point.x, point.y + 0.1, point.z);
        }

        const geometry = this.splineVisual.geometry;
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.attributes.position.needsUpdate = true;
        geometry.setDrawRange(0, positions.length / 3);
    }

    updateWidthVisual() {
        if (!this.track.spline) {
            return;
        }

        const divisions = Math.max(this.track.points.length * 20, 200);
        const positions = [];

        for (let i = 0; i <= divisions; i++) {
            const t = i / divisions;
            const point = this.track.spline.getPoint(t);
            const tangent = this.track.spline.getTangent(t);
            const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

            // Get interpolated width
            const width = this.getInterpolatedWidth(t);

            const left = point.clone().add(normal.clone().multiplyScalar(width / 2));
            const right = point.clone().sub(normal.clone().multiplyScalar(width / 2));
            left.y += 0.1;
            right.y += 0.1;

            positions.push(left.x, left.y, left.z);
            positions.push(right.x, right.y, right.z);
        }

        const geometry = this.widthVisual.geometry;
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.attributes.position.needsUpdate = true;
        geometry.setDrawRange(0, positions.length / 3);
    }

    updateBankingVisual() {
        if (!this.track.spline) {
            return;
        }

        const divisions = Math.max(this.track.points.length * 20, 200);
        const positions = [];

        for (let i = 0; i <= divisions; i++) {
            const t = i / divisions;
            const point = this.track.spline.getPoint(t);
            const banking = this.getInterpolatedBanking(t);

            // Visualize banking as height offset on outer edge
            const tangent = this.track.spline.getTangent(t);
            const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
            const width = this.getInterpolatedWidth(t);

            const outerEdge = point.clone().add(normal.clone().multiplyScalar(width / 2));
            outerEdge.y += Math.tan(banking) * (width / 2) + 0.1;

            positions.push(outerEdge.x, outerEdge.y, outerEdge.z);
        }

        const geometry = this.bankingVisual.geometry;
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.attributes.position.needsUpdate = true;
        geometry.setDrawRange(0, positions.length / 3);
    }

    getInterpolatedWidth(t) {
        const points = this.track.points;
        if (points.length === 0) {
            return 12;
        }

        const index = t * (points.length - 1);
        const i0 = Math.floor(index);
        const i1 = Math.min(i0 + 1, points.length - 1);
        const localT = index - i0;

        return THREE.MathUtils.lerp(points[i0].width, points[i1].width, localT);
    }

    getInterpolatedBanking(t) {
        const points = this.track.points;
        if (points.length === 0) {
            return 0;
        }

        const index = t * (points.length - 1);
        const i0 = Math.floor(index);
        const i1 = Math.min(i0 + 1, points.length - 1);
        const localT = index - i0;

        return THREE.MathUtils.lerp(points[i0].banking, points[i1].banking, localT);
    }

    getInterpolatedSurface(t) {
        const points = this.track.points;
        if (points.length === 0) {
            return 'asphalt';
        }

        const index = t * (points.length - 1);
        const i0 = Math.floor(index);
        return points[i0].surfaceType;
    }

    // Visual Updates
    updateVisuals() {
        // Update point markers
        this.pointMarkersGroup.clear();
        this.pointMarkers = [];

        this.track.points.forEach((point, index) => {
            const marker = this.createPointMarker(point, index);
            this.pointMarkersGroup.add(marker);
            this.pointMarkers.push(marker);
        });

        // Update gizmo
        this.updateGizmo();
    }

    createPointMarker(point, index) {
        const group = new THREE.Group();
        group.userData.pointIndex = index;

        // Main marker
        const isSelected = index === this.selectedPointIndex;
        const isHovered = index === this.hoveredPointIndex;

        let color = 0x00ffff;
        if (isSelected) {
            color = 0xff0000;
        } else if (isHovered) {
            color = 0xffff00;
        } else if (point.checkpoint) {
            color = 0x00ff00;
        }

        const size = isSelected ? 1.2 : isHovered ? 1.0 : 0.8;

        // Pillar
        const pillarGeo = new THREE.CylinderGeometry(size * 0.3, size * 0.5, 2, 8);
        const pillarMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 });
        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.set(point.x, 1, point.z);
        group.add(pillar);

        // Top marker
        const topGeo = new THREE.SphereGeometry(size * 0.4, 8, 8);
        const top = new THREE.Mesh(
            topGeo,
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 })
        );
        top.position.set(point.x, 2.2, point.z);
        group.add(top);

        // Width ring
        const ringGeo = new THREE.RingGeometry(point.width / 2 - 0.2, point.width / 2, 32);
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0xffff00,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.3,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(point.x, 0.1, point.z);
        ring.rotation.x = -Math.PI / 2;
        group.add(ring);

        // Banking indicator
        if (point.banking !== 0) {
            const bankGeo = new THREE.BoxGeometry(
                0.2,
                (Math.abs(Math.tan(point.banking)) * point.width) / 2,
                point.width
            );
            const bankMat = new THREE.MeshBasicMaterial({
                color: 0xff8800,
                transparent: true,
                opacity: 0.5,
            });
            const bank = new THREE.Mesh(bankGeo, bankMat);
            bank.position.set(point.x, (Math.tan(point.banking) * point.width) / 4, point.z);
            group.add(bank);
        }

        // Checkpoint marker
        if (point.checkpoint) {
            const cpGeo = new THREE.BoxGeometry(4, 3, 0.2);
            const cpMat = new THREE.MeshBasicMaterial({
                color: 0x00ff00,
                transparent: true,
                opacity: 0.5,
            });
            const cp = new THREE.Mesh(cpGeo, cpMat);
            cp.position.set(point.x, 1.5, point.z);
            group.add(cp);

            // Number
            const sprite = this.createTextSprite((point.checkpointIndex + 1).toString(), {
                fontsize: 24,
                color: 0x00ff00,
            });
            sprite.position.set(point.x, 4, point.z);
            group.add(sprite);
        }

        return group;
    }

    createTextSprite(text, params) {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        ctx.font = `bold ${params.fontsize || 24}px Arial`;
        ctx.fillStyle = '#' + params.color.toString(16).padStart(6, '0');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 64, 32);

        const texture = new THREE.CanvasTexture(canvas);
        const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
        const sprite = new THREE.Sprite(material);
        sprite.scale.set(4, 2, 1);
        return sprite;
    }

    updateGizmo() {
        if (this.selectedPointIndex >= 0 && this.track.points[this.selectedPointIndex]) {
            const point = this.track.points[this.selectedPointIndex];
            this.gizmo.position.set(point.x, point.y + 1, point.z);
            this.gizmo.visible = true;
        } else {
            this.gizmo.visible = false;
        }
    }

    // Selection
    selectPoint(index) {
        this.selectedPointIndex = index;
        this.updateVisuals();
        this.updateGizmo();
    }

    hoverPoint(index) {
        this.hoveredPointIndex = index;
        this.updateVisuals();
    }

    clearSelection() {
        this.selectedPointIndex = -1;
        this.updateVisuals();
        this.updateGizmo();
    }

    // Track Generation (for gameplay)
    generateTrackMesh() {
        if (!this.track.spline || this.track.points.length < 4) {
            return null;
        }

        const group = new THREE.Group();
        group.name = 'GeneratedTrack';

        const divisions = Math.max(this.track.points.length * 30, 300);
        const segments = [];

        // Generate track segments
        for (let i = 0; i < divisions; i++) {
            const t0 = i / divisions;
            const t1 = (i + 1) / divisions;

            const p0 = this.track.spline.getPoint(t0);
            const p1 = this.track.spline.getPoint(t1);
            const tan0 = this.track.spline.getTangent(t0);
            const tan1 = this.track.spline.getTangent(t1);

            const n0 = new THREE.Vector3(-tan0.z, 0, tan0.x).normalize();
            const n1 = new THREE.Vector3(-tan1.z, 0, tan1.x).normalize();

            const w0 = this.getInterpolatedWidth(t0) / 2;
            const w1 = this.getInterpolatedWidth(t1) / 2;
            const b0 = this.getInterpolatedBanking(t0);
            const b1 = this.getInterpolatedBanking(t1);

            // Calculate 4 corners with banking
            const height0 = Math.tan(b0) * w0;
            const height1 = Math.tan(b1) * w1;

            const corners0 = [
                p0.clone().add(n0.clone().multiplyScalar(w0)).setY(height0),
                p0.clone().sub(n0.clone().multiplyScalar(w0)).setY(-height0),
            ];
            const corners1 = [
                p1.clone().add(n1.clone().multiplyScalar(w1)).setY(height1),
                p1.clone().sub(n1.clone().multiplyScalar(w1)).setY(-height1),
            ];

            // Create segment geometry
            const segGeo = new THREE.BufferGeometry();
            const vertices = [
                // Road surface (2 triangles per segment)
                corners0[0].x,
                corners0[0].y,
                corners0[0].z,
                corners0[1].x,
                corners0[1].y,
                corners0[1].z,
                corners1[1].x,
                corners1[1].y,
                corners1[1].z,
                corners1[1].x,
                corners1[1].y,
                corners1[1].z,
                corners1[0].x,
                corners1[0].y,
                corners1[0].z,
                corners0[0].x,
                corners0[0].y,
                corners0[0].z,
            ];
            segGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
            segGeo.computeVertexNormals();

            // UV for texture mapping
            const uvs = [
                0,
                i / divisions,
                1,
                i / divisions,
                1,
                (i + 1) / divisions,
                1,
                (i + 1) / divisions,
                0,
                (i + 1) / divisions,
                0,
                i / divisions,
            ];
            segGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

            const surfaceType = this.getInterpolatedSurface(t0);
            const material = this.getSurfaceMaterial(surfaceType);
            const segment = new THREE.Mesh(segGeo, material);
            segment.receiveShadow = true;
            segment.castShadow = true;
            group.add(segment);
            segments.push(segment);
        }

        // Add curbs/barriers
        this.addCurbsAndBarriers(group, divisions);

        // Add objects
        this.addTrackObjects(group);

        // Add checkpoint markers
        this.addCheckpointMarkers(group);

        this.track.mesh = group;
        return group;
    }

    getSurfaceMaterial(type) {
        const materials = {
            asphalt: new THREE.MeshStandardMaterial({
                color: 0x2a2a2a,
                roughness: 0.9,
                metalness: 0.1,
            }),
            concrete: new THREE.MeshStandardMaterial({
                color: 0x555555,
                roughness: 0.8,
                metalness: 0.05,
            }),
            wet_asphalt: new THREE.MeshStandardMaterial({
                color: 0x1a1a2a,
                roughness: 0.3,
                metalness: 0.3,
            }),
            gravel: new THREE.MeshStandardMaterial({
                color: 0x887755,
                roughness: 1.0,
                metalness: 0,
            }),
            grass: new THREE.MeshStandardMaterial({
                color: 0x225522,
                roughness: 1.0,
                metalness: 0,
            }),
            dirt: new THREE.MeshStandardMaterial({ color: 0x664422, roughness: 1.0, metalness: 0 }),
            kerb: new THREE.MeshStandardMaterial({ color: 0xff0000, roughness: 0.7, metalness: 0 }),
            rumble_strip: new THREE.MeshStandardMaterial({
                color: 0xffffff,
                roughness: 0.5,
                metalness: 0.1,
            }),
            ice: new THREE.MeshStandardMaterial({
                color: 0x88ffff,
                roughness: 0.1,
                metalness: 0.5,
            }),
        };
        return materials[type] || materials.asphalt;
    }

    addCurbsAndBarriers(group, divisions) {
        // Add curbs on edges
        const curbGeo = new THREE.BoxGeometry(0.3, 0.15, 1);
        const curbMat = new THREE.MeshStandardMaterial({ color: 0xff0000, roughness: 0.7 });

        for (let i = 0; i < divisions; i += 5) {
            // Every 5 segments
            const t = i / divisions;
            const point = this.track.spline.getPoint(t);
            const tangent = this.track.spline.getTangent(t);
            const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
            const width = this.getInterpolatedWidth(t) / 2;

            // Left curb
            const leftCurb = new THREE.Mesh(curbGeo, curbMat);
            leftCurb.position.copy(point).add(normal.clone().multiplyScalar(width + 0.15));
            leftCurb.position.y = 0.075;
            leftCurb.lookAt(point.clone().add(tangent));
            leftCurb.rotateY(Math.PI / 2);
            group.add(leftCurb);

            // Right curb
            const rightCurb = new THREE.Mesh(curbGeo, curbMat);
            rightCurb.position.copy(point).sub(normal.clone().multiplyScalar(width + 0.15));
            rightCurb.position.y = 0.075;
            rightCurb.lookAt(point.clone().add(tangent));
            rightCurb.rotateY(Math.PI / 2);
            group.add(rightCurb);
        }
    }

    addTrackObjects(group) {
        // Add objects from point data
        this.track.points.forEach((point, _index) => {
            if (point.objects && point.objects.length > 0) {
                point.objects.forEach(obj => {
                    const objMesh = this.createObjectMesh(obj);
                    if (objMesh) {
                        objMesh.position.set(
                            point.x + (obj.offsetX || 0),
                            obj.offsetY || 0,
                            point.z + (obj.offsetZ || 0)
                        );
                        objMesh.rotation.y = obj.rotationY || 0;
                        objMesh.scale.setScalar(obj.scale || 1);
                        group.add(objMesh);
                    }
                });
            }
        });
    }

    createObjectMesh(obj) {
        // Simple object creation based on type
        const types = {
            cone: () =>
                new THREE.Mesh(
                    new THREE.ConeGeometry(0.5, 1.2, 8),
                    new THREE.MeshStandardMaterial({ color: 0xff6600 })
                ),
            tire_stack: () =>
                new THREE.Mesh(
                    new THREE.CylinderGeometry(0.8, 0.8, 2, 16),
                    new THREE.MeshStandardMaterial({ color: 0x111111 })
                ),
            barrier: () =>
                new THREE.Mesh(
                    new THREE.BoxGeometry(4, 1, 0.5),
                    new THREE.MeshStandardMaterial({ color: 0x333333 })
                ),
            light_pole: () => {
                const pole = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.1, 0.15, 8, 8),
                    new THREE.MeshStandardMaterial({ color: 0x888888 })
                );
                const light = new THREE.Mesh(
                    new THREE.SphereGeometry(0.5, 8, 8),
                    new THREE.MeshStandardMaterial({
                        color: 0xffffee,
                        emissive: 0xffffee,
                        emissiveIntensity: 2,
                    })
                );
                light.position.y = 4;
                pole.add(light);
                return pole;
            },
            grandstand: () =>
                new THREE.Mesh(
                    new THREE.BoxGeometry(20, 10, 8),
                    new THREE.MeshStandardMaterial({ color: 0x444444 })
                ),
        };
        return types[obj.type] ? types[obj.type]() : null;
    }

    addCheckpointMarkers(group) {
        this.track.points.forEach((point, index) => {
            if (point.checkpoint) {
                // Start/finish line
                const lineGeo = new THREE.PlaneGeometry(point.width, 0.5);
                const lineMat = new THREE.MeshBasicMaterial({
                    color: index === 0 ? 0xffffff : 0x00ff00,
                    transparent: true,
                    opacity: 0.8,
                    side: THREE.DoubleSide,
                });
                const line = new THREE.Mesh(lineGeo, lineMat);
                line.position.set(point.x, 0.05, point.z);
                line.rotation.x = -Math.PI / 2;
                group.add(line);
            }
        });
    }

    // Test Drive
    async testDrive(vehicleSpecs) {
        if (this.onTestDrive) {
            await this.onTestDrive(this.getTrackData(), vehicleSpecs);
        }
    }

    // Save/Load
    getTrackData() {
        return {
            ...this.track,
            spline: null, // Don't serialize spline
            mesh: null,
            boundingBox: {
                min: this.track.boundingBox.min.toArray(),
                max: this.track.boundingBox.max.toArray(),
            },
        };
    }

    loadTrackData(data) {
        this.track = {
            ...data,
            boundingBox: new THREE.Box3(
                new THREE.Vector3().fromArray(data.boundingBox?.min || [0, 0, 0]),
                new THREE.Vector3().fromArray(data.boundingBox?.max || [0, 0, 0])
            ),
            spline: null,
            mesh: null,
        };
        this.updateVisuals();
        this.updateSpline();
    }

    saveToFile(filename = null) {
        const data = this.getTrackData();
        const json = JSON.stringify(data, null, 2);
        const name = filename || `${this.track.id}.json`;
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        URL.revokeObjectURL(url);

        if (this.onSave) {
            this.onSave(data);
        }
    }

    async loadFromFile(file) {
        const text = await file.text();
        const data = JSON.parse(text);
        this.loadTrackData(data);
    }

    // Undo/Redo
    saveToHistory(action, data) {
        this.history = this.history.slice(0, this.historyIndex + 1);
        this.history.push({ action, data, timestamp: Date.now() });
        if (this.history.length > this.maxHistory) {
            this.history.shift();
        } else {
            this.historyIndex++;
        }
    }

    undo() {
        if (this.historyIndex < 0) {
            return false;
        }
        const entry = this.history[this.historyIndex];
        this.revertAction(entry);
        this.historyIndex--;
        this.updateVisuals();
        this.updateSpline();
        return true;
    }

    redo() {
        if (this.historyIndex >= this.history.length - 1) {
            return false;
        }
        this.historyIndex++;
        const entry = this.history[this.historyIndex];
        this.replayAction(entry);
        this.updateVisuals();
        this.updateSpline();
        return true;
    }

    revertAction(entry) {
        switch (entry.action) {
            case 'addPoint':
                this.track.points.splice(entry.data.index, 1);
                break;
            case 'removePoint':
                this.track.points.splice(entry.data.index, 0, entry.data.point);
                break;
            case 'movePoint':
                Object.assign(this.track.points[entry.data.index], entry.data.oldPos);
                break;
            case 'setProperty':
                this.track.points[entry.data.index][entry.data.property] = entry.data.oldValue;
                break;
        }
    }

    replayAction(entry) {
        switch (entry.action) {
            case 'addPoint':
                this.track.points.splice(entry.data.index, 0, entry.data.point);
                break;
            case 'removePoint':
                this.track.points.splice(entry.data.index, 1);
                break;
            case 'movePoint':
                // Position already updated
                break;
            case 'setProperty':
                this.track.points[entry.data.index][entry.data.property] = entry.data.newValue;
                break;
        }
    }

    // Raycast for point selection
    raycastPoints(raycaster) {
        const intersects = raycaster.intersectObjects(this.pointMarkersGroup.children, true);
        if (intersects.length > 0) {
            const pointIndex = intersects[0].object.userData.pointIndex;
            if (pointIndex !== undefined) {
                return pointIndex;
            }
        }
        return -1;
    }

    // Raycast for point position (for moving)
    raycastGround(raycaster) {
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        const intersect = new THREE.Vector3();
        raycaster.ray.intersectPlane(plane, intersect);
        return intersect;
    }

    dispose() {
        this.scene.remove(this.helpers);
        this.helpers.traverse(obj => {
            if (obj.geometry) {
                obj.geometry.dispose();
            }
            if (obj.material) {
                if (Array.isArray(obj.material)) {
                    obj.material.forEach(m => m.dispose());
                } else {
                    obj.material.dispose();
                }
            }
        });
        if (this.track.mesh) {
            this.track.mesh.traverse(obj => {
                if (obj.geometry) {
                    obj.geometry.dispose();
                }
                if (obj.material) {
                    if (Array.isArray(obj.material)) {
                        obj.material.forEach(m => m.dispose());
                    } else {
                        obj.material.dispose();
                    }
                }
            });
        }
    }
}
