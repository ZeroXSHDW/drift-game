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
            ...options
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
        this.createTrees();
        this.createGrandstands();
        this.createFences();
        this.createBanners();
        this.scene.add(this.envGroup);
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
            tree.castShadow = true;
            tree.receiveShadow = true;
            treeGroup.add(tree);
            this.trees.push(tree);
        }

        this.envGroup.add(treeGroup);
    }

    createTree() {
        const tree = new THREE.Group();

        // Trunk
        const trunkGeo = new THREE.CylinderGeometry(0.3, 0.5, 4, 8);
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3d2b1f, roughness: 0.8 });
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 2;
        trunk.castShadow = true;
        tree.add(trunk);

        // Foliage layers
        const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2d5a27, roughness: 0.9 });
        const layers = 4;
        for (let l = 0; l < layers; l++) {
            const layerGeo = new THREE.ConeGeometry(2.5 - l * 0.4, 3 - l * 0.5, 8);
            const layer = new THREE.Mesh(layerGeo, foliageMat);
            layer.position.y = 4 + l * 1.2;
            layer.castShadow = true;
            tree.add(layer);
        }

        return tree;
    }

    createGrandstands() {
        const grandstandGroup = new THREE.Group();

        const positions = [
            [-700, 0, -300], [700, 0, -300],
            [-700, 0, 300], [700, 0, 300]
        ];

        positions.forEach((pos, i) => {
            const stand = this.createGrandstand();
            stand.position.set(pos[0], pos[1], pos[2]);
            stand.rotation.y = (i % 2 === 0) ? 0 : Math.PI;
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
            { color: 0xff00ff, text: 'DRIFT' }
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
            metalness: 0.2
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

    update(delta) {
        // Animate banners in wind
        this.banners.forEach((banner, i) => {
            const wind = Math.sin(Date.now() * 0.002 + i) * 0.1;
            banner.rotation.z = wind;
        });
    }

    dispose() {
        if (this.envGroup) this.scene.remove(this.envGroup);
    }
}
