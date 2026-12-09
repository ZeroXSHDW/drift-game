import * as THREE from 'three';

// ECC Chromatic Aberration Shader - color fringing at edges
export const ChromaticAberrationShader = {
    uniforms: {
        tDiffuse: { value: null },
        offset: { value: 0.0015 },
        radialOffset: { value: 0.0008 },
        aspect: { value: 1.0 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float offset;
        uniform float radialOffset;
        uniform float aspect;
        varying vec2 vUv;

        void main() {
            vec2 uv = vUv;
            vec2 center = vec2(0.5);
            vec2 offsetVec = offset * vec2(1.0, 1.0 / aspect);
            
            // Radial chromatic aberration (lens distortion)
            vec2 toCenter = uv - center;
            float dist = length(toCenter);
            float radialDist = dist * radialOffset;
            vec2 radialVec = normalize(toCenter) * radialDist;
            
            float r = texture2D(tDiffuse, uv + offsetVec + radialVec).r;
            float g = texture2D(tDiffuse, uv).g;
            float b = texture2D(tDiffuse, uv - offsetVec - radialVec).b;
            
            gl_FragColor = vec4(r, g, b, 1.0);
        }
    `
};

// ECC Motion Blur Shader - velocity-based motion blur
export const MotionBlurShader = {
    uniforms: {
        tDiffuse: { value: null },
        tVelocity: { value: null },
        intensity: { value: 0.5 },
        samples: { value: 16 },
        shutterAngle: { value: 180.0 },
        cameraVelocity: { value: new THREE.Vector2(0.0, 0.0) }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tVelocity;
        uniform float intensity;
        uniform int samples;
        uniform float shutterAngle;
        uniform vec2 cameraVelocity;
        varying vec2 vUv;

        void main() {
            vec2 velocity = texture2D(tVelocity, vUv).rg * 2.0 - 1.0;
            
            // Add camera velocity
            velocity += cameraVelocity;
            
            // Shutter angle affects blur length (180 = standard)
            float shutterFactor = shutterAngle / 360.0;
            velocity *= intensity * shutterFactor * 0.5;
            
            vec4 color = vec4(0.0);
            float totalWeight = 0.0;
            
            // Use variable sample count based on velocity magnitude
            float velLength = length(velocity);
            int effectiveSamples = min(samples, max(4, int(velLength * 30.0 + 4.0)));
            
            for (int i = 0; i < 32; i++) {
                if (i >= effectiveSamples) break;
                float offset = (float(i) / float(effectiveSamples - 1)) - 0.5;
                vec2 sampleUv = vUv + velocity * offset;
                if (sampleUv.x >= 0.0 && sampleUv.x <= 1.0 && sampleUv.y >= 0.0 && sampleUv.y <= 1.0) {
                    // Weight samples toward center for smoother blur
                    float weight = 1.0 - abs(offset * 2.0);
                    weight *= weight;
                    color += texture2D(tDiffuse, sampleUv) * weight;
                    totalWeight += weight;
                }
            }
            
            if (totalWeight > 0.0) {
                color /= totalWeight;
            } else {
                color = texture2D(tDiffuse, vUv);
            }
            
            gl_FragColor = color;
        }
    `
};

// ECC Color Grade / LUT Shader - cinematic color grading
export const ColorGradeShader = {
    uniforms: {
        tDiffuse: { value: null },
        tLut: { value: null },
        lutIntensity: { value: 1.0 },
        exposure: { value: 1.0 },
        contrast: { value: 1.1 },
        saturation: { value: 1.15 },
        warmth: { value: 0.05 },
        tint: { value: 0.0 },
        shadows: { value: 0.0 },
        highlights: { value: 0.0 },
        // Lift/Gamma/Gain
        lift: { value: new THREE.Vector3(0.0, 0.0, 0.0) },
        gamma: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
        gain: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
        // Film curve
        filmCurve: { value: 1.0 },
        // Vignette
        vignetteAmount: { value: 0.0 },
        vignetteRadius: { value: 1.0 },
        vignetteFeather: { value: 0.5 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tLut;
        uniform float lutIntensity;
        uniform float exposure;
        uniform float contrast;
        uniform float saturation;
        uniform float warmth;
        uniform float tint;
        uniform float shadows;
        uniform float highlights;
        uniform vec3 lift;
        uniform vec3 gamma;
        uniform vec3 gain;
        uniform float filmCurve;
        uniform float vignetteAmount;
        uniform float vignetteRadius;
        uniform float vignetteFeather;
        varying vec2 vUv;

        vec3 rgbToHsl(vec3 c) {
            vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
            vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
            vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
            float d = q.x - min(q.w, q.y);
            float e = min(1.0, max(0.0, d / (q.w < 1e-6 ? 1.0 : q.w)));
            return vec3(q.z + (q.w - q.z) * e * 0.5, e, q.x + q.w);
        }

        vec3 hslToRgb(vec3 c) {
            vec3 rgb = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
            return c.z + c.y * (rgb - 0.5) * (1.0 - abs(2.0 * c.z - 1.0));
        }

        // ACES filmic tone mapping
        vec3 acesFilm(vec3 x) {
            float a = 2.51;
            float b = 0.03;
            float c = 2.43;
            float d = 0.59;
            float e = 0.14;
            return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }

        // Reinhard tone mapping
        vec3 reinhard(vec3 x) {
            return x / (1.0 + x);
        }

        void main() {
            vec4 texel = texture2D(tDiffuse, vUv);
            vec3 color = texel.rgb * exposure;

            // Lift (shadows)
            color += lift;

            // Gamma (midtones)
            color = pow(max(color, 0.0), 1.0 / max(gamma, 0.001));

            // Gain (highlights)
            color *= gain;

            // Contrast around middle gray
            color = mix(vec3(0.5), color, contrast);

            // Saturation in HSL
            vec3 hsl = rgbToHsl(color);
            hsl.y *= saturation;
            color = hslToRgb(hsl);

            // Warmth / Tint
            color.r += warmth;
            color.g -= warmth * 0.5;
            color.b -= warmth * 0.3;
            color.r += tint * 0.5;
            color.b += tint * 0.5;

            // Shadows / Highlights lift
            float lum = dot(color, vec3(0.2126, 0.7152, 0.0722));
            color += shadows * (1.0 - lum) * 0.3;
            color += highlights * lum * 0.2;

            // Film curve (ACES-style)
            if (filmCurve > 0.0) {
                color = mix(color, acesFilm(color), filmCurve);
            }

            // Vignette
            if (vignetteAmount > 0.0) {
                vec2 uv = vUv - 0.5;
                float dist = length(uv) * 1.414;
                float vignette = smoothstep(vignetteRadius, vignetteRadius - vignetteFeather, dist);
                vignette = clamp(vignette * vignetteAmount, 0.0, 1.0);
                color *= (1.0 - vignette);
            }

            // LUT lookup
            if (lutIntensity > 0.0) {
                // Simple 3D LUT sampling (assuming 16x16x16 LUT in 256x16 texture)
                vec3 lutCoord = color * 15.0 / 16.0 + 0.5 / 16.0;
                float sliceSize = 1.0 / 16.0;
                float sliceZ = floor(lutCoord.z * 16.0) * sliceSize;
                vec2 lutUv = vec2(
                    lutCoord.x + fract(lutCoord.z * 16.0) * sliceSize,
                    lutCoord.y
                );
                vec3 lutColor = texture2D(tLut, lutUv).rgb;
                color = mix(color, lutColor, lutIntensity);
            }

            // Final gamma
            color = pow(color, vec3(1.0 / 2.2));

            gl_FragColor = vec4(color, texel.a);
        }
    `
};

// ECC Bloom Composite Shader - combine bloom with scene
export const BloomCompositeShader = {
    uniforms: {
        tDiffuse: { value: null },
        tBloom: { value: null },
        bloomStrength: { value: 1.2 },
        bloomThreshold: { value: 0.85 },
        bloomKnee: { value: 0.1 },
        bloomTint: { value: new THREE.Vector3(1.0, 0.95, 0.9) }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tBloom;
        uniform float bloomStrength;
        uniform float bloomThreshold;
        uniform float bloomKnee;
        uniform vec3 bloomTint;
        varying vec2 vUv;

        void main() {
            vec4 scene = texture2D(tDiffuse, vUv);
            vec4 bloom = texture2D(tBloom, vUv);
            
            // Soft threshold for bloom
            vec3 sceneLum = scene.rgb * vec3(0.2126, 0.7152, 0.0722);
            float threshold = max(sceneLum.r - bloomThreshold, 0.0);
            threshold *= threshold;
            threshold /= (bloomKnee + 1e-5);
            
            // Apply bloom with tint (warm highlights)
            vec3 bloomColor = bloom.rgb * bloomTint;
            vec3 result = scene.rgb + bloomColor * bloomStrength;
            
            gl_FragColor = vec4(result, scene.a);
        }
    `
};

// ECC Vignette Shader - dark corners for cinematic look
export const VignetteShader = {
    uniforms: {
        tDiffuse: { value: null },
        intensity: { value: 0.5 },
        radius: { value: 1.2 },
        feather: { value: 1.0 },
        shape: { value: 1.0 }, // 0 = round, 1 = rectangular
        color: { value: new THREE.Vector3(0.0, 0.0, 0.0) }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float intensity;
        uniform float radius;
        uniform float feather;
        uniform float shape;
        uniform vec3 color;
        varying vec2 vUv;

        void main() {
            vec4 texColor = texture2D(tDiffuse, vUv);
            vec2 uv = vUv - 0.5;
            
            // Shape control: mix between circular and rectangular vignette
            float distRound = length(uv) * 1.414;
            float distRect = max(abs(uv.x), abs(uv.y)) * 1.414;
            float dist = mix(distRound, distRect, shape);
            
            float vignette = smoothstep(radius, radius - feather, dist);
            vignette = clamp(vignette * intensity, 0.0, 1.0);
            
            // Apply vignette as color multiplication (darker) or overlay
            vec3 finalColor = mix(texColor.rgb, color, vignette);
            texColor.rgb = mix(texColor.rgb, finalColor, vignette);
            
            gl_FragColor = texColor;
        }
    `
};

// ECC Film Grain Shader - analog film texture
export const FilmGrainShader = {
    uniforms: {
        tDiffuse: { value: null },
        intensity: { value: 0.03 },
        size: { value: 1.0 },
        time: { value: 0.0 },
        grainType: { value: 0 }, // 0 = simple, 1 = colored, 2 = halftone
        temporalJitter: { value: 0.5 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float intensity;
        uniform float size;
        uniform float time;
        uniform int grainType;
        uniform float temporalJitter;
        varying vec2 vUv;

        // High-quality hash function
        uint hash(uint x) {
            x ^= x >> 16;
            x *= 0x7feb352d;
            x ^= x >> 15;
            x *= 0x846ca68b;
            x ^= x >> 16;
            return x;
        }

        uint hash2(uvec2 v) {
            return hash(v.x ^ (v.y * 0x9e3779b9));
        }

        float rand(vec2 co) {
            uvec2 cell = uvec2(floor(co));
            return float(hash2(cell)) / 4294967295.0;
        }

        // Blue noise inspired grain
        float blueNoise(vec2 uv, float time) {
            vec2 i = floor(uv);
            vec2 f = fract(uv);
            f = f * f * (3.0 - 2.0 * f); // Smoothstep
            
            float a = rand(i);
            float b = rand(i + vec2(1.0, 0.0));
            float c = rand(i + vec2(0.0, 1.0));
            float d = rand(i + vec2(1.0, 1.0));
            
            return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
            vec4 color = texture2D(tDiffuse, vUv);
            
            // Temporal jitter for animation
            vec2 jitterUv = vUv * size + vec2(time * 0.003, time * 0.005);
            
            float noise = 0.0;
            if (grainType == 0) {
                // Simple grayscale grain
                noise = blueNoise(jitterUv, time) * 2.0 - 1.0;
                color.rgb += noise * intensity;
            } else if (grainType == 1) {
                // Colored grain (RGB channels independently)
                float nR = blueNoise(jitterUv + vec2(123.45, 678.90), time) * 2.0 - 1.0;
                float nG = blueNoise(jitterUv + vec2(234.56, 789.01), time) * 2.0 - 1.0;
                float nB = blueNoise(jitterUv + vec2(345.67, 890.12), time) * 2.0 - 1.0;
                color.r += nR * intensity;
                color.g += nG * intensity;
                color.b += nB * intensity;
            } else if (grainType == 2) {
                // Halftone-style grain
                float ht = blueNoise(jitterUv * 4.0, time);
                ht = step(0.5, ht);
                color.rgb += (ht - 0.5) * intensity * 2.0;
            }
            
            gl_FragColor = color;
        }
    `
};

// ECC Volumetric Fog Shader - atmospheric scattering and light rays
export const VolumetricFogShader = {
    uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        fogColor: { value: new THREE.Color(0x446688) },
        fogDensity: { value: 0.1 },
        fogHeight: { value: 50.0 },
        lightPosition: { value: new THREE.Vector3(100, 200, 100) },
        lightIntensity: { value: 1.5 },
        lightColor: { value: new THREE.Color(0xffeecc) },
        timeOfDay: { value: 0.0 },
        windDirection: { value: new THREE.Vector2(0.5, 0.0) },
        windStrength: { value: 0.3 },
        cameraNear: { value: 0.1 },
        cameraFar: { value: 2000.0 },
        sunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.3) },
        sunIntensity: { value: 1.0 },
        mieScattering: { value: 0.005 },
        rayleighScattering: { value: 0.003 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform vec3 fogColor;
        uniform float fogDensity;
        uniform float fogHeight;
        uniform vec3 lightPosition;
        uniform float lightIntensity;
        uniform vec3 lightColor;
        uniform float timeOfDay;
        uniform vec2 windDirection;
        uniform float windStrength;
        uniform float cameraNear;
        uniform float cameraFar;
        uniform vec3 sunDirection;
        uniform float sunIntensity;
        uniform float mieScattering;
        uniform float rayleighScattering;
        varying vec2 vUv;

        // Reconstruct view-space depth from depth buffer
        float getDepth(vec2 uv) {
            float z = texture2D(tDepth, uv).r;
            // Perspective depth reconstruction
            return (2.0 * cameraNear * cameraFar) / (cameraFar + cameraNear - z * (cameraFar - cameraNear));
        }

        float calculateFogFactor(float depth, float density) {
            // Exponential squared fog for more realistic falloff
            return 1.0 - exp(-density * density * depth * depth * 0.001);
        }

        // Henyey-Greenstein phase function for Mie scattering
        float henyeyGreenstein(float cosTheta, float g) {
            float g2 = g * g;
            float denom = 1.0 + g2 - 2.0 * g * cosTheta;
            return (1.0 - g2) / (denom * sqrt(denom));
        }

        vec3 calculateLightScattering(vec3 viewDir, vec2 uv, float fogFactor, float time, float depth) {
            vec3 sunDir = normalize(sunDirection);
            float cosTheta = max(dot(viewDir, sunDir), 0.0);
            
            // Rayleigh scattering (blue sky)
            float rayleighPhase = 0.75 * (1.0 + cosTheta * cosTheta);
            
            // Mie scattering (sun glow/haze)
            float g = 0.76; // Asymmetry parameter for haze
            float miePhase = henyeyGreenstein(cosTheta, g);
            
            // Time of day variation
            float sunHeight = sunDir.y;
            float dayFactor = smoothstep(-0.1, 0.3, sunHeight);
            
            // Wind distortion for volumetric movement
            vec2 wind = windDirection * windStrength * sin(time * 1.5 + uv.x * 10.0);
            vec2 distortedUv = uv + wind * 0.02;
            
            // Ray march for volumetric light shafts
            vec3 accum = vec3(0.0);
            int steps = 16;
            float stepSize = depth / float(steps) * 0.5;
            
            for (int i = 0; i < 32; i++) {
                if (i >= steps) break;
                float t = float(i) / float(steps - 1);
                vec2 marchUv = distortedUv + viewDir.xy * t * 0.15;
                
                // Clamp to screen bounds
                if (marchUv.x < 0.0 || marchUv.x > 1.0 || marchUv.y < 0.0 || marchUv.y > 1.0) break;
                
                float sampleDepth = getDepth(marchUv);
                if (sampleDepth <= 0.0) break;
                
                float sampleFog = calculateFogFactor(sampleDepth, fogDensity);
                
                // Light scattering at this point
                vec3 scatterDir = normalize(sunDir);
                float cosThetaSample = max(dot(normalize(vec3(marchUv - 0.5, 1.0)), scatterDir), 0.0);
                
                float rayleighSample = rayleighPhase * rayleighScattering;
                float mieSample = henyeyGreenstein(cosThetaSample, g) * mieScattering;
                
                vec3 scatterColor = lightColor * (rayleighSample + mieSample);
                accum += scatterColor * sampleFog * sunIntensity * (1.0 - t * 0.5);
            }
            
            // Ambient fog scattering
            vec3 ambientScatter = fogColor * rayleighScattering * 0.5 * dayFactor;
            
            return accum + ambientScatter * fogFactor;
        }

        void main() {
            float depth = getDepth(vUv);
            if (depth <= 0.0) {
                gl_FragColor = texture2D(tDiffuse, vUv);
                return;
            }
            
            // Calculate view direction
            vec2 uv = vUv - 0.5;
            vec3 viewDir = normalize(vec3(uv * 2.0, 1.0));
            
            // Time-of-day fog adjustment
            float timeInfluence = timeOfDay * 0.5 + 0.5;
            float adjustedDensity = fogDensity * (0.5 + 0.5 * timeInfluence);
            
            // Height-based fog (more fog at lower altitudes)
            float heightFactor = clamp(1.0 - depth / fogHeight, 0.0, 1.0);
            float fogFactor = calculateFogFactor(depth, adjustedDensity) * heightFactor;
            
            // Light scattering
            vec3 lightEffect = calculateLightScattering(viewDir, vUv, fogFactor, timeOfDay, depth);
            
            vec4 sceneColor = texture2D(tDiffuse, vUv);
            
            // Apply volumetric fog
            vec3 finalColor = mix(sceneColor.rgb, fogColor, fogFactor * 0.7 + 0.1);
            
            // Add light rays and god rays
            finalColor += lightEffect * 0.6;
            
            // Subtle sun glare when looking toward sun
            float sunDot = max(dot(viewDir, normalize(sunDirection)), 0.0);
            if (sunDot > 0.95) {
                float glare = pow(sunDot, 100.0) * sunIntensity * 0.5 * (1.0 - fogFactor);
                finalColor += lightColor * glare;
            }
            
            gl_FragColor = vec4(finalColor, sceneColor.a);
        }
    `
};

// ECC Depth of Field Shader - selective focus
export const DepthOfFieldShader = {
    uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        focalDistance: { value: 10.0 },
        focalLength: { value: 0.05 },
        aperture: { value: 0.02 },
        aspect: { value: 1.0 },
        bokehShape: { value: 0.0 }, // 0 = circular, 1 = hexagonal
        maxBlur: { value: 0.02 },
        nearBlurMax: { value: 0.015 },
        farBlurMax: { value: 0.02 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform float focalDistance;
        uniform float focalLength;
        uniform float aperture;
        uniform float aspect;
        uniform float bokehShape;
        uniform float maxBlur;
        uniform float nearBlurMax;
        uniform float farBlurMax;
        varying vec2 vUv;

        // Hexagon bokeh shape
        vec2 hexagon(vec2 uv) {
            vec2 p = abs(uv);
            return max(p.x * 0.866025 + p.y * 0.5, p.y);
        }

        float getCoC(vec2 uv) {
            float depth = texture2D(tDepth, uv).r;
            // Convert to view-space depth (approximate)
            float viewDepth = depth * 2000.0;
            float coc = (focalLength * aperture * (focalDistance - viewDepth)) / (focalDistance * (viewDepth - focalLength));
            return coc;
        }

        void main() {
            float coc = getCoC(vUv);
            float absCoc = abs(coc);
            
            // Clamp CoC
            if (coc < 0.0) {
                absCoc = min(absCoc, nearBlurMax);
            } else {
                absCoc = min(absCoc, farBlurMax);
            }
            absCoc = min(absCoc, maxBlur);
            
            vec4 color = texture2D(tDiffuse, vUv);
            
            if (absCoc > 0.001) {
                // Sample count based on blur radius
                int samples = max(4, int(absCoc * 100.0));
                samples = min(samples, 16);
                
                vec4 accum = color;
                float totalWeight = 1.0;
                
                // Poisson disk sampling pattern for better bokeh
                vec2 offsets[16] = vec2[](
                    vec2(-0.326212, -0.40581), vec2(-0.840144, -0.07358), vec2(-0.695914, 0.457137),
                    vec2(-0.203345, 0.620716), vec2(0.96234, -0.194983), vec2(0.473434, -0.480026),
                    vec2(0.519456, 0.767022), vec2(0.185461, -0.893124), vec2(0.507431, 0.064425),
                    vec2(0.896422, 0.438789), vec2(-0.32194, -0.932615), vec2(-0.791559, -0.59771),
                    vec2(-0.128805, 0.420208), vec2(-0.592714, 0.26538), vec2(-0.814834, 0.236487),
                    vec2(-0.237596, -0.776411)
                );
                
                for (int i = 0; i < 16; i++) {
                    if (i >= samples) break;
                    
                    vec2 offset = offsets[i] * absCoc * 2.0;
                    
                    // Apply bokeh shape
                    float shapeFactor = 1.0;
                    if (bokehShape > 0.5) {
                        shapeFactor = hexagon(offset) / length(offset);
                    }
                    offset *= shapeFactor;
                    
                    vec2 sampleUv = vUv + offset;
                    if (sampleUv.x >= 0.0 && sampleUv.x <= 1.0 && sampleUv.y >= 0.0 && sampleUv.y <= 1.0) {
                        float sampleCoc = getCoC(sampleUv);
                        // Only blend samples with similar depth (avoid bleeding)
                        if (abs(sampleCoc - coc) < absCoc * 2.0 + 0.01) {
                            float weight = 1.0 - float(i) / float(samples);
                            accum += texture2D(tDiffuse, sampleUv) * weight;
                            totalWeight += weight;
                        }
                    }
                }
                
                color = accum / totalWeight;
            }
            
            gl_FragColor = color;
        }
    `
};

// ECC Lens Flare Shader - anamorphic lens flares for bright lights
export const LensFlareShader = {
    uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        sunPosition: { value: new THREE.Vector3(0, 1, 0) },
        sunColor: { value: new THREE.Color(0xffeeaa) },
        sunIntensity: { value: 1.0 },
        cameraPosition: { value: new THREE.Vector3(0, 0, 0) },
        time: { value: 0.0 },
        threshold: { value: 0.9 },
        ghostCount: { value: 8 },
        anamorphicRatio: { value: 2.39 },
        flareTint: { value: new THREE.Vector3(1.0, 0.8, 0.5) }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform vec3 sunPosition;
        uniform vec3 sunColor;
        uniform float sunIntensity;
        uniform vec3 cameraPosition;
        uniform float time;
        uniform float threshold;
        uniform int ghostCount;
        uniform float anamorphicRatio;
        uniform vec3 flareTint;
        varying vec2 vUv;

        float rand(vec2 co) {
            return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
        }

        vec3 ghost(vec2 uv, float dist, float size, float intensity, vec3 color) {
            float falloff = 1.0 - smoothstep(0.0, 1.5, length(uv) * 2.0);
            falloff *= falloff;
            float ghost = exp(-length(uv) * size * 10.0) * intensity * falloff;
            return color * ghost;
        }

        void main() {
            vec4 scene = texture2D(tDiffuse, vUv);
            
            // Screen-space sun position (simplified - in practice would use view projection)
            vec2 sunScreen = (sunPosition.xy * 0.5 + 0.5); // Approximate
            
            vec2 toSun = vUv - sunScreen;
            float distToSun = length(toSun);
            
            // Anamorphic stretch
            toSun.x *= anamorphicRatio;
            
            // Main flare elements
            vec3 flareColor = vec3(0.0);
            
            // Central glare
            float centralGlare = exp(-distToSun * 20.0) * sunIntensity * 2.0;
            flareColor += sunColor * centralGlare;
            
            // Ghost reflections
            for (int i = 1; i <= 16; i++) {
                if (i > ghostCount) break;
                float f = float(i) / 16.0;
                vec2 ghostPos = -toSun * f;
                float ghostSize = 5.0 + f * 10.0;
                float ghostIntensity = (1.0 - f) * sunIntensity * 0.5;
                flareColor += ghost(vUv + ghostPos, f, ghostSize, ghostIntensity, sunColor * flareTint);
            }
            
            // Chromatic aberration on flare
            float r = texture2D(tDiffuse, vUv + toSun * 0.01).r;
            float b = texture2D(tDiffuse, vUv - toSun * 0.01).b;
            flareColor.r += (r - scene.r) * 0.3;
            flareColor.b += (b - scene.b) * 0.3;
            
            // Bloom from bright areas
            float luminance = dot(scene.rgb, vec3(0.2126, 0.7152, 0.0722));
            if (luminance > threshold) {
                float bloom = pow((luminance - threshold) / (1.0 - threshold), 2.0);
                flareColor += scene.rgb * bloom * 0.5;
            }
            
            vec3 finalColor = scene.rgb + flareColor;
            gl_FragColor = vec4(finalColor, scene.a);
        }
    `
};

// ECC Screen Space Reflections Shader
export const SSRShader = {
    uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        tNormal: { value: null },
        cameraNear: { value: 0.1 },
        cameraFar: { value: 2000.0 },
        cameraProjectionMatrix: { value: new THREE.Matrix4() },
        cameraInverseProjectionMatrix: { value: new THREE.Matrix4() },
        resolution: { value: new THREE.Vector2(1920, 1080) },
        thickness: { value: 0.5 },
        maxSteps: { value: 32 },
        fadeDistance: { value: 50.0 },
        fresnel: { value: 0.025 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform sampler2D tNormal;
        uniform float cameraNear;
        uniform float cameraFar;
        uniform mat4 cameraProjectionMatrix;
        uniform mat4 cameraInverseProjectionMatrix;
        uniform vec2 resolution;
        uniform float thickness;
        uniform int maxSteps;
        uniform float fadeDistance;
        uniform float fresnel;
        varying vec2 vUv;

        // Reconstruct view-space position from depth
        vec3 getViewPosition(vec2 uv) {
            float z = texture2D(tDepth, uv).r;
            vec4 clip = vec4(uv * 2.0 - 1.0, z, 1.0);
            vec4 view = cameraInverseProjectionMatrix * clip;
            return view.xyz / view.w;
        }

        vec3 getViewNormal(vec2 uv) {
            vec3 normal = texture2D(tNormal, uv).rgb * 2.0 - 1.0;
            return normalize(normal);
        }

        float getDepth(vec2 uv) {
            return texture2D(tDepth, uv).r;
        }

        void main() {
            vec3 viewPos = getViewPosition(vUv);
            vec3 viewNormal = getViewNormal(vUv);
            vec3 viewDir = normalize(-viewPos);
            
            // Reflect view direction
            vec3 reflectDir = reflect(viewDir, viewNormal);
            
            // Fresnel effect
            float fresnelTerm = fresnel + (1.0 - fresnel) * pow(1.0 - max(dot(viewNormal, -viewDir), 0.0), 5.0);
            
            // Ray march in view space
            vec3 rayOrigin = viewPos;
            vec3 rayDir = reflectDir;
            
            float stepSize = 0.5;
            float maxDist = fadeDistance;
            float dist = 0.0;
            
            vec2 hitUv = vUv;
            bool hit = false;
            
            for (int i = 0; i < 64; i++) {
                if (i >= maxSteps) break;
                
                rayOrigin += rayDir * stepSize;
                dist += stepSize;
                
                if (dist > maxDist) break;
                
                // Project back to screen space
                vec4 clip = cameraProjectionMatrix * vec4(rayOrigin, 1.0);
                clip.xyz /= clip.w;
                vec2 uv = clip.xy * 0.5 + 0.5;
                
                if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
                
                float sceneDepth = getDepth(uv);
                float rayDepth = (2.0 * cameraNear * cameraFar) / (cameraFar + cameraNear - clip.z * (cameraFar - cameraNear));
                
                // Check if we hit something
                if (sceneDepth > 0.0 && abs(sceneDepth - rayDepth) < thickness) {
                    hitUv = uv;
                    hit = true;
                    break;
                }
                
                // Increase step size with distance (exponential)
                stepSize *= 1.1;
            }
            
            vec3 reflectionColor = vec3(0.0);
            if (hit) {
                reflectionColor = texture2D(tDiffuse, hitUv).rgb;
                
                // Fade based on distance and angle
                float distFade = 1.0 - smoothstep(0.0, fadeDistance, dist);
                float angleFade = max(dot(viewNormal, -viewDir), 0.0);
                reflectionColor *= fresnelTerm * distFade * angleFade;
            }
            
            vec4 scene = texture2D(tDiffuse, vUv);
            vec3 finalColor = mix(scene.rgb, reflectionColor, 0.5);
            
            gl_FragColor = vec4(finalColor, scene.a);
        }
    `
};
