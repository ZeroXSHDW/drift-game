// Track Surface Detail System - Realistic road surface modeling
// Features: Bump profiles, elevation changes, surface transitions, curb modeling, groove wear

import * as THREE from 'three';

export class TrackSurfaceDetail {
    constructor(options = {}) {
        this.options = {
            // Base surface
            baseRoughness: 0.002,      // m - base surface texture amplitude
            baseWavelength: 0.1,       // m - base texture wavelength
            
            // Bumps
            bumpDensity: 0.05,         // bumps per meter
            bumpMaxHeight: 0.015,      // m
            bumpMinHeight: 0.002,      // m
            bumpLength: 0.5,           // m - bump wavelength
            
            // Cracks/joints
            crackSpacing: 4.0,         // m between expansion joints
            crackWidth: 0.02,          // m
            crackDepth: 0.008,         // m
            
            // Curbs
            curbHeight: 0.12,          // m
            curbWidth: 0.3,            // m
            curbRounding: 0.03,        // m - fillet radius
            curbGripMult: 0.3,         // grip multiplier on curb
            
            // Surface types
            surfaces: {
                asphalt_new: { roughness: 0.001, grip: 1.0, noise: 0.3 },
                asphalt_worn: { roughness: 0.003, grip: 0.9, noise: 0.5 },
                asphalt_polished: { roughness: 0.0005, grip: 0.7, noise: 0.1 },
                concrete: { roughness: 0.002, grip: 0.95, noise: 0.4 },
                rumble_strip: { roughness: 0.02, grip: 0.5, noise: 1.0 },
                grass: { roughness: 0.05, grip: 0.2, noise: 0.8 },
                dirt: { roughness: 0.08, grip: 0.3, noise: 1.0 },
                gravel: { roughness: 0.04, grip: 0.4, noise: 1.2 },
                wet_asphalt: { roughness: 0.001, grip: 0.6, noise: 0.2 },
                ice: { roughness: 0.0001, grip: 0.1, noise: 0.05 },
            },
            
            // Elevation profile
            elevationScale: 1.0,
            elevationSmoothing: 3,
            
            // Dynamic effects
            rubberBuildup: true,
            rubberGripBoost: 0.15,
            marbleFormation: true,
            marbleGripReduction: 0.4,
            
            ...options,
        };

        // Track segments with surface properties
        this.segments = [];
        this.surfaceMap = new Map(); // position key -> surface data
        
        // Bump profile cache
        this.bumpCache = new Map();
        
        // Rubber/marble tracking
        this.rubberDeposits = new Map();
        this.marbleDeposits = new Map();
    }

    // Initialize from track geometry
    initializeTrack(trackGeometry, trackBounds) {
        // Generate surface segments along track centerline
        const centerline = trackGeometry.centerline || this.generateCenterline(trackGeometry);
        
        this.segments = [];
        let cumulativeDist = 0;
        
        for (let i = 0; i < centerline.length - 1; i++) {
            const p1 = centerline[i];
            const p2 = centerline[i + 1];
            const segmentLength = p1.distanceTo(p2);
            
            // Determine surface type (could be from track metadata)
            const surfaceType = this.determineSurfaceType(i, centerline.length, trackGeometry);
            const surface = this.options.surfaces[surfaceType] || this.options.surfaces.asphalt_worn;
            
            // Generate bump profile for this segment
            const bumpProfile = this.generateBumpProfile(segmentLength, surface);
            
            // Generate cracks/joints
            const cracks = this.generateCracks(segmentLength, cumulativeDist);
            
            // Curbs
            const curbs = this.generateCurbs(p1, p2, trackGeometry);
            
            const segment = {
                index: i,
                startDist: cumulativeDist,
                endDist: cumulativeDist + segmentLength,
                length: segmentLength,
                startPoint: p1.clone(),
                endPoint: p2.clone(),
                direction: new THREE.Vector3().subVectors(p2, p1).normalize(),
                surfaceType,
                surface,
                bumpProfile,
                cracks,
                curbs,
                elevation: (p1.y + p2.y) * 0.5,
                grade: (p2.y - p1.y) / segmentLength,
                banking: this.calculateBanking(p1, p2, trackGeometry),
            };
            
            this.segments.push(segment);
            cumulativeDist += segmentLength;
        }
        
        this.trackLength = cumulativeDist;
        console.log(`Track surface initialized: ${this.segments.length} segments, ${this.trackLength.toFixed(1)}m length`);
    }

