// Tire Deformation Visualization System
// Real-time sidewall bulge, contact patch flattening, tread deformation
import * as THREE from 'three';

export class TireDeformationVisualizer {
    constructor(wheelMesh, options = {}) {
        this.wheelMesh = wheelMesh;
        this.wheelRadius = options.wheelRadius || 0.35;
        this.wheelWidth = options.wheelWidth || 0.22;
        this.sidewallHeight = options.sidewallHeight || 0.1;
        this.treadDepth = options.treadDepth || 0.008;

        // Deformation state
        this.deformation = {
            vertical: 0, // Vertical deflection (flattening)
            lateral: 0, // Lateral deflection (cornering)
            longitudinal: 0, // Longitudinal deflection (accel/brake)
            sidewallBulge: 0, // Sidewall bulge amount
            contactPatchLength: 0,
            contactPatchWidth: 0,
            pressure: 2.2, // bar
            load: 0, // N
            camber: 0, // degrees
            slipAngle: 0, // degrees
            slipRatio: 0, // -1 to 1
            angularVelocity: 0, // rad/s
            temperature: 80, // °C
        };

        // Original geometry references
        this.originalPositions = null;
        this.originalNormals = null;
        this.deformationBuffer = null;

        // Visual components
        this.contactPatchMesh = null;
        this.sidewallBulgeMesh = null;
        this.treadBlocks = [];

        // Shader material for deformation
        this.deformationMaterial = null;

        // Validity flag - only true if wheelMesh is a valid Mesh with geometry
        this.isValid = false;

        // Initialize - only if we have a valid wheel mesh
        if (
            this.wheelMesh &&
            this.wheelMesh.isMesh &&
            this.wheelMesh.geometry &&
            this.wheelMesh.geometry.attributes &&
            this.wheelMesh.geometry.attributes.position
        ) {
            this._captureOriginalGeometry();
            this._createDeformationShader();
            this._createContactPatchVisual();
            this._createSidewallVisual();
            this.isValid = true;
        }
    }

    _captureOriginalGeometry() {
        // Store original vertex positions for deformation
        const geometry = this.wheelMesh.geometry;
        if (geometry.attributes.position) {
            this.originalPositions = geometry.attributes.position.array.slice();
            this.originalNormals = geometry.attributes.normal
                ? geometry.attributes.normal.array.slice()
                : null;
        }
    }

