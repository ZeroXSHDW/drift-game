// Trackside Environment - Trees, grandstands, fences, banners for immersive track atmosphere
import * as THREE from 'three';

export class TracksideEnvironment {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.options = {
            treeCount: 60,
            grandstandCount: 4,
            fenceCount: 40,
            bannerCount: 20,
            ...options,
        };

        this.trees = [];
        this.grandstands = [];
        this.fences = [];
        this.banners = [];
        this.envGroup = null;

        this.init();
    }

    init() {
        this.envGroup = new THREE.Group();
        this.createMountainPanorama();
        this.createDistantSkyline();
        this.createTrees();
        this.createGrandstands();
        this.createFences();
        this.createBanners();
        this.scene.add(this.envGroup);
    }

    createMountainPanorama() {
        // 360-degree dual-ring procedural mountain ridge panorama eliminating flat empty horizon lines
        const buildRing = (radius, segs, baseH, ampH, seedOffset, baseHex, peakHex) => {
            const positions = [];
            const colors = [];
            const indices = [];
            const cBase = new THREE.Color(baseHex);
            const cPeak = new THREE.Color(peakHex);

            for (let i = 0; i <= segs; i++) {
                const a = (i / segs) * Math.PI * 2;
                const ridge =
                    Math.sin(a * 5 + seedOffset) * 0.42 +
                    Math.sin(a * 11 + seedOffset * 1.7) * 0.28 +
                    Math.cos(a * 19 + seedOffset * 2.3) * 0.18 +
                    Math.sin(a * 31 + seedOffset * 0.7) * 0.12;
                const h = Math.max(18, baseH + ridge * ampH);
                const x = Math.cos(a) * radius;
                const z = Math.sin(a) * radius;

                // Bottom skirt vertex + ridge peak vertex
                positions.push(x, -4, z);
                colors.push(cBase.r * 0.72, cBase.g * 0.75, cBase.b * 0.82);

                positions.push(x * 0.96, h, z * 0.96);
                const peakMix = THREE.MathUtils.clamp((h - baseH) / Math.max(1, ampH), 0, 1);
                const col = cBase.clone().lerp(cPeak, peakMix * 0.85);
                colors.push(col.r, col.g, col.b);

                if (i < segs) {
                    const b = i * 2;
                    indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
                }
            }

            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
            geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
            geo.setIndex(indices);
            geo.computeVertexNormals();

            const mat = new THREE.MeshLambertMaterial({
                vertexColors: true,
                side: THREE.DoubleSide,
            });
            const mesh = new THREE.Mesh(geo, mat);
            return mesh;
        };

        this.envGroup.add(buildRing(1020, 72, 68, 52, 0.4, 0x1e293b, 0x475569));
        this.envGroup.add(buildRing(1460, 72, 118, 86, 2.1, 0x283852, 0xcbd5e1));
    }

    createDistantSkyline() {
        // Illuminated architectural glass metropolitan/harbor skyline towers on the bay horizon
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        const grad = ctx.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0, '#3a5478');
        grad.addColorStop(1, '#23354f');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 256);

        // Architectural spandrel bands & steel mullions
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        for (let y = 0; y < 256; y += 8) {
            ctx.fillRect(0, y, 128, 2);
        }
        for (let x = 0; x < 128; x += 12) {
            ctx.fillRect(x, 0, 2, 256);
        }

        for (let r = 0; r < 28; r++) {
            for (let c = 0; c < 10; c++) {
                const roll = Math.random();
                if (roll > 0.35) {
                    ctx.fillStyle = roll > 0.78 ? '#fef08a' : 'rgba(125, 211, 252, 0.62)';
                    ctx.fillRect(4 + c * 12, 3 + r * 9, 8, 5);
                }
            }
        }
        const winTex = new THREE.CanvasTexture(canvas);
        winTex.wrapS = THREE.RepeatWrapping;
        winTex.wrapT = THREE.RepeatWrapping;

        const towerMat = new THREE.MeshStandardMaterial({
            color: 0xdbeafe,
            map: winTex,
            roughness: 0.32,
            metalness: 0.65,
        });

        const skylineGroup = new THREE.Group();
        for (let i = 0; i < 22; i++) {
            const a = -0.75 + (i / 22) * 1.65; // Clustered along scenic bay arc
            const dist = 540 + (i % 4) * 55;
            const w = 22 + (i % 3) * 10;
            const h = 48 + ((i * 29) % 85);
            const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), towerMat);
            tower.position.set(Math.cos(a) * dist, h * 0.5 - 1, Math.sin(a) * dist);
            tower.rotation.y = -a;
            skylineGroup.add(tower);
        }
        this.envGroup.add(skylineGroup);
    }

    createTrees() {
        const treeGroup = new THREE.Group();

        for (let i = 0; i < this.options.treeCount; i++) {
            const angle = Math.random() * Math.PI * 2;
            const radius = 720 + Math.random() * 150;
            const x = Math.cos(angle) * radius;
            const z = Math.sin(angle) * radius;

            const tree = this.createTree();
            tree.position.set(x, 0, z);
            tree.rotation.y = Math.random() * Math.PI * 2;
            treeGroup.add(tree);
            this.trees.push(tree);
        }

        this.envGroup.add(treeGroup);
    }

    createTree() {
        const tree = new THREE.Group();

        // Trunk (720m background ring — outside near shadow frustum so skip shadow-pass overhead)
        const trunkGeo = new THREE.CylinderGeometry(0.3, 0.5, 4, 6);
        const trunkMat = new THREE.MeshLambertMaterial({ color: 0x3d2b1f });
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 2;
        tree.add(trunk);

        // Foliage layers
        const foliageMat = new THREE.MeshLambertMaterial({ color: 0x2d5a27 });
        const layers = 3;
        for (let l = 0; l < layers; l++) {
            const layerGeo = new THREE.ConeGeometry(2.5 - l * 0.5, 3 - l * 0.5, 6);
            const layer = new THREE.Mesh(layerGeo, foliageMat);
            layer.position.y = 4 + l * 1.3;
            tree.add(layer);
        }

        return tree;
    }

    createGrandstands() {
        const grandstandGroup = new THREE.Group();

        const positions = [
            [-700, 0, -300],
            [700, 0, -300],
            [-700, 0, 300],
            [700, 0, 300],
        ];

        positions.forEach((pos, i) => {
            const stand = this.createGrandstand();
            stand.position.set(pos[0], pos[1], pos[2]);
            stand.rotation.y = i % 2 === 0 ? 0 : Math.PI;
            stand.castShadow = true;
            stand.receiveShadow = true;
            grandstandGroup.add(stand);
            this.grandstands.push(stand);
        });

        this.envGroup.add(grandstandGroup);
    }

    createGrandstand() {
        const stand = new THREE.Group();

        // Concrete structure
        const baseGeo = new THREE.BoxGeometry(80, 10, 20);
        const baseMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.7 });
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.position.y = 5;
        base.castShadow = true;
        stand.add(base);

        // Seating rows
        const seatGeo = new THREE.BoxGeometry(78, 2, 18);
        const seatMat = new THREE.MeshStandardMaterial({ color: 0xcc4444, roughness: 0.8 });
        for (let r = 0; r < 6; r++) {
            const seat = new THREE.Mesh(seatGeo, seatMat);
            seat.position.y = 10 + r * 2.5;
            seat.position.z = -9 + r * 0.5;
            seat.castShadow = true;
            stand.add(seat);
        }

        // Roof
        const roofGeo = new THREE.BoxGeometry(84, 3, 24);
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.6 });
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.y = 22;
        roof.castShadow = true;
        stand.add(roof);

        // Support pillars
        const pillarGeo = new THREE.BoxGeometry(2, 12, 2);
        const pillarMat = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.7 });
        [-1, 1].forEach(sx => {
            [-1, 1].forEach(sz => {
                const pillar = new THREE.Mesh(pillarGeo, pillarMat);
                pillar.position.set(sx * 38, 11, sz * 8);
                pillar.castShadow = true;
                stand.add(pillar);
            });
        });

        return stand;
    }

    createFences() {
        const fenceGroup = new THREE.Group();
        const trackRadius = 680;

        for (let i = 0; i < this.options.fenceCount; i++) {
            const angle = (i / this.options.fenceCount) * Math.PI * 2;
            const x = Math.cos(angle) * trackRadius;
            const z = Math.sin(angle) * trackRadius;

            const fence = this.createFenceSection();
            fence.position.set(x, 0, z);
            fence.rotation.y = angle;
            fenceGroup.add(fence);
            this.fences.push(fence);
        }

        this.envGroup.add(fenceGroup);
    }

    createFenceSection() {
        const fence = new THREE.Group();

        const postGeo = new THREE.BoxGeometry(0.15, 2, 0.15);
        const postMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
        const railMat = new THREE.MeshStandardMaterial({ color: 0xff0000, roughness: 0.3 });

        // Posts
        [-1, 0, 1].forEach(offsetX => {
            const post = new THREE.Mesh(postGeo, postMat);
            post.position.set(offsetX * 1.5, 1, 0);
            fence.add(post);
        });

        // Rails
        [-0.7, 0.7].forEach(y => {
            const railGeo = new THREE.BoxGeometry(3, 0.1, 0.1);
            const rail = new THREE.Mesh(railGeo, railMat);
            rail.position.set(0, y, 0);
            fence.add(rail);
        });

        return fence;
    }

    createBanners() {
        const bannerGroup = new THREE.Group();
        const trackRadius = 640;

        const bannerTextures = [
            { color: 0xff0000, text: 'DRIFT' },
            { color: 0x00ff00, text: 'KING' },
            { color: 0x0000ff, text: 'PRO' },
            { color: 0xffff00, text: 'SPEED' },
            { color: 0xff00ff, text: 'DRIFT' },
        ];

        for (let i = 0; i < this.options.bannerCount; i++) {
            const angle = (i / this.options.bannerCount) * Math.PI * 2;
            const x = Math.cos(angle) * trackRadius;
            const z = Math.sin(angle) * trackRadius;

            const bannerData = bannerTextures[i % bannerTextures.length];
            const banner = this.createBanner(bannerData.color);
            banner.position.set(x, 3, z);
            banner.rotation.y = angle;
            bannerGroup.add(banner);
            this.banners.push(banner);
        }

        this.envGroup.add(bannerGroup);
    }

    createBanner(color) {
        const banner = new THREE.Group();

        const boardGeo = new THREE.BoxGeometry(6, 1.5, 0.2);
        const boardMat = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.4,
            metalness: 0.2,
        });
        const board = new THREE.Mesh(boardGeo, boardMat);
        board.castShadow = true;
        banner.add(board);

        // Pole
        const poleGeo = new THREE.BoxGeometry(0.1, 4, 0.1);
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(0, -1.25, 0);
        banner.add(pole);

        return banner;
    }

    update(_delta) {
        // Animate banners in wind
        this.banners.forEach((banner, i) => {
            const wind = Math.sin(Date.now() * 0.002 + i) * 0.1;
            banner.rotation.z = wind;
        });
    }

    dispose() {
        if (this.envGroup) {
            this.scene.remove(this.envGroup);
        }
    }
}