    generateCenterline(trackGeometry) {
        // Extract centerline from track mesh or cones
        if (trackGeometry.cones && trackGeometry.cones.length > 0) {
            // Average left/right cones
            const leftCones = trackGeometry.cones.filter(c => c.side === 'left');
            const rightCones = trackGeometry.cones.filter(c => c.side === 'right');
            
            const centerline = [];
            const count = Math.min(leftCones.length, rightCones.length);
            for (let i = 0; i < count; i++) {
                const mid = new THREE.Vector3().addVectors(
                    leftCones[i].position,
                    rightCones[i].position
                ).multiplyScalar(0.5);
                centerline.push(mid);
            }
            return centerline;
        }
        
        // Fallback: generate from track bounds
        return [];
    }

    determineSurfaceType(index, total, trackGeometry) {
        // Could use track metadata, for now use pattern
        const progress = index / total;
        
        // Start/finish straight - polished asphalt
        if (progress < 0.05 || progress > 0.95) return 'asphalt_polished';
        
        // Random variation
        const rand = Math.sin(index * 13.7) * 0.5 + 0.5;
        if (rand < 0.6) return 'asphalt_worn';
        if (rand < 0.85) return 'asphalt_new';
        return 'concrete';
    }

    generateBumpProfile(length, surface) {
        const cacheKey = `${length}_${surface.roughness}_${surface.noise}`;
        if (this.bumpCache.has(cacheKey)) {
            return this.bumpCache.get(cacheKey);
        }
        
        const points = Math.ceil(length / 0.1); // 10cm resolution
        const profile = new Float32Array(points);
        
        const baseAmp = surface.roughness;
        const noiseAmp = surface.noise * 0.002;
        
        for (let i = 0; i < points; i++) {
            const t = i / points;
            const dist = t * length;
            
            // Base texture (high frequency)
            const base = Math.sin(dist * 200) * baseAmp;
            
            // Medium frequency undulation
            const medium = Math.sin(dist * 10 + 1.5) * baseAmp * 2;
            
            // Low frequency (bumps)
            const low = Math.sin(dist * 2 + 0.7) * baseAmp * 5;
            
            // Random noise
            const noise = (Math.random() - 0.5) * noiseAmp;
            
            // Occasional larger bumps
            let bump = 0;
            if (Math.random() < this.options.bumpDensity * 0.1) {
                bump = (Math.random() * (this.options.bumpMaxHeight - this.options.bumpMinHeight) + this.options.bumpMinHeight) * Math.sign(Math.random() - 0.5);
            }
            
            profile[i] = base + medium + low + noise + bump;
        }
        
        this.bumpCache.set(cacheKey, profile);
        return profile;
    }

    generateCracks(segmentLength, startDist) {
        const cracks = [];
        const firstCrack = Math.ceil(startDist / this.options.crackSpacing) * this.options.crackSpacing;
        
        for (let d = firstCrack; d < startDist + segmentLength; d += this.options.crackSpacing) {
            const localDist = d - startDist;
            if (localDist >= 0 && localDist <= segmentLength) {
                cracks.push({
                    distance: localDist,
                    width: this.options.crackWidth + (Math.random() - 0.5) * 0.01,
                    depth: this.options.crackDepth + (Math.random() - 0.5) * 0.003,
                    severity: Math.random(), // 0-1
                });
            }
        }
        return cracks;
    }

