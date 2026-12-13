// Cloud System - Animated volumetric-style clouds for skybox realism
import * as THREE from 'three';

export class CloudSystem {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.options = {
            cloudCount: 40,
            cloudHeight: 150,
            cloudSpeed: 0.5,
            cloudSize: 80,
            ...options,
        };

        this.clouds = [];
        this.cloudGroup = null;
        this.enabled = true;
        this.time = 0;

        this.init();
    }

    init() {
        this.cloudGroup = new THREE.Group();
        this.cloudGroup.position.y = this.options.cloudHeight;

        const cloudGeo = new THREE.BoxGeometry(1, 1, 1);
        const cloudMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.4,
            roughness: 0.9,
        });

        for (let i = 0; i < this.options.cloudCount; i++) {
            const cloud = this.createCloud(cloudGeo, cloudMat);
            cloud.position.set(
                (Math.random() - 0.5) * 2000,
                (Math.random() - 0.5) * 60 + this.options.cloudHeight,
                (Math.random() - 0.5) * 2000
            );
            cloud.rotation.y = Math.random() * Math.PI;
            this.cloudGroup.add(cloud);
            this.clouds.push(cloud);
        }

        this.scene.add(this.cloudGroup);
    }

    createCloud(geo, mat) {
        const cloud = new THREE.Group();

        // Cluster of spheres to make puffy cloud
        const segmentCount = 6 + Math.floor(Math.random() * 6);
        for (let s = 0; s < segmentCount; s++) {
            const segment = new THREE.Mesh(geo, mat);
            const scale = 0.4 + Math.random() * 1.2;
            segment.scale.set(
                scale * this.options.cloudSize,
                scale * 0.4,
                scale * this.options.cloudSize
            );
            segment.position.set(
                (Math.random() - 0.5) * this.options.cloudSize,
                (Math.random() - 0.5) * 20,
                (Math.random() - 0.5) * this.options.cloudSize
            );
            cloud.add(segment);
        }

        return cloud;
    }

    update(delta) {
        if (!this.enabled) {
            return;
        }

        this.time += delta;
        const speed = this.options.cloudSpeed * delta;

        this.clouds.forEach((cloud, i) => {
            // Move clouds across sky
            cloud.position.x += speed * (0.5 + (i % 3) * 0.2);

            // Wrap around
            if (cloud.position.x > 1200) {
                cloud.position.x = -1200;
                cloud.position.z = (Math.random() - 0.5) * 2000;
            }

            // Gentle vertical bobbing
            cloud.position.y += Math.sin(this.time + i) * 0.1;

            // Subtle rotation
            cloud.rotation.y += delta * 0.02;
        });
    }

    setCloudHeight(height) {
        this.options.cloudHeight = height;
        if (this.cloudGroup) {
            this.cloudGroup.position.y = height;
        }
    }

    setSpeed(speed) {
        this.options.cloudSpeed = speed;
    }

    setEnabled(enabled) {
        this.enabled = enabled;
    }

    dispose() {
        if (this.cloudGroup) {
            this.scene.remove(this.cloudGroup);
        }
    }
}
