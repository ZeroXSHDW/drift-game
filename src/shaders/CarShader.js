// Car Shader - High-quality PBR car paint with flakes, clear coat, and detail
export const CarShader = {
    vertexShader: `
        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        varying vec2 vUv;
        varying vec3 vViewDir;
        varying mat3 vTBN;
        
        #ifdef USE_TANGENT
            attribute vec4 tangent;
        #endif
        
        void main() {
            vUv = uv;
            vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
            vNormal = normalize(normalMatrix * normal);
            
            #ifdef USE_TANGENT
                vec3 T = normalize(normalMatrix * tangent.xyz);
                vec3 B = cross(vNormal, T) * tangent.w;
                vTBN = mat3(T, B, vNormal);
            #else
                vTBN = mat3(0);
            #endif
            
            vViewDir = normalize(cameraPosition - vWorldPosition);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    
    fragmentShader: `
        #include <common>
        #include <bsdfs>
        #include <lights_pars_begin>
        #include <shadowmap_pars_fragment>
        #include <specularmap_pars_fragment>
        #include <envmap_pars_fragment>
        #include <fog_pars_fragment>
        
        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        varying vec2 vUv;
        varying vec3 vViewDir;
        varying mat3 vTBN;
        
        uniform float uTime;
        uniform vec3 uPaintColor;
        uniform float uMetallic;
        uniform float uRoughness;
        uniform float uClearcoat;
        uniform float uClearcoatRoughness;
        uniform float uFlakeDensity;
        uniform float uFlakeScale;
        uniform vec3 uFlakeColor;
        uniform float uFlipFlopAmount;
        uniform sampler2D uDetailNormalMap;
        uniform float uDetailNormalScale;
        uniform sampler2D uPaintMask;
        
        // Paint flake noise
        vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
        vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
        vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
        vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
        
        float snoise(vec3 v) {
            const vec2 C = vec2(1.0/6.0, 1.0/3.0);
            const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
            vec3 i = floor(v + dot(v, C.yyy));
            vec3 x0 = v - i + dot(i, C.xxx);
            vec3 g = step(x0.yzx, x0.xyz);
            vec3 l = 1.0 - g;
            vec3 i1 = min(g.xyz, l.zxy);
            vec3 i2 = max(g.xyz, l.zxy);
            vec3 x1 = x0 - i1 + C.xxx;
            vec3 x2 = x0 - i2 + C.yyy;
            vec3 x3 = x0 - D.yyy;
            i = mod289(i);
            vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
            float n_ = 0.142857142857;
            vec3 ns = n_ * D.wyz - D.xzx;
            vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
            vec4 x_ = floor(j * ns.z);
            vec4 y_ = floor(j - 7.0 * x_);
            vec4 x = x_ * ns.x + ns.yyyy;
            vec4 y = y_ * ns.x + ns.yyyy;
            vec4 h = 1.0 - abs(x) - abs(y);
            vec4 b0 = vec4(x.xy, y.xy);
            vec4 b1 = vec4(x.zw, y.zw);
            vec4 s0 = floor(b0) * 2.0 + 1.0;
            vec4 s1 = floor(b1) * 2.0 + 1.0;
            vec4 sh = -step(h, vec4(0.0));
            vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
            vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
            vec3 p0 = vec3(a0.xy, h.x);
            vec3 p1 = vec3(a0.zw, h.y);
            vec3 p2 = vec3(a1.xy, h.z);
            vec3 p3 = vec3(a1.zw, h.w);
            vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
            p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
            vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
            m = m * m;
            return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
        }
        
        // Metallic flake effect
        float paintFlakes(vec3 pos, vec3 normal, vec3 viewDir) {
            float flake = 0.0;
            vec3 scaledPos = pos * uFlakeScale;
            
            // Multiple octaves for depth
            for (int i = 0; i < 3; i++) {
                float n = snoise(scaledPos + float(i) * 100.0);
                float mask = step(1.0 - uFlakeDensity, abs(n));
                float orientation = max(0.0, dot(normal, viewDir));
                flake += mask * orientation * pow(2.0, -float(i));
                scaledPos *= 2.0;
            }
            
            return flake * uFlakeDensity * 2.0;
        }
        
        // Flip-flop / color shift paint
        vec3 flipFlopColor(vec3 baseColor, vec3 normal, vec3 viewDir, float angle) {
            float shift = smoothstep(0.0, 1.0, angle) * uFlipFlopAmount;
            vec3 shifted = mix(baseColor, baseColor * vec3(1.2, 0.8, 1.5), shift);
            return shifted;
        }
        
        void main() {
            vec3 normal = normalize(vNormal);
            vec3 viewDir = normalize(vViewDir);
            
            // Face normal for clear coat
            float facing = dot(normal, viewDir);
            float fresnel = pow(1.0 - facing, 3.0);
            
            // Base paint color with metallic flakes
            vec3 baseColor = uPaintColor;
            float flakes = paintFlakes(vWorldPosition, normal, viewDir);
            baseColor += uFlakeColor * flakes;
            
            // Apply paint mask if provided
            #ifdef USE_PAINTMASK
                float mask = texture2D(uPaintMask, vUv).r;
                baseColor = mix(vec3(0.02), baseColor, mask);
            #endif
            
            // Detail normal mapping
            #ifdef USE_DETAILNORMAL
                vec3 detailNormal = texture2D(uDetailNormalMap, vUv * 8.0).xyz * 2.0 - 1.0;
                detailNormal.xy *= uDetailNormalScale;
                normal = normalize(normal + detailNormal);
            #endif
            
            // Flip-flop effect based on viewing angle
            float viewAngle = acos(facing);
            baseColor = flipFlopColor(baseColor, normal, viewDir, viewAngle);
            
            // Metallic workflow
            float metallic = uMetallic;
            float roughness = uRoughness;
            
            // Clear coat layer
            float clearcoat = uClearcoat;
            float clearcoatRoughness = uClearcoatRoughness;
            float clearcoatFresnel = pow(1.0 - facing, 2.0);
            
            // Environment mapping
            vec3 reflectDir = reflect(-viewDir, normal);
            
            // Simple image-based lighting approximation
            vec3 irradiance = vec3(0.03, 0.03, 0.04);
            vec3 radiance = vec3(0.5);
            
            // Diffuse
            vec3 diffuse = baseColor * (1.0 - metallic) * irradiance;
            
            // Specular (GGX approximation)
            float NDF = 1.0 / (roughness * roughness * (facing * facing * (roughness * roughness - 1.0) + 1.0));
            NDF *= NDF * (1.0 / 3.14159);
            
            float V = 1.0 / (facing + sqrt(roughness * roughness + facing * facing * (1.0 - roughness * roughness)));
            
            vec3 F0 = mix(vec3(0.04), baseColor, metallic);
            vec3 F = F0 + (1.0 - F0) * pow(1.0 - facing, 5.0);
            
            vec3 specular = F * NDF * V * radiance;
            
            // Clear coat specular
            float clearcoatNDF = 1.0 / (clearcoatRoughness * clearcoatRoughness * (facing * facing * (clearcoatRoughness * clearcoatRoughness - 1.0) + 1.0));
            clearcoatNDF *= clearcoatNDF * (1.0 / 3.14159);
            vec3 clearcoatSpecular = vec3(0.04) * clearcoatNDF * V * radiance * clearcoat * clearcoatFresnel;
            
            // Combine
            vec3 color = diffuse + specular + clearcoatSpecular;
            
            // Tone mapping
            color = color / (color + vec3(1.0));
            color = pow(color, vec3(1.0 / 2.2));
            
            #include <tonemapping_fragment>
            #include <fog_fragment>
            
            gl_FragColor = vec4(color, 1.0);
        }
    `,
    
    uniforms: {
        uTime: { value: 0 },
        uPaintColor: { value: new THREE.Color(0xff0000) },
        uMetallic: { value: 0.9 },
        uRoughness: { value: 0.15 },
        uClearcoat: { value: 1.0 },
        uClearcoatRoughness: { value: 0.08 },
        uFlakeDensity: { value: 0.15 },
        uFlakeScale: { value: 50.0 },
        uFlakeColor: { value: new THREE.Color(0xffffff) },
        uFlipFlopAmount: { value: 0.3 },
        uDetailNormalScale: { value: 0.5 },
        uDetailNormalMap: { value: null },
        uPaintMask: { value: null },
    }
};

// Rim Shader
export const RimShader = {
    vertexShader: `
        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        varying vec2 vUv;
        
        void main() {
            vUv = uv;
            vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    
    fragmentShader: `
        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        varying vec2 vUv;
        
        uniform vec3 uRimColor;
        uniform float uRimMetallic;
        uniform float uRimRoughness;
        uniform float uSpokeMetallic;
        uniform float uSpokeRoughness;
        uniform float uBoltMetallic;
        uniform float uBoltRoughness;
        uniform sampler2D uRimNormalMap;
        
        void main() {
            vec3 normal = normalize(vNormal);
            vec3 viewDir = normalize(cameraPosition - vWorldPosition);
            float facing = dot(normal, viewDir);
            
            // Determine if we're on spoke, bolt, or barrel
            float spokeMask = step(0.5, abs(vUv.y - 0.5) * 2.0);
            float boltMask = step(0.9, length(vUv - vec2(0.5)));
            
            vec3 color = uRimColor;
            float metallic = uRimMetallic;
            float roughness = uRimRoughness;
            
            if (spokeMask > 0.5) {
                color = mix(color, vec3(0.15), 0.3);
                metallic = uSpokeMetallic;
                roughness = uSpokeRoughness;
            }
            if (boltMask > 0.5) {
                color = vec3(0.1);
                metallic = uBoltMetallic;
                roughness = uBoltRoughness;
            }
            
            // Machined finish lines on barrel
            if (spokeMask < 0.5 && boltMask < 0.5) {
                float lines = sin(vUv.x * 200.0) * 0.02;
                color += lines;
            }
            
            // Simple PBR
            float NDF = 1.0 / (roughness * roughness * (facing * facing * (roughness * roughness - 1.0) + 1.0));
            NDF *= NDF / 3.14159;
            
            vec3 F0 = mix(vec3(0.04), color, metallic);
            vec3 F = F0 + (1.0 - F0) * pow(1.0 - facing, 5.0);
            
            vec3 specular = F * NDF * vec3(0.5);
            vec3 diffuse = color * (1.0 - metallic) * vec3(0.03);
            
            vec3 finalColor = diffuse + specular;
            finalColor = finalColor / (finalColor + vec3(1.0));
            finalColor = pow(finalColor, vec3(1.0 / 2.2));
            
            gl_FragColor = vec4(finalColor, 1.0);
        }
    `,
    
    uniforms: {
        uRimColor: { value: new THREE.Color(0xcbd5e1) },
        uRimMetallic: { value: 0.85 },
        uRimRoughness: { value: 0.18 },
        uSpokeMetallic: { value: 0.88 },
        uSpokeRoughness: { value: 0.12 },
        uBoltMetallic: { value: 0.9 },
        uBoltRoughness: { value: 0.08 },
        uRimNormalMap: { value: null },
    }
};

// Brake Caliper Shader
export const CaliperShader = {
    vertexShader: `
        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        
        void main() {
            vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    
    fragmentShader: `
        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        
        uniform vec3 uCaliperColor;
        uniform float uGlowIntensity;
        uniform float uTime;
        
        void main() {
            vec3 normal = normalize(vNormal);
            vec3 viewDir = normalize(cameraPosition - vWorldPosition);
            float facing = dot(normal, viewDir);
            
            vec3 color = uCaliperColor;
            
            // Anodized metal look
            float metallic = 0.6;
            float roughness = 0.35;
            
            // Subtle logo area
            float logoMask = smoothstep(0.3, 0.5, length(vWorldPosition.xy * 10.0));
            color = mix(color, vec3(1.0), logoMask * 0.15);
            
            // PBR
            float NDF = 1.0 / (roughness * roughness * (facing * facing * (roughness * roughness - 1.0) + 1.0));
            NDF *= NDF / 3.14159;
            
            vec3 F0 = mix(vec3(0.04), color, metallic);
            vec3 F = F0 + (1.0 - F0) * pow(1.0 - facing, 5.0);
            
            vec3 specular = F * NDF * vec3(0.5);
            vec3 diffuse = color * (1.0 - metallic) * vec3(0.03);
            
            vec3 finalColor = diffuse + specular;
            finalColor = finalColor / (finalColor + vec3(1.0));
            finalColor = pow(finalColor, vec3(1.0 / 2.2));
            
            gl_FragColor = vec4(finalColor, 1.0);
        }
    `,
    
    uniforms: {
        uCaliperColor: { value: new THREE.Color(0xff2200) },
        uGlowIntensity: { value: 0.0 },
        uTime: { value: 0 },
    }
};

// Tire Shader
export const TireShader = {
    vertexShader: `
        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        varying vec2 vUv;
        
        void main() {
            vUv = uv;
            vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    
    fragmentShader: `
        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        varying vec2 vUv;
        
        uniform float uWear;
        uniform float uTemperature;
        uniform float uGripLevel;
        uniform sampler2D uTreadPattern;
        uniform sampler2D uSidewallText;
        
        void main() {
            vec3 normal = normalize(vNormal);
            vec3 viewDir = normalize(cameraPosition - vWorldPosition);
            float facing = dot(normal, viewDir);
            
            // Tread area vs sidewall
            float treadMask = smoothstep(0.4, 0.6, abs(vUv.y - 0.5) * 2.0);
            
            vec3 color;
            float roughness;
            float metallic = 0.05;
            
            if (treadMask > 0.5) {
                // Tread surface - dark rubber with texture
                vec3 treadColor = texture2D(uTreadPattern, vUv * vec2(20.0, 1.0)).rgb;
                color = mix(vec3(0.08, 0.08, 0.09), treadColor, 0.3);
                color *= 1.0 - uWear * 0.4;
                roughness = 0.85 + uWear * 0.1;
                
                // Temperature glow
                if (uTemperature > 120.0) {
                    float glow = smoothstep(120.0, 180.0, uTemperature);
                    color += vec3(1.0, 0.3, 0.0) * glow * 0.15;
                }
            } else {
                // Sidewall - show branding
                vec3 sidewallColor = texture2D(uSidewallText, vUv).rgb;
                color = mix(vec3(0.1, 0.1, 0.11), sidewallColor, 0.4);
                roughness = 0.7;
            }
            
            // Grip indicator - subtle blue tint when cold, red when hot
            float tempFactor = smoothstep(60.0, 100.0, uTemperature);
            color = mix(color, color + vec3(-0.02, -0.02, 0.05) * (1.0 - tempFactor), 0.3);
            color = mix(color, color + vec3(0.05, -0.02, -0.02) * tempFactor, 0.2);
            
            // Simple shading
            float NDF = 1.0 / (roughness * roughness * (facing * facing * (roughness * roughness - 1.0) + 1.0));
            NDF *= NDF / 3.14159;
            
            vec3 F = vec3(0.04) + (color - vec3(0.04)) * pow(1.0 - facing, 5.0);
            vec3 specular = F * NDF * vec3(0.3);
            vec3 diffuse = color * vec3(0.03);
            
            vec3 finalColor = diffuse + specular;
            finalColor = finalColor / (finalColor + vec3(1.0));
            finalColor = pow(finalColor, vec3(1.0 / 2.2));
            
            gl_FragColor = vec4(finalColor, 1.0);
        }
    `,
    
    uniforms: {
        uWear: { value: 0.0 },
        uTemperature: { value: 80.0 },
        uGripLevel: { value: 1.0 },
        uTreadPattern: { value: null },
        uSidewallText: { value: null },
    }
};

// Create shader materials
export function createCarPaintMaterial(params = {}) {
    const uniforms = THREE.UniformsUtils.clone(CarShader.uniforms);
    
    Object.keys(params).forEach(key => {
        if (uniforms[key]) {
            uniforms[key].value = params[key];
        }
    });
    
    return new THREE.ShaderMaterial({
        vertexShader: CarShader.vertexShader,
        fragmentShader: CarShader.fragmentShader,
        uniforms: uniforms,
        lights: true,
        extensions: {
            derivatives: true,
        },
    });
}

export function createRimMaterial(params = {}) {
    const uniforms = THREE.UniformsUtils.clone(RimShader.uniforms);
    
    Object.keys(params).forEach(key => {
        if (uniforms[key]) {
            uniforms[key].value = params[key];
        }
    });
    
    return new THREE.ShaderMaterial({
        vertexShader: RimShader.vertexShader,
        fragmentShader: RimShader.fragmentShader,
        uniforms: uniforms,
        lights: true,
    });
}

export function createCaliperMaterial(params = {}) {
    const uniforms = THREE.UniformsUtils.clone(CaliperShader.uniforms);
    
    Object.keys(params).forEach(key => {
        if (uniforms[key]) {
            uniforms[key].value = params[key];
        }
    });
    
    return new THREE.ShaderMaterial({
        vertexShader: CaliperShader.vertexShader,
        fragmentShader: CaliperShader.fragmentShader,
        uniforms: uniforms,
        lights: true,
    });
}

export function createTireMaterial(params = {}) {
    const uniforms = THREE.UniformsUtils.clone(TireShader.uniforms);
    
    Object.keys(params).forEach(key => {
        if (uniforms[key]) {
            uniforms[key].value = params[key];
        }
    });
    
    return new THREE.ShaderMaterial({
        vertexShader: TireShader.vertexShader,
        fragmentShader: TireShader.fragmentShader,
        uniforms: uniforms,
        lights: true,
    });
}