    generateCurbs(p1, p2, trackGeometry) {
        const curbs = [];
        
        if (trackGeometry.curbData) {
            for (const curb of trackGeometry.curbData) {
                // Check if curb overlaps this segment
                const curbStart = curb.startDist;
                const curbEnd = curb.endDist;
                const segStart = p1.dist;
                const segEnd = p2.dist;
                
                if (curbEnd > segStart && curbStart < segEnd) {
                    curbs.push({
                        type: curb.type, // 'inside', 'outside', 'rumble'
                        startDist: Math.max(curbStart, segStart) - segStart,
                        endDist: Math.min(curbEnd, segEnd) - segStart,
                        height: curb.height || this.options.curbHeight,
                        width: curb.width || this.options.curbWidth,
                        gripMult: curb.gripMult || this.options.curbGripMult,
                    });
                }
            }
        }
        
        return curbs;
    }

    calculateBanking(p1, p2, trackGeometry) {
        // Calculate track banking/camber from geometry
        if (trackGeometry.bankingData) {
            return trackGeometry.bankingData;
        }
        
        // Estimate from elevation difference across track width
        return 0;
    }

    // Get surface properties at world position
    getSurfaceAt(worldPos, trackTransform) {
        // Transform to track local space
        const localPos = trackTransform.invert().applyToPoint(worldPos.clone());
        
        // Find nearest segment
        let nearestSeg = null;
        let minDist = Infinity;
        
        for (const seg of this.segments) {
            // Distance from point to line segment
            const dist = this.pointToSegmentDist(localPos, seg.startPoint, seg.endPoint);
            if (dist < minDist) {
                minDist = dist;
                nearestSeg = seg;
            }
        }
        
        if (!nearestSeg) return this.getDefaultSurface();
        
        // Calculate position along segment
        const segVec = new THREE.Vector3().subVectors(nearestSeg.endPoint, nearestSeg.startPoint);
        const segLen = segVec.length();
        const toPoint = new THREE.Vector3().subVectors(localPos, nearestSeg.startPoint);
        const projDist = Math.max(0, Math.min(segLen, toPoint.dot(segVec) / segLen));
        
        // Get bump height at this position
        const bumpIndex = Math.floor((projDist / nearestSeg.length) * nearestSeg.bumpProfile.length);
        const bumpHeight = nearestSeg.bumpProfile[Math.min(bumpIndex, nearestSeg.bumpProfile.length - 1)];
        
        // Check for cracks
        let crackEffect = 0;
        for (const crack of nearestSeg.cracks) {
            const crackDist = Math.abs(projDist - crack.distance);
            if (crackDist < crack.width * 0.5) {
                crackEffect -= crack.depth * crack.severity * (1 - crackDist / (crack.width * 0.5));
            }
        }
        
        // Check for curbs
        let curbEffect = 0;
        let onCurb = false;
        let curbType = null;
        for (const curb of nearestSeg.curbs) {
            if (projDist >= curb.startDist && projDist <= curb.endDist) {
                onCurb = true;
                curbType = curb.type;
                // Curb adds vertical offset
                curbEffect += curb.height;
                // Lateral transition
                const lateralDist = Math.abs(toPoint.clone().projectOnPlane(nearestSeg.direction).length());
                if (lateralDist < curb.width) {
                    curbEffect *= (1 - lateralDist / curb.width);
                }
            }
        }
        
        // Rubber buildup effect
        let rubberEffect = 0;
        if (this.options.rubberBuildup) {
            const key = `${Math.floor(localPos.x)}_${Math.floor(localPos.z)}`;
            const rubber = this.rubberDeposits.get(key) || 0;
            rubberEffect = rubber * this.options.rubberGripBoost;
        }
        
        // Marble effect
        let marbleEffect = 0;
        if (this.options.marbleFormation) {
            const key = `${Math.floor(localPos.x)}_${Math.floor(localPos.z)}`;
            const marbles = this.marbleDeposits.get(key) || 0;
            marbleEffect = -marbles * this.options.marbleGripReduction;
        }
        
        // Combine all effects
        const totalHeight = nearestSeg.elevation + bumpHeight + crackEffect + curbEffect;
        const totalGrip = nearestSeg.surface.grip * (1 + rubberEffect + marbleEffect);
        
        if (onCurb && curbType) {
            return {
                height: totalHeight,
                grip: totalGrip * (curbType === 'rumble_strip' ? 0.5 : 0.3),
                roughness: nearestSeg.surface.roughness * (curbType === 'rumble_strip' ? 10 : 5),
                onCurb: true,
                curbType,
                banking: nearestSeg.banking,
                grade: nearestSeg.grade,
                surfaceType: curbType,
            };
        }
        
        return {
            height: totalHeight,
            grip: THREE.MathUtils.clamp(totalGrip, 0.05, 1.2),
            roughness: nearestSeg.surface.roughness,
            onCurb: false,
            banking: nearestSeg.banking,
            grade: nearestSeg.grade,
            surfaceType: nearestSeg.surfaceType,
        };
    }