    _createDeformationShader() {
        // Custom shader for real-time tire deformation
        this.deformationMaterial = new THREE.ShaderMaterial({
            vertexShader: `
                attribute vec3 position;
                attribute vec3 normal;
                attribute vec2 uv;
                
                uniform mat4 modelMatrix;
                uniform mat4 viewMatrix;
                uniform mat4 projectionMatrix;
                uniform float time;
                uniform float verticalDeflection;
                uniform float lateralDeflection;
                uniform float longitudinalDeflection;
                uniform float sidewallBulge;
                uniform float camberAngle;
                uniform float slipAngle;
                uniform float slipRatio;
                uniform float angularVelocity;
                uniform float tirePressure;
                uniform float load;
                uniform vec3 wheelCenter;
                uniform float wheelRadius;
                uniform float wheelWidth;
                
                varying vec2 vUv;
                varying vec3 vNormal;
                varying vec3 vWorldPos;
                varying float vDeformation;
                varying vec3 vSidewallDir;
                
                // Deformation function
                vec3 deformTire(vec3 pos, vec3 norm) {
                    vec3 localPos = pos - wheelCenter;
                    float radius = length(localPos.xz);
                    float angle = atan(localPos.x, localPos.z);
                    float widthPos = abs(localPos.y) / (wheelWidth * 0.5);
                    
                    // Vertical deflection (flattening at bottom)
                    float verticalFactor = 0.0;
                    if (localPos.y < -wheelRadius * 0.5) { // Bottom half
                        verticalFactor = smoothstep(-wheelRadius * 0.5, -wheelRadius, localPos.y);
                        // Flatten the bottom
                        float flatten = verticalDeflection * verticalFactor;
                        pos.y += flatten * (1.0 - widthPos * 0.5);
                    }
                    
                    // Lateral deflection (sidewall bulge)
                    float lateralFactor = 1.0 - abs(cos(angle));
                    float lateralDisp = lateralDeflection * lateralFactor * widthPos;
                    pos.x += lateralDisp * sign(localPos.x);
                    
                    // Longitudinal deflection (tread squirm)
                    float longFactor = abs(sin(angle));
                    float longDisp = longitudinalDeflection * longFactor * (1.0 - widthPos);
                    pos.z += longDisp * sign(localPos.z) * sign(slipRatio);
                    
                    // Sidewall bulge
                    if (widthPos > 0.7) { // Sidewall region
                        float bulgeFactor = smoothstep(0.7, 1.0, widthPos);
                        float bulge = sidewallBulge * bulgeFactor;
                        float radialDir = radius / wheelRadius;
                        pos.xz += normalize(localPos.xz) * bulge * radialDir;
                    }
                    
                    // Camber tilt
                    if (camberAngle != 0.0) {
                        float camberRad = radians(camberAngle);
                        float yRatio = (localPos.y + wheelWidth * 0.5) / wheelWidth;
                        float camberOffset = sin(camberRad) * localPos.z * yRatio;
                        pos.x += camberOffset;
                    }
                    
                    // Tread block deformation (high frequency)
                    float treadFreq = 48.0; // 48 tread blocks around circumference
                    float treadWave = sin(angle * treadFreq + time * angularVelocity * 0.1) * 0.002;
                    if (radius > wheelRadius - 0.02) { // Only on tread surface
                        pos.xz += normalize(localPos.xz) * treadWave * (1.0 - verticalFactor);
                    }
                    
                    return pos;
                }
                
                void main() {
                    vUv = uv;
                    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
                    vSidewallDir = normalize(vec3(position.x, 0.0, position.z));
                    
                    vec3 deformedPos = deformTire(position, normal);
                    vec3 deformedNormal = normal; // Simplified - would need proper normal recalculation
                    
                    vNormal = normalize((modelMatrix * vec4(deformedNormal, 0.0)).xyz);
                    vDeformation = length(deformedPos - position);
                    
                    vec4 mvPosition = viewMatrix * modelMatrix * vec4(deformedPos, 1.0);
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                varying vec2 vUv;
                varying vec3 vNormal;
                varying vec3 vWorldPos;
                varying float vDeformation;
                varying vec3 vSidewallDir;
                
                uniform vec3 tireColor;
                uniform vec3 sidewallColor;
                uniform vec3 rimColor;
                uniform float metallic;
                uniform float roughness;
                uniform float time;
                uniform vec3 lightDir;
                uniform vec3 cameraPos;
                
                void main() {
                    // Determine tire region
                    float sidewallFactor = length(vSidewallDir.xz);
                    
                    // Base color
                    vec3 color = mix(tireColor, sidewallColor, smoothstep(0.8, 1.0, sidewallFactor));
                    
                    // Rim detection (inner radius)
                    // Simplified - would need actual rim geometry
                    
                    // Lighting
                    vec3 N = normalize(vNormal);
                    vec3 L = normalize(lightDir);
                    vec3 V = normalize(cameraPos - vWorldPos);
                    vec3 H = normalize(L + V);
                    
                    // Diffuse
                    float diff = max(dot(N, L), 0.0);
                    
                    // Specular (GGX approximation)
                    float NdotH = max(dot(N, H), 0.0);
                    float NdotV = max(dot(N, V), 0.0);
                    float roughnessSq = roughness * roughness;
                    float denom = NdotH * NdotH * (roughnessSq - 1.0) + 1.0;
                    float spec = (roughnessSq / (PI * denom * denom)) * pow(NdotH, 2.0 / roughnessSq);
                    
                    // Fresnel
                    vec3 F0 = vec3(0.04);
                    vec3 F = F0 + (1.0 - F0) * pow(1.0 - NdotV, 5.0);
                    
                    // Combine
                    vec3 diffuse = color * diff * (1.0 - metallic);
                    vec3 specular = spec * F * metallic + spec * 0.04 * (1.0 - metallic);
                    
                    // Deformation highlight (heat visualization)
                    float heat = clamp(vDeformation * 20.0, 0.0, 1.0);
                    vec3 heatColor = mix(vec3(0.0), vec3(1.0, 0.3, 0.0), heat);
                    
                    // Contact patch darkening
                    float contactFactor = 1.0 - smoothstep(-0.36, -0.34, vWorldPos.y);
                    color *= 1.0 - contactFactor * 0.3;
                    
                    gl_FragColor = vec4(diffuse + specular + heatColor * 0.5, 1.0);
                }
            `,
            uniforms: {
                time: { value: 0 },
                verticalDeflection: { value: 0 },
                lateralDeflection: { value: 0 },
                longitudinalDeflection: { value: 0 },
                sidewallBulge: { value: 0 },
                camberAngle: { value: 0 },
                slipAngle: { value: 0 },
                slipRatio: { value: 0 },
                angularVelocity: { value: 0 },
                tirePressure: { value: 2.2 },
                load: { value: 3000 },
                wheelCenter: { value: new THREE.Vector3() },
                wheelRadius: { value: 0.35 },
                wheelWidth: { value: 0.22 },
                tireColor: { value: new THREE.Color(0.1, 0.1, 0.1) },
                sidewallColor: { value: new THREE.Color(0.15, 0.1, 0.1) },
                rimColor: { value: new THREE.Color(0.3, 0.3, 0.35) },
                metallic: { value: 0.02 },
                roughness: { value: 0.9 },
                lightDir: { value: new THREE.Vector3(0.5, 1.0, 0.3).normalize() },
                cameraPos: { value: new THREE.Vector3() },
            },
            vertexColors: true,
        });
    }

