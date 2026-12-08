// ECC Chromatic Aberration Shader - color fringing at edges
export const ChromaticAberrationShader = {
    uniforms: {
        tDiffuse: { value: null },
        offset: { value: 0.0015 },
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
        uniform float aspect;
        varying vec2 vUv;

        void main() {
            vec2 uv = vUv;
            vec2 offsetVec = offset * vec2(1.0, 1.0 / aspect);
            
            float r = texture2D(tDiffuse, uv + offsetVec).r;
            float g = texture2D(tDiffuse, uv).g;
            float b = texture2D(tDiffuse, uv - offsetVec).b;
            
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
        samples: { value: 16 }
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
        varying vec2 vUv;

        void main() {
            vec2 velocity = texture2D(tVelocity, vUv).rg * 2.0 - 1.0;
            velocity *= intensity * 0.5;
            
            vec4 color = vec4(0.0);
            float totalWeight = 0.0;
            
            for (int i = 0; i < 16; i++) {
                if (i >= samples) break;
                float offset = float(i) / 15.0 - 0.5;
                vec2 sampleUv = vUv + velocity * offset * 0.5;
                if (sampleUv.x >= 0.0 && sampleUv.x <= 1.0 && sampleUv.y >= 0.0 && sampleUv.y <= 1.0) {
                    color += texture2D(tDiffuse, sampleUv);
                    totalWeight += 1.0;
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
        exposure: { value: 1.0 },
        contrast: { value: 1.1 },
        saturation: { value: 1.15 },
        warmth: { value: 0.05 },
        tint: { value: 0.0 },
        shadows: { value: 0.0 },
        highlights: { value: 0.0 }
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
        uniform float exposure;
        uniform float contrast;
        uniform float saturation;
        uniform float warmth;
        uniform float tint;
        uniform float shadows;
        uniform float highlights;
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

        void main() {
            vec4 texel = texture2D(tDiffuse, vUv);
            vec3 color = texel.rgb * exposure;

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

            // Gamma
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
        bloomStrength: { value: 1.2 }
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
        varying vec2 vUv;

        void main() {
            vec4 scene = texture2D(tDiffuse, vUv);
            vec4 bloom = texture2D(tBloom, vUv);
            vec4 result = scene + bloom * bloomStrength;
            gl_FragColor = vec4(result.rgb, scene.a);
        }
    `
};

// ECC Vignette Shader - dark corners for cinematic look
export const VignetteShader = {
    uniforms: {
        tDiffuse: { value: null },
        intensity: { value: 0.5 },
        radius: { value: 1.2 },
        feather: { value: 1.0 }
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
        varying vec2 vUv;

        void main() {
            vec4 color = texture2D(tDiffuse, vUv);
            vec2 uv = vUv - 0.5;
            float dist = length(uv) * 1.414;
            float vignette = smoothstep(radius, radius - feather, dist);
            vignette = clamp(vignette * intensity, 0.0, 1.0);
            color.rgb *= (1.0 - vignette);
            gl_FragColor = color;
        }
    `
};

// ECC Film Grain Shader - analog film texture
export const FilmGrainShader = {
    uniforms: {
        tDiffuse: { value: null },
        intensity: { value: 0.03 },
        size: { value: 1.0 },
        time: { value: 0.0 }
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
        varying vec2 vUv;

        float rand(vec2 co) {
            return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
        }

        void main() {
            vec4 color = texture2D(tDiffuse, vUv);
            float noise = rand(vUv * size + vec2(time * 0.01)) * 2.0 - 1.0;
            color.rgb += noise * intensity;
            gl_FragColor = color;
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
        uniform sampler2D tDepth;
        uniform float focalDistance;
        uniform float focalLength;
        uniform float aperture;
        uniform float aspect;
        varying vec2 vUv;

        float getBlur(vec2 uv) {
            float depth = texture2D(tDepth, uv).r;
            float coc = (focalLength * aperture * (focalDistance - depth)) / (focalDistance * (depth - focalLength));
            return abs(coc);
        }

        void main() {
            float blur = getBlur(vUv);
            vec4 color = texture2D(tDiffuse, vUv);
            
            if (blur > 0.001) {
                vec2 offset = vec2(0.5, 0.5 / aspect) * blur * 2.0;
                color += texture2D(tDiffuse, vUv + offset) * 0.25;
                color += texture2D(tDiffuse, vUv - offset) * 0.25;
                color += texture2D(tDiffuse, vUv + vec2(offset.x, -offset.y)) * 0.25;
                color += texture2D(tDiffuse, vUv - vec2(offset.x, -offset.y)) * 0.25;
                color *= 0.5;
            }
            
            gl_FragColor = color;
        }
    `
};
