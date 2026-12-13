import { describe, it, expect, beforeEach } from 'vitest';
import { TireCompoundManager, TirePressureModel } from './TireCompounds.js';

let tireCompoundManager;

describe('TireCompoundManager', () => {
    beforeEach(() => {
        tireCompoundManager = new TireCompoundManager();
    });

    it('initializes with default compound', () => {
        expect(tireCompoundManager.currentCompound).toBeDefined();
    });

    it('sets tire compound correctly', () => {
        tireCompoundManager.setCompound('sport');
        expect(tireCompoundManager.currentCompound.name).toBe('sport');
    });

    it('gets compound compound data', () => {
        const data = tireCompoundManager.getCompoundData();
        expect(data).toHaveProperty('grip');
        expect(data).toHaveProperty('wear');
    });

    it('updates compound wear over time', () => {
        tireCompoundManager.updateWear(1000);
        expect(tireCompoundManager.currentCompound.wear).toBeGreaterThan(0);
    });

    it('handles compound switch', () => {
        tireCompoundManager.switchCompound('rain');
        expect(tireCompoundManager.currentCompound.name).toBe('rain');
    });
});

describe('TirePressureModel', () => {
    let tirePressureModel;

    beforeEach(() => {
        tirePressureModel = new TirePressureModel(32);
    });

    it('calculates pressure from temperature', () => {
        const pressure = tirePressureModel.calculatePressure(25);
        expect(pressure).toBeGreaterThan(0);
    });

    it('drops pressure with wear', () => {
        tirePressureModel.updateTemperature(100);
        tirePressureModel.updateWear(50);
        const pressure = tirePressureModel.getPressure();
        expect(pressure).toBeLessThan(32);
    });

    it('increases pressure with heat', () => {
        tirePressureModel.updateTemperature(50);
        const pressure = tirePressureModel.getPressure();
        expect(pressure).toBeGreaterThan(32);
    });
});

describe('Compound wear effects', () => {
    it('cools down hot tires', () => {
        const model = new TirePressureModel(30);
        model.updateTemperature(80);
        model.updateWear(20);
        expect(model.getPressure()).toBeLessThan(40);
    });
});
