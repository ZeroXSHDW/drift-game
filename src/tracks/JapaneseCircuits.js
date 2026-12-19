// Japanese Circuits - Real-world drift tracks from Japan
// Based on actual circuit layouts used for D1 Grand Prix and drift events

export const JapaneseCircuits = {
    // Ebisu Circuit - Minami Course (South)
    // The most famous drift circuit in Japan
    ebisu_minami: {
        id: 'ebisu_minami',
        name: 'Ebisu Circuit - Minami Course',
        location: 'Nihonmatsu, Fukushima',
        type: 'permanent',
        length: 2100, // meters
        width: 12,
        elevation: 45,
        driftZones: [
            { start: 0.05, end: 0.25, name: 'Entry Sweeper', idealAngle: 45, idealSpeed: 95, clippingPoint: 0.15 },
            { start: 0.28, end: 0.42, name: 'The Esses', idealAngle: 35, idealSpeed: 85, clippingPoint: 0.35 },
            { start: 0.45, end: 0.62, name: 'Long Right', idealAngle: 50, idealSpeed: 100, clippingPoint: 0.55 },
            { start: 0.68, end: 0.82, name: 'Hairpin Complex', idealAngle: 60, idealSpeed: 65, clippingPoint: 0.75 },
            { start: 0.85, end: 0.98, name: 'Exit Sweeper', idealAngle: 40, idealSpeed: 110, clippingPoint: 0.92 },
        ],
        layout: 'figure8_modified',
        banking: 0,
        surface: 'asphalt_fresh',
        barriers: 'armco_tire',
        lighting: 'floodlights',
        crowdAreas: [0.15, 0.55, 0.75, 0.92],
        judgeTower: 0.55,
        startFinish: 0.0,
        pitLane: { start: 0.92, end: 0.05, speedLimit: 60 },
        description: 'The spiritual home of drifting. Minami\'s flowing layout with medium-speed corners rewards momentum and angle control.',
    },

    // Ebisu Circuit - Kita Course (North)
    // Technical, tight, and twisty
    ebisu_kita: {
        id: 'ebisu_kita',
        name: 'Ebisu Circuit - Kita Course',
        location: 'Nihonmatsu, Fukushima',
        type: 'permanent',
        length: 1550,
        width: 10,
        elevation: 35,
        driftZones: [
            { start: 0.08, end: 0.22, name: 'Turn 1 Entry', idealAngle: 55, idealSpeed: 75, clippingPoint: 0.15 },
            { start: 0.25, end: 0.38, name: 'Switchback Left', idealAngle: 65, idealSpeed: 60, clippingPoint: 0.32 },
            { start: 0.42, end: 0.55, name: 'The Snake', idealAngle: 45, idealSpeed: 80, clippingPoint: 0.48 },
            { start: 0.60, end: 0.72, name: 'Tight Hairpin', idealAngle: 70, idealSpeed: 55, clippingPoint: 0.66 },
            { start: 0.78, end: 0.90, name: 'Fast Sweeper', idealAngle: 35, idealSpeed: 95, clippingPoint: 0.84 },
        ],
        layout: 'tight_technical',
        banking: 0,
        surface: 'asphalt_medium',
        barriers: 'armco_tire',
        lighting: 'floodlights',
        crowdAreas: [0.15, 0.48, 0.66, 0.84],
        judgeTower: 0.48,
        startFinish: 0.0,
        pitLane: { start: 0.90, end: 0.05, speedLimit: 60 },
        description: 'Kita is the technical test - rapid transitions, tight hairpins, and a famous snake section that punishes overdriving.',
    },

    // Ebisu Circuit - Higashi Course (East)
    // High speed, sweeping
    ebisu_higashi: {
        id: 'ebisu_higashi',
        name: 'Ebisu Circuit - Higashi Course',
        location: 'Nihonmatsu, Fukushima',
        type: 'permanent',
        length: 2800,
        width: 14,
        elevation: 25,
        driftZones: [
            { start: 0.05, end: 0.20, name: 'High Speed Entry', idealAngle: 30, idealSpeed: 130, clippingPoint: 0.12 },
            { start: 0.25, end: 0.40, name: 'Long Left Sweeper', idealAngle: 40, idealSpeed: 120, clippingPoint: 0.33 },
            { start: 0.45, end: 0.58, name: 'Transition Zone', idealAngle: 50, idealSpeed: 90, clippingPoint: 0.52 },
            { start: 0.62, end: 0.75, name: 'Banked Right', idealAngle: 35, idealSpeed: 115, clippingPoint: 0.69 },
            { start: 0.80, end: 0.95, name: 'Exit Straight Kink', idealAngle: 25, idealSpeed: 140, clippingPoint: 0.88 },
        ],
        layout: 'high_speed_sweeping',
        banking: 5, // degrees in banked sections
        surface: 'asphalt_smooth',
        barriers: 'armco_tecpro',
        lighting: 'floodlights',
        crowdAreas: [0.12, 0.33, 0.52, 0.69, 0.88],
        judgeTower: 0.33,
        startFinish: 0.0,
        pitLane: { start: 0.95, end: 0.05, speedLimit: 80 },
        description: 'Higashi is all about speed and commitment. High-speed sweepers with a banked section test car balance and aerodynamics.',
    },

    // Ebisu Drift Land - Purpose-built drift facility
    ebisu_driftland: {
        id: 'ebisu_driftland',
        name: 'Ebisu Drift Land',
        location: 'Nihonmatsu, Fukushima',
        type: 'drift_facility',
        length: 1200,
        width: 15,
        elevation: 10,
        driftZones: [
            { start: 0.10, end: 0.30, name: 'Initiation Zone', idealAngle: 50, idealSpeed: 80, clippingPoint: 0.20 },
            { start: 0.35, end: 0.55, name: 'Figure-8 Crossover', idealAngle: 55, idealSpeed: 70, clippingPoint: 0.45 },
            { start: 0.60, end: 0.80, name: 'Long Drift Pad', idealAngle: 45, idealSpeed: 90, clippingPoint: 0.70 },
            { start: 0.85, end: 0.98, name: 'Transition Zone', idealAngle: 60, idealSpeed: 65, clippingPoint: 0.92 },
        ],
        layout: 'drift_pad_figure8',
        banking: 0,
        surface: 'asphalt_drift_optimized',
        barriers: 'tire_walls_only',
        lighting: 'floodlights_full',
        crowdAreas: [0.20, 0.45, 0.70, 0.92],
        judgeTower: 0.45,
        startFinish: 0.0,
        pitLane: { start: 0.95, end: 0.05, speedLimit: 40 },
        description: 'Purpose-built for drifting. Wide runoff, figure-8 layout, and optimized surface for maximum slide control.',
    },

    // Tsukuba Circuit - Short course (D1 layout)
    tsukuba: {
        id: 'tsukuba',
        name: 'Tsukuba Circuit - Short Course',
        location: 'Shimotsuma, Ibaraki',
        type: 'permanent',
        length: 2045,
        width: 12,
        elevation: 15,
        driftZones: [
            { start: 0.02, end: 0.18, name: 'Turn 1-2 Complex', idealAngle: 55, idealSpeed: 85, clippingPoint: 0.10 },
            { start: 0.22, end: 0.35, name: 'Dunlop Corner', idealAngle: 45, idealSpeed: 95, clippingPoint: 0.28 },
            { start: 0.40, end: 0.52, name: 'Hairpin', idealAngle: 65, idealSpeed: 60, clippingPoint: 0.46 },
            { start: 0.58, end: 0.72, name: 'Back Straight Kink', idealAngle: 30, idealSpeed: 120, clippingPoint: 0.65 },
            { start: 0.78, end: 0.92, name: 'Final Corner', idealAngle: 50, idealSpeed: 90, clippingPoint: 0.85 },
        ],
        layout: 'classic_short',
        banking: 0,
        surface: 'asphalt_grippy',
        barriers: 'armco_tecpro',
        lighting: 'permanent_floodlights',
        crowdAreas: [0.10, 0.28, 0.46, 0.65, 0.85],
        judgeTower: 0.28,
        startFinish: 0.0,
        pitLane: { start: 0.92, end: 0.05, speedLimit: 60 },
        description: 'Iconic Japanese circuit. Short, technical, and famous for time attack. D1 uses a modified layout emphasizing the first half.',
    },

    // Meihan Sportsland
    meihan: {
        id: 'meihan',
        name: 'Meihan Sportsland',
        location: 'Nabari, Mie',
        type: 'permanent',
        length: 3300,
        width: 13,
        elevation: 55,
        driftZones: [
            { start: 0.05, end: 0.18, name: 'Turn 1 Entry', idealAngle: 45, idealSpeed: 100, clippingPoint: 0.12 },
            { start: 0.22, end: 0.35, name: 'Esses', idealAngle: 40, idealSpeed: 95, clippingPoint: 0.28 },
            { start: 0.40, end: 0.55, name: 'Long Right', idealAngle: 35, idealSpeed: 110, clippingPoint: 0.48 },
            { start: 0.60, end: 0.72, name: 'Hairpin', idealAngle: 60, idealSpeed: 65, clippingPoint: 0.66 },
            { start: 0.78, end: 0.90, name: 'Final Sweeper', idealAngle: 30, idealSpeed: 120, clippingPoint: 0.84 },
        ],
        layout: 'flowing_elevation',
        banking: 0,
        surface: 'asphalt_medium',
        barriers: 'armco_tire',
        lighting: 'floodlights',
        crowdAreas: [0.12, 0.28, 0.48, 0.66, 0.84],
        judgeTower: 0.28,
        startFinish: 0.0,
        pitLane: { start: 0.90, end: 0.05, speedLimit: 60 },
        description: 'Fast, flowing layout with significant elevation changes. Rewards cars with good aero and high-speed stability.',
    },

    // Autopolis International Racing Course
    autopolis: {
        id: 'autopolis',
        name: 'Autopolis International Racing Course',
        location: 'Hita, Oita',
        type: 'permanent',
        length: 4674,
        width: 15,
        elevation: 180,
        driftZones: [
            { start: 0.08, end: 0.20, name: 'Turn 1 Complex', idealAngle: 50, idealSpeed: 95, clippingPoint: 0.14 },
            { start: 0.25, end: 0.38, name: 'Esses', idealAngle: 35, idealSpeed: 105, clippingPoint: 0.32 },
            { start: 0.45, end: 0.58, name: 'Long Sweeper', idealAngle: 40, idealSpeed: 115, clippingPoint: 0.52 },
            { start: 0.65, end: 0.75, name: 'Hairpin', idealAngle: 55, idealSpeed: 70, clippingPoint: 0.70 },
            { start: 0.82, end: 0.95, name: 'Final Sector', idealAngle: 45, idealSpeed: 90, clippingPoint: 0.88 },
        ],
        layout: 'grand_prix_elevation',
        banking: 0,
        surface: 'asphalt_smooth',
        barriers: 'tecpro_armco',
        lighting: 'full_floodlights',
        crowdAreas: [0.14, 0.32, 0.52, 0.70, 0.88],
        judgeTower: 0.32,
        startFinish: 0.0,
        pitLane: { start: 0.95, end: 0.05, speedLimit: 80 },
        description: 'World-class facility with massive elevation change. Long, sweeping corners test high-speed drift control.',
    },

    // Nikko Circuit
    nikko: {
        id: 'nikko',
        name: 'Nikko Circuit',
        location: 'Nikko, Tochigi',
        type: 'permanent',
        length: 2700,
        width: 11,
        elevation: 40,
        driftZones: [
            { start: 0.05, end: 0.20, name: 'Turn 1', idealAngle: 55, idealSpeed: 80, clippingPoint: 0.12 },
            { start: 0.25, end: 0.40, name: 'Mountain Esses', idealAngle: 45, idealSpeed: 85, clippingPoint: 0.32 },
            { start: 0.45, end: 0.60, name: 'Long Left', idealAngle: 40, idealSpeed: 95, clippingPoint: 0.52 },
            { start: 0.65, end: 0.78, name: 'Tight Hairpin', idealAngle: 65, idealSpeed: 55, clippingPoint: 0.72 },
            { start: 0.82, end: 0.95, name: 'Exit Complex', idealAngle: 50, idealSpeed: 85, clippingPoint: 0.88 },
        ],
        layout: 'mountain_technical',
        banking: 0,
        surface: 'asphalt_medium',
        barriers: 'armco_tire',
        lighting: 'partial_floodlights',
        crowdAreas: [0.12, 0.32, 0.52, 0.72, 0.88],
        judgeTower: 0.32,
        startFinish: 0.0,
        pitLane: { start: 0.95, end: 0.05, speedLimit: 60 },
        description: 'Nestled in the mountains. Technical layout with blind corners and elevation changes. A driver\'s track.',
    },

    // Sendai Hi-Land Raceway
    sendai_highland: {
        id: 'sendai_highland',
        name: 'Sendai Hi-Land Raceway',
        location: 'Sendai, Miyagi',
        type: 'permanent',
        length: 3200,
        width: 14,
        elevation: 60,
        driftZones: [
            { start: 0.05, end: 0.18, name: 'Turn 1', idealAngle: 45, idealSpeed: 100, clippingPoint: 0.12 },
            { start: 0.22, end: 0.35, name: 'High Speed Esses', idealAngle: 30, idealSpeed: 125, clippingPoint: 0.28 },
            { start: 0.40, end: 0.55, name: 'Long Right Sweeper', idealAngle: 35, idealSpeed: 115, clippingPoint: 0.48 },
            { start: 0.60, end: 0.72, name: 'Hairpin', idealAngle: 60, idealSpeed: 65, clippingPoint: 0.66 },
            { start: 0.78, end: 0.92, name: 'Final Sweeper', idealAngle: 40, idealSpeed: 105, clippingPoint: 0.85 },
        ],
        layout: 'high_speed_flowing',
        banking: 3,
        surface: 'asphalt_smooth',
        barriers: 'armco_tecpro',
        lighting: 'floodlights',
        crowdAreas: [0.12, 0.28, 0.48, 0.66, 0.85],
        judgeTower: 0.28,
        startFinish: 0.0,
        pitLane: { start: 0.92, end: 0.05, speedLimit: 80 },
        description: 'Fast, flowing circuit with a famous high-speed esses section. Slight banking in key corners aids drift speed.',
    },

    // Okayama International Circuit
    okayama: {
        id: 'okayama',
        name: 'Okayama International Circuit',
        location: 'Okayama, Okayama',
        type: 'permanent',
        length: 3703,
        width: 14,
        elevation: 35,
        driftZones: [
            { start: 0.05, end: 0.18, name: 'Turn 1-2', idealAngle: 50, idealSpeed: 90, clippingPoint: 0.12 },
            { start: 0.22, end: 0.35, name: 'Esses', idealAngle: 35, idealSpeed: 105, clippingPoint: 0.28 },
            { start: 0.40, end: 0.55, name: 'Back Straight Kink', idealAngle: 25, idealSpeed: 135, clippingPoint: 0.48 },
            { start: 0.60, end: 0.72, name: 'Hairpin', idealAngle: 55, idealSpeed: 70, clippingPoint: 0.66 },
            { start: 0.78, end: 0.92, name: 'Final Corner', idealAngle: 45, idealSpeed: 95, clippingPoint: 0.85 },
        ],
        layout: 'modern_technical',
        banking: 0,
        surface: 'asphalt_grippy',
        barriers: 'tecpro',
        lighting: 'full_led_floodlights',
        crowdAreas: [0.12, 0.28, 0.48, 0.66, 0.85],
        judgeTower: 0.28,
        startFinish: 0.0,
        pitLane: { start: 0.92, end: 0.05, speedLimit: 80 },
        description: 'Modern F1-grade facility. High grip surface demands precise throttle control and committed entries.',
    },

    // Fuji Speedway - Drift layout (modified)
    fuji: {
        id: 'fuji',
        name: 'Fuji Speedway - Drift Layout',
        location: 'Oyama, Shizuoka',
        type: 'permanent',
        length: 3500, // Modified drift layout
        width: 16,
        elevation: 40,
        driftZones: [
            { start: 0.05, end: 0.15, name: 'Turn 1 Entry', idealAngle: 40, idealSpeed: 120, clippingPoint: 0.10 },
            { start: 0.20, end: 0.35, name: 'Coca-Cola Corner', idealAngle: 35, idealSpeed: 115, clippingPoint: 0.28 },
            { start: 0.40, end: 0.55, name: '300R (Modified)', idealAngle: 30, idealSpeed: 140, clippingPoint: 0.48 },
            { start: 0.60, end: 0.72, name: 'Hairpin', idealAngle: 55, idealSpeed: 75, clippingPoint: 0.66 },
            { start: 0.78, end: 0.92, name: 'Final Sector', idealAngle: 45, idealSpeed: 100, clippingPoint: 0.85 },
        ],
        layout: 'high_speed_modified',
        banking: 10, // 300R banking
        surface: 'asphalt_smooth',
        barriers: 'tecpro_safer',
        lighting: 'full_floodlights',
        crowdAreas: [0.10, 0.28, 0.48, 0.66, 0.85],
        judgeTower: 0.28,
        startFinish: 0.0,
        pitLane: { start: 0.92, end: 0.05, speedLimit: 80 },
        description: 'Legendary high-speed circuit. Drift layout uses the infield section with famous 300R banking. Tests aero and high-speed stability.',
    },

    // Suzuka International Racing Course - Drift layout
    suzuka: {
        id: 'suzuka',
        name: 'Suzuka Circuit - Drift Layout',
        location: 'Suzuka, Mie',
        type: 'permanent',
        length: 3200, // Modified drift layout (Esses + Spoon + 130R)
        width: 14,
        elevation: 45,
        driftZones: [
            { start: 0.05, end: 0.18, name: 'Turn 1-2', idealAngle: 45, idealSpeed: 100, clippingPoint: 0.12 },
            { start: 0.22, end: 0.40, name: 'The Esses (S-Curves)', idealAngle: 35, idealSpeed: 105, clippingPoint: 0.31 },
            { start: 0.45, end: 0.58, name: 'Spoon Curve', idealAngle: 40, idealSpeed: 110, clippingPoint: 0.52 },
            { start: 0.65, end: 0.75, name: 'Hairpin', idealAngle: 55, idealSpeed: 70, clippingPoint: 0.70 },
            { start: 0.82, end: 0.95, name: '130R Entry', idealAngle: 30, idealSpeed: 135, clippingPoint: 0.88 },
        ],
        layout: 'figure8_iconic',
        banking: 0,
        surface: 'asphalt_grippy',
        barriers: 'tecpro_safer',
        lighting: 'full_floodlights',
        crowdAreas: [0.12, 0.31, 0.52, 0.70, 0.88],
        judgeTower: 0.31,
        startFinish: 0.0,
        pitLane: { start: 0.95, end: 0.05, speedLimit: 80 },
        description: 'Iconic figure-8 layout. The Esses are world-famous for rapid transitions. Spoon Curve and 130R test high-speed commitment.',
    },
};

// Helper functions
export function getCircuit(circuitId) {
    return JapaneseCircuits[circuitId];
}

export function getAllCircuits() {
    return Object.values(JapaneseCircuits);
}

export function getCircuitsByType(type) {
    return Object.values(JapaneseCircuits).filter(c => c.type === type);
}

export function getCircuitsByRegion(region) {
    // Could add region data to circuits
    return Object.values(JapaneseCircuits);
}