    pointToSegmentDist(point, segStart, segEnd) {
        const segVec = new THREE.Vector3().subVectors(segEnd, segStart);
        const segLen = segVec.length();
        if (segLen === 0) return point.distanceTo(segStart);
        
        const t = Math.max(0, Math.min(1, 
            new THREE.Vector3().subVectors(point, segStart).dot(segVec) / (segLen * segLen)
        ));
        
        const closest = segStart.clone().addScaledVector(segVec, t);
        return point.distanceTo(closest);
    }

    getDefaultSurface() {
        return {
            height: 0,
            grip: 0.8,
            roughness: 0.002,
            onCurb: false,
            banking: 0,
            grade: 0,
            surfaceType: 'asphalt_worn',
        };
    }

    // Add rubber deposit (called when car drives over)
    addRubberDeposit(worldPos, amount, trackTransform) {
        const localPos = trackTransform.invert().applyToPoint(worldPos.clone());
        const key = `${Math.floor(localPos.x)}_${Math.floor(localPos.z)}`;
        const current = this.rubberDeposits.get(key) || 0;
        this.rubberDeposits.set(key, Math.min(1, current + amount));
    }

    // Add marble deposit (off racing line)
    addMarbleDeposit(worldPos, amount, trackTransform) {
        const localPos = trackTransform.invert().applyToPoint(worldPos.clone());
        const key = `${Math.floor(localPos.x)}_${Math.floor(localPos.z)}`;
        const current = this.marbleDeposits.get(key) || 0;
        this.marbleDeposits.set(key, Math.min(1, current + amount));
    }

    // Update dynamic surface (rubber evaporation, marble cleanup)
    update(deltaTime) {
        // Slowly evaporate rubber
        for (const [key, value] of this.rubberDeposits) {
            this.rubberDeposits.set(key, value * 0.9999);
            if (this.rubberDeposits.get(key) < 0.001) {
                this.rubberDeposits.delete(key);
            }
        }
        
        // Clean up marbles
        for (const [key, value] of this.marbleDeposits) {
            this.marbleDeposits.set(key, value * 0.9995);
            if (this.marbleDeposits.get(key) < 0.001) {
                this.marbleDeposits.delete(key);
            }
        }
    }

    // Get surface profile for suspension/visuals
    getSurfaceProfile(trackTransform, resolution = 0.5) {
        // Generate heightmap for visual mesh
        const profiles = [];
        // Implementation depends on track bounds
        return profiles;
    }
}

// Enhanced track geometry with surface detail
export function enhanceTrackGeometry(trackGeometry, trackBounds) {
    const surfaceDetail = new TrackSurfaceDetail({
        baseRoughness: 0.002,
        bumpDensity: 0.04,
        bumpMaxHeight: 0.012,
        curbHeight: 0.12,
        curbWidth: 0.35,
        rubberBuildup: true,
        marbleFormation: true,
    });
    
    surfaceDetail.initializeTrack(trackGeometry, trackBounds);
    
    return {
        ...trackGeometry,
        surfaceDetail,
        getSurfaceAt: (worldPos) => surfaceDetail.getSurfaceAt(worldPos, trackGeometry.transform),
        addRubber: (pos, amount) => surfaceDetail.addRubberDeposit(pos, amount, trackGeometry.transform),
        addMarbles: (pos, amount) => surfaceDetail.addMarbleDeposit(pos, amount, trackGeometry.transform),
        updateSurface: (dt) => surfaceDetail.update(dt),
    };
}