    _createContactPatchVisual() {
        // Contact patch visualization (flattened ellipse on ground)
        const patchGeometry = new THREE.PlaneGeometry(1, 1);
        patchGeometry.rotateX(-Math.PI / 2);

        const patchMaterial = new THREE.MeshBasicMaterial({
            color: 0x000000,
            transparent: true,
            opacity: 0.3,
            depthWrite: false,
            side: THREE.DoubleSide,
        });

        this.contactPatchMesh = new THREE.Mesh(patchGeometry, patchMaterial);
        this.contactPatchMesh.visible = false;
        this.wheelMesh.add(this.contactPatchMesh);
    }

    _createSidewallVisual() {
        // Sidewall bulge indicator rings
        const ringGeometry = new THREE.RingGeometry(0.34, 0.36, 64);
        const ringMaterial = new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.2,
            side: THREE.DoubleSide,
            depthWrite: false,
        });

        this.sidewallBulgeMesh = new THREE.Mesh(ringGeometry, ringMaterial);
        this.sidewallBulgeMesh.rotation.x = -Math.PI / 2;
        this.sidewallBulgeMesh.visible = false;
        this.wheelMesh.add(this.sidewallBulgeMesh);
    }

    update(deformationData) {
        if (!this.isValid) {
            return;
        }

        // Update deformation state
        Object.assign(this.deformation, deformationData);

        // Update shader uniforms
        if (this.deformationMaterial) {
            this.deformationMaterial.uniforms.verticalDeflection.value = this.deformation.vertical;
            this.deformationMaterial.uniforms.lateralDeflection.value = this.deformation.lateral;
            this.deformationMaterial.uniforms.longitudinalDeflection.value =
                this.deformation.longitudinal;
            this.deformationMaterial.uniforms.sidewallBulge.value = this.deformation.sidewallBulge;
            this.deformationMaterial.uniforms.camberAngle.value = this.deformation.camber;
            this.deformationMaterial.uniforms.slipAngle.value = this.deformation.slipAngle;
            this.deformationMaterial.uniforms.slipRatio.value = this.deformation.slipRatio;
            this.deformationMaterial.uniforms.angularVelocity.value =
                this.deformation.angularVelocity;
            this.deformationMaterial.uniforms.tirePressure.value = this.deformation.pressure;
            this.deformationMaterial.uniforms.load.value = this.deformation.load;
        }

        // Update contact patch visual
        this._updateContactPatch();

        // Update sidewall bulge visual
        this._updateSidewallBulge();
    }

    _updateContactPatch() {
        if (!this.contactPatchMesh) {
            return;
        }

        const { contactPatchLength, contactPatchWidth, load } = this.deformation;

        if (load > 100 && contactPatchLength > 0.01) {
            this.contactPatchMesh.visible = true;
            this.contactPatchMesh.scale.set(contactPatchWidth, contactPatchLength, 1);
            this.contactPatchMesh.position.y = -this.wheelRadius + this.deformation.vertical * 0.5;

            // Opacity based on load
            this.contactPatchMesh.material.opacity = THREE.MathUtils.clamp(
                (load / 8000) * 0.5,
                0.1,
                0.5
            );
        } else {
            this.contactPatchMesh.visible = false;
        }
    }

    _updateSidewallBulge() {
        if (!this.sidewallBulgeMesh) {
            return;
        }

        const { sidewallBulge, load, pressure } = this.deformation;

        if (sidewallBulge > 0.001) {
            this.sidewallBulgeMesh.visible = true;
            // Scale ring to show bulge
            const bulgeScale = 1.0 + sidewallBulge * 50;
            this.sidewallBulgeMesh.scale.setScalar(bulgeScale);
            this.sidewallBulgeMesh.material.opacity = THREE.MathUtils.clamp(
                sidewallBulge * 100,
                0.1,
                0.4
            );
        } else {
            this.sidewallBulgeMesh.visible = false;
        }
    }

    // Calculate deformation from physics data
    static calculateDeformation(wheel, vehicle, tirePressure, load) {
        const radius = 0.35;
        const width = 0.22;
        const sidewallHeight = 0.1;

        // Vertical deflection (flattening)
        // Approximate: deflection = load / (spring_rate * pressure_factor)
        const springRate = 200000; // N/m (tire vertical stiffness)
        const pressureFactor = tirePressure / 2.2;
        const verticalDeflection = Math.min(0.05, load / (springRate * pressureFactor));

        // Lateral deflection (sidewall bulge from cornering)
        const lateralForce = Math.abs(wheel.slipAngle) * load * 0.5;
        const lateralStiffness = 150000 * pressureFactor;
        const lateralDeflection = Math.min(0.03, lateralForce / lateralStiffness);

        // Longitudinal deflection (tread squirm from accel/brake)
        const longForce = Math.abs(wheel.slipRatio) * load * 0.8;
        const longStiffness = 180000 * pressureFactor;
        const longitudinalDeflection = Math.min(0.02, longForce / longStiffness);

        // Sidewall bulge (visible bulge at bottom of sidewall)
        const sidewallBulge = Math.max(0, lateralDeflection - verticalDeflection * 0.3) * 0.5;

        // Contact patch dimensions
        // Approximate ellipse: length ~ 2*sqrt(2*radius*deflection), width ~ tire_width * (1 - deflection/radius)
        const contactPatchLength = 2 * Math.sqrt(2 * radius * verticalDeflection);
        const contactPatchWidth = width * (1 - (verticalDeflection / radius) * 0.5);

        return {
            vertical: verticalDeflection,
            lateral: lateralDeflection,
            longitudinal: longitudinalDeflection,
            sidewallBulge: sidewallBulge,
            contactPatchLength: contactPatchLength,
            contactPatchWidth: contactPatchWidth,
            pressure: tirePressure,
            load: load,
            camber: wheel.camber || 0,
            slipAngle: wheel.slipAngle || 0,
            slipRatio: wheel.slipRatio || 0,
            angularVelocity: wheel.spin || 0,
            temperature: wheel.temperature || 80,
        };
    }

    setCamera(camera) {
        if (this.deformationMaterial) {
            this.deformationMaterial.uniforms.cameraPos.value.copy(camera.position);
        }
    }

    setLightDirection(dir) {
        if (this.deformationMaterial) {
            this.deformationMaterial.uniforms.lightDir.value.copy(dir).normalize();
        }
    }

    setTime(time) {
        if (this.deformationMaterial) {
            this.deformationMaterial.uniforms.time.value = time;
        }
    }

    // Apply deformation to actual mesh geometry (CPU fallback)
    applyToGeometry() {
        if (!this.originalPositions || !this.wheelMesh.geometry.attributes.position) {
            return;
        }

        const positions = this.wheelMesh.geometry.attributes.position.array;
        const center = new THREE.Vector3(0, 0, 0); // Local center

        for (let i = 0; i < positions.length; i += 3) {
            const x = this.originalPositions[i];
            const y = this.originalPositions[i + 1];
            const z = this.originalPositions[i + 2];

            const localPos = new THREE.Vector3(x, y, z).sub(center);
            const radius = Math.sqrt(x * x + z * z);
            const angle = Math.atan2(x, z);
            const widthPos = Math.abs(y) / (this.wheelWidth * 0.5);

            let newX = x;
            let newY = y;
            let newZ = z;

            // Vertical deflection
            if (y < -this.wheelRadius * 0.5) {
                const verticalFactor = THREE.MathUtils.clamp(
                    (y + this.wheelRadius * 0.5) / (this.wheelRadius * 0.5),
                    0,
                    1
                );
                newY += this.deformation.vertical * verticalFactor * (1 - widthPos * 0.5);
            }

            // Lateral deflection
            const lateralFactor = 1 - Math.abs(Math.cos(angle));
            const lateralDisp = this.deformation.lateral * lateralFactor * widthPos;
            newX += lateralDisp * Math.sign(x);

            // Longitudinal deflection
            const longFactor = Math.abs(Math.sin(angle));
            const longDisp = this.deformation.longitudinal * longFactor * (1 - widthPos);
            newZ += longDisp * Math.sign(z) * Math.sign(this.deformation.slipRatio);

            // Sidewall bulge
            if (widthPos > 0.7) {
                const bulgeFactor = THREE.MathUtils.clamp((widthPos - 0.7) / 0.3, 0, 1);
                const bulge = this.deformation.sidewallBulge * bulgeFactor;
                const radialDir = radius > 0 ? 1 : 0;
                newX += (x / radius) * bulge * radialDir;
                newZ += (z / radius) * bulge * radialDir;
            }

            positions[i] = newX;
            positions[i + 1] = newY;
            positions[i + 2] = newZ;
        }

        this.wheelMesh.geometry.attributes.position.needsUpdate = true;
        this.wheelMesh.geometry.computeVertexNormals();
    }

    dispose() {
        if (this.contactPatchMesh) {
            this.wheelMesh.remove(this.contactPatchMesh);
            this.contactPatchMesh.geometry.dispose();
            this.contactPatchMesh.material.dispose();
        }
        if (this.sidewallBulgeMesh) {
            this.wheelMesh.remove(this.sidewallBulgeMesh);
            this.sidewallBulgeMesh.geometry.dispose();
            this.sidewallBulgeMesh.material.dispose();
        }
        if (this.deformationMaterial) {
            this.deformationMaterial.dispose();
        }
    }
}

// Manager for all four tires
export class TireDeformationManager {
    constructor(vehicle, carMesh, options = {}) {
        this.vehicle = vehicle;
        this.carMesh = carMesh;
        this.visualizers = {};

        // Find wheel meshes (these may be Groups containing the actual tire Mesh)
        const wheelGroups = {
            fl: carMesh.getObjectByName('wheel_fl') || carMesh.getObjectByName('front_left_wheel'),
            fr: carMesh.getObjectByName('wheel_fr') || carMesh.getObjectByName('front_right_wheel'),
            rl: carMesh.getObjectByName('wheel_rl') || carMesh.getObjectByName('rear_left_wheel'),
            rr: carMesh.getObjectByName('wheel_rr') || carMesh.getObjectByName('rear_right_wheel'),
        };

        // Find the actual tire Mesh inside each wheel Group (look for CylinderGeometry = tire)
        this.wheelMeshes = {};
        Object.keys(wheelGroups).forEach(key => {
            const group = wheelGroups[key];
            if (group) {
                group.traverse(child => {
                    if (
                        child.isMesh &&
                        child.geometry &&
                        child.geometry.type === 'CylinderGeometry'
                    ) {
                        this.wheelMeshes[key] = child;
                    }
                });
            }
        });

        // Create visualizers for each wheel (only if valid tire mesh found)
        Object.keys(this.wheelMeshes).forEach(key => {
            if (this.wheelMeshes[key]) {
                this.visualizers[key] = new TireDeformationVisualizer(
                    this.wheelMeshes[key],
                    options
                );
            }
        });

        // Tire pressures (bar)
        this.pressures = {
            fl: options.frontPressure || 2.2,
            fr: options.frontPressure || 2.2,
            rl: options.rearPressure || 2.2,
            rr: options.rearPressure || 2.2,
        };
    }

    update(delta) {
        if (!this.vehicle || !this.vehicle.wheels) {
            return;
        }

        Object.keys(this.visualizers).forEach(key => {
            const wheel = this.vehicle.wheels[key];
            const visualizer = this.visualizers[key];

            if (wheel && visualizer) {
                const deformation = TireDeformationVisualizer.calculateDeformation(
                    wheel,
                    this.vehicle,
                    this.pressures[key],
                    wheel.load || 3000
                );

                visualizer.update(deformation);

                // Apply to geometry for high quality (optional, performance cost)
                // visualizer.applyToGeometry();
            }
        });
    }

    setPressures(front, rear) {
        this.pressures.fl = front;
        this.pressures.fr = front;
        this.pressures.rl = rear;
        this.pressures.rr = rear;
    }

    setCamera(camera) {
        Object.values(this.visualizers).forEach(v => v.setCamera(camera));
    }

    setLightDirection(dir) {
        Object.values(this.visualizers).forEach(v => v.setLightDirection(dir));
    }

    setTime(time) {
        Object.values(this.visualizers).forEach(v => v.setTime(time));
    }

    dispose() {
        Object.values(this.visualizers).forEach(v => v.dispose());
    }
}

export default TireDeformationVisualizer;
