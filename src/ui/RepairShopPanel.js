// Repair Shop UI - Visual panel for car maintenance and repairs
export class RepairShopPanel {
    constructor(game, wearSystem, damageSystem) {
        this.game = game;
        this.wearSystem = wearSystem;
        this.damageSystem = damageSystem;
        this.panel = null;
        this.isVisible = false;
        this.activeTab = 'overview';
    }

    init() {
        this.createPanel();
    }

    createPanel() {
        this.panel = document.createElement('div');
        this.panel.id = 'repair-shop-panel';
        this.panel.style.cssText = `
            position: fixed;
            top: 50%; left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(10,10,15,0.98);
            border: 1px solid rgba(255,107,53,0.5);
            border-radius: 16px;
            padding: 0;
            min-width: 900px;
            max-width: 95vw;
            max-height: 90vh;
            z-index: 3000;
            display: none;
            overflow: hidden;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        `;
        document.body.appendChild(this.panel);

        this.panel.addEventListener('click', e => {
            if (e.target === this.panel) {
                this.hide();
            }
        });
    }

    show(carId) {
        this.carId = carId;
        this.isVisible = true;
        this.activeTab = 'overview';
        this.panel.style.display = 'block';
        this.render();

        // Focus trap
        const focusable = this.panel.querySelectorAll(
            'button, select, input, [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length) {
            focusable[0].focus();
        }
    }

    hide() {
        this.isVisible = false;
        this.panel.style.display = 'none';
    }

    toggle(carId) {
        if (this.isVisible) {
            this.hide();
        } else {
            this.show(carId);
        }
    }

    setTab(tab) {
        this.activeTab = tab;
        this.render();
    }

    render() {
        if (!this.wearSystem) {
            return;
        }

        const report = this.wearSystem.getWearReport();
        const damageReport = this.damageSystem?.getDamageReport() || { totalDamage: 0, parts: {} };

        const career = this.game.career;
        const money = career?.money || 0;

        const tabs = [
            { id: 'overview', label: 'Overview', icon: '📊' },
            { id: 'tires', label: 'Tires', icon: '🛞' },
            { id: 'brakes', label: 'Brakes', icon: '🛑' },
            { id: 'engine', label: 'Engine', icon: '🔧' },
            { id: 'suspension', label: 'Suspension', icon: '🔩' },
            { id: 'drivetrain', label: 'Drivetrain', icon: '⚙️' },
            { id: 'body', label: 'Body', icon: '🚗' },
        ];

        let html = `
            <div style="display: flex; flex-direction: column; height: 100%;">
                <!-- Header -->
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 20px 24px; border-bottom: 1px solid rgba(255,107,53,0.3); background: rgba(0,0,0,0.3);">
                    <div style="display: flex; align-items: center; gap: 16px;">
                        <h2 style="color: #ff6b35; margin: 0; font-size: 1.5rem;">🔧 Repair Shop</h2>
                        <span style="color: #888; font-size: 0.9rem;">${this.game.cars?.getCurrentCar()?.name || 'Current Car'}</span>
                    </div>
                    <div style="display: flex; align-items: center; gap: 24px;">
                        <div style="display: flex; align-items: center; gap: 8px; background: rgba(247,147,30,0.1); padding: 8px 16px; border-radius: 8px; border: 1px solid rgba(247,147,30,0.3);">
                            <span style="color: #888; font-size: 0.75rem;">BALANCE</span>
                            <span style="color: #f7931e; font-weight: 700; font-size: 1.1rem;">$${money.toLocaleString()}</span>
                        </div>
                        <button id="close-repair-shop" style="background: none; border: none; color: #888; font-size: 1.5rem; cursor: pointer; padding: 4px 8px; border-radius: 4px;">×</button>
                    </div>
                </div>

                <!-- Tabs -->
                <div style="display: flex; border-bottom: 1px solid rgba(255,255,255,0.05); overflow-x: auto; padding: 0 16px;">
        `;

        tabs.forEach(tab => {
            const isActive = tab.id === this.activeTab;
            html += `
                <button class="repair-tab" data-tab="${tab.id}" style="
                    background: ${isActive ? 'rgba(255,107,53,0.15)' : 'transparent'};
                    border: none;
                    border-bottom: 3px solid ${isActive ? '#ff6b35' : 'transparent'};
                    color: ${isActive ? '#ff6b35' : '#888'};
                    padding: 16px 20px;
                    cursor: pointer;
                    font-size: 0.85rem;
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    white-space: nowrap;
                    transition: all 0.2s;
                ">${tab.icon} ${tab.label}</button>
            `;
        });

        html += '</div>';

        // Tab content
        html += `<div style="flex: 1; overflow-y: auto; padding: 24px;">${this.renderTabContent(report, damageReport, money)}</div>`;

        this.panel.innerHTML = html;

        // Event listeners
        this.panel.querySelector('#close-repair-shop').addEventListener('click', () => this.hide());
        this.panel.querySelectorAll('.repair-tab').forEach(btn => {
            btn.addEventListener('click', () => this.setTab(btn.dataset.tab));
        });

        // Action buttons
        this.panel.querySelectorAll('.repair-action-btn').forEach(btn => {
            btn.addEventListener('click', () =>
                this.handleRepairAction(btn.dataset.action, btn.dataset.param, money)
            );
        });
    }

    renderTabContent(report, damageReport, money) {
        switch (this.activeTab) {
            case 'overview':
                return this.renderOverview(report, damageReport, money);
            case 'tires':
                return this.renderTires(report, money);
            case 'brakes':
                return this.renderBrakes(report, money);
            case 'engine':
                return this.renderEngine(report, money);
            case 'suspension':
                return this.renderSuspension(report, money);
            case 'drivetrain':
                return this.renderDrivetrain(report, money);
            case 'body':
                return this.renderBody(report, damageReport, money);
            default:
                return this.renderOverview(report, damageReport, money);
        }
    }

    renderOverview(report, damageReport, _money) {
        const perf = report.performanceImpact;
        const overallHealth = Math.round(
            ((perf.power +
                perf.torque +
                perf.grip +
                perf.handling +
                perf.braking +
                perf.reliability) /
                6) *
                100
        );

        let html = `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px; margin-bottom: 24px;">
                <!-- Overall Health -->
                <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px; text-align: center;">
                    <div style="font-size: 0.75rem; color: #888; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 12px;">Overall Health</div>
                    <div style="font-size: 4rem; font-weight: 700; color: ${overallHealth > 80 ? '#44ff44' : overallHealth > 50 ? '#ffaa00' : '#ff4400'};">${overallHealth}%</div>
                    <div style="margin-top: 8px; font-size: 0.85rem; color: #888;">Session: ${report.sessionDistance.toFixed(1)} km</div>
                </div>

                <!-- Performance Impact -->
                <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px;">
                    <div style="font-size: 0.75rem; color: #888; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 16px;">Performance Impact</div>
                    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">
                        ${this.renderPerfBar('Power', perf.power)}
                        ${this.renderPerfBar('Torque', perf.torque)}
                        ${this.renderPerfBar('Grip', perf.grip)}
                        ${this.renderPerfBar('Handling', perf.handling)}
                        ${this.renderPerfBar('Braking', perf.braking)}
                        ${this.renderPerfBar('Reliability', perf.reliability)}
                    </div>
                </div>

                <!-- Quick Status Grid -->
                <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px;">
                    <div style="font-size: 0.75rem; color: #888; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 16px;">Component Status</div>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px;">
                        ${this.renderStatusCard('Tires', report.tires.average, '🛞')}
                        ${this.renderStatusCard('Brakes', report.brakes.average, '🛑')}
                        ${this.renderStatusCard('Engine', report.engine.wear, '🔧')}
                        ${this.renderStatusCard('Suspension', report.suspension.average, '🔩')}
                        ${this.renderStatusCard('Drivetrain', report.drivetrain.average, '⚙️')}
                        ${this.renderStatusCard('Body', damageReport.totalDamage, '🚗')}
                    </div>
                </div>
            </div>

            <!-- Maintenance Alerts -->
            <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px;">
                <div style="font-size: 0.75rem; color: #888; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 16px;">⚠ Maintenance Required</div>
                <div style="display: flex; flex-wrap: wrap; gap: 12px;">
        `;

        const maint = report.maintenanceNeeded;
        if (maint.oil) {
            html += this.renderAlert(
                'Oil Change Required',
                'Engine oil degraded - change immediately',
                '#ffaa00'
            );
        }
        if (maint.brakes) {
            html += this.renderAlert(
                'Brake Service Required',
                'Brake pads worn beyond safe limit',
                '#ff4400'
            );
        }
        if (maint.tires) {
            html += this.renderAlert(
                'Tire Replacement Required',
                'Tires below legal tread depth',
                '#ff4400'
            );
        }
        if (maint.suspension) {
            html += this.renderAlert(
                'Suspension Service Due',
                'Suspension components need inspection',
                '#ffaa00'
            );
        }

        if (!maint.oil && !maint.brakes && !maint.tires && !maint.suspension) {
            html +=
                '<div style="color: #44ff44; padding: 16px; text-align: center; width: 100%;">✓ All systems nominal - no maintenance required</div>';
        }

        html += '</div></div>';

        // Quick Actions
        html += `
            <div style="margin-top: 24px; display: flex; gap: 12px; flex-wrap: wrap;">
                <button class="repair-action-btn" data-action="fullService" style="background: linear-gradient(135deg, rgba(255,107,53,0.3), rgba(247,147,30,0.3)); border: 1px solid #ff6b35; color: #ff6b35; padding: 16px 32px; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 1rem;">
                    🔧 Full Service ($${this.getServiceCost('full')})
                </button>
                <button class="repair-action-btn" data-action="repairDamage" style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); color: #fff; padding: 16px 32px; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 1rem;">
                    🛠 Repair Damage ($${this.getServiceCost('damage')})
                </button>
            </div>
        `;

        return html;
    }

    renderPerfBar(label, value) {
        const pct = Math.round(value * 100);
        const color = value > 0.8 ? '#44ff44' : value > 0.5 ? '#ffaa00' : '#ff4400';
        return `
            <div style="text-align: center;">
                <div style="font-size: 0.7rem; color: #888; text-transform: uppercase; margin-bottom: 4px;">${label}</div>
                <div style="font-size: 1.5rem; font-weight: 700; color: ${color};">${pct}%</div>
                <div style="height: 6px; background: rgba(255,255,255,0.1); border-radius: 3px; margin-top: 8px; overflow: hidden;">
                    <div style="width: ${pct}%; height: 100%; background: ${color}; border-radius: 3px; transition: width 0.3s;"></div>
                </div>
            </div>
        `;
    }

    renderStatusCard(label, wear, icon) {
        const health = Math.round((1 - wear) * 100);
        const color = health > 80 ? '#44ff44' : health > 50 ? '#ffaa00' : '#ff4400';
        return `
            <div style="background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.05); border-radius: 8px; padding: 16px; text-align: center;">
                <div style="font-size: 1.5rem; margin-bottom: 4px;">${icon}</div>
                <div style="font-size: 0.7rem; color: #888; text-transform: uppercase; margin-bottom: 4px;">${label}</div>
                <div style="font-size: 1.2rem; font-weight: 700; color: ${color};">${health}%</div>
            </div>
        `;
    }

    renderAlert(title, desc, color) {
        return `
            <div style="flex: 1; min-width: 200px; background: rgba(0,0,0,0.3); border-left: 4px solid ${color}; border-radius: 8px; padding: 16px;">
                <div style="font-weight: 600; color: ${color}; margin-bottom: 4px;">${title}</div>
                <div style="font-size: 0.85rem; color: #aaa;">${desc}</div>
            </div>
        `;
    }

    renderTires(report, money) {
        const tires = report.tires;
        let html = `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px;">
        `;

        ['fl', 'fr', 'rl', 'rr'].forEach(key => {
            const tire = tires[key];
            const label = {
                fl: 'Front Left',
                fr: 'Front Right',
                rl: 'Rear Left',
                rr: 'Rear Right',
            }[key];
            const health = Math.round((1 - tire.wear) * 100);
            const color = health > 80 ? '#44ff44' : health > 50 ? '#ffaa00' : '#ff4400';

            html += `
                <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 20px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                        <div style="font-weight: 600; color: #fff;">${label}</div>
                        <div style="font-size: 1.5rem; font-weight: 700; color: ${color};">${health}%</div>
                    </div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 0.85rem;">
                        <div><span style="color: #888;">Wear:</span> <span style="color: #fff;">${(tire.wear * 100).toFixed(1)}%</span></div>
                        <div><span style="color: #888;">Temp:</span> <span style="color: ${tire.temps[key] > 100 ? '#ff4400' : '#fff'};">${tire.temps[key].toFixed(0)}°C</span></div>
                        <div><span style="color: #888;">Pressure:</span> <span style="color: ${tire.pressures[key] < 1.8 || tire.pressures[key] > 2.8 ? '#ffaa00' : '#fff'};">${tire.pressures[key].toFixed(1)} bar</span></div>
                        <div><span style="color: #888;">Compound:</span> <span style="color: #ff6b35; text-transform: capitalize;">${tire.compounds[key]}</span></div>
                    </div>
                </div>
            `;
        });

        html += '</div>';

        // Tire actions
        html += `
            <div style="margin-top: 24px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px;">
                <h3 style="color: #ff6b35; margin-bottom: 16px; font-size: 1rem;">Tire Services</h3>
                <div style="display: flex; gap: 12px; flex-wrap: wrap;">
        `;

        ['soft', 'medium', 'hard', 'drift', 'semiSlick', 'wet'].forEach(compound => {
            const cost = this.getTireCost(compound);
            const canAfford = money >= cost;
            html += `
                <button class="repair-action-btn" data-action="changeTires" data-param="${compound}" 
                    style="flex: 1; min-width: 140px; padding: 12px 16px; border-radius: 8px; cursor: ${canAfford ? 'pointer' : 'not-allowed'}; 
                    background: ${canAfford ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)'}; 
                    border: 1px solid ${canAfford ? 'rgba(255,107,53,0.3)' : 'rgba(255,255,255,0.05)'};
                    color: ${canAfford ? '#fff' : '#555'}; font-weight: 600; transition: all 0.2s;"
                    ${!canAfford ? 'disabled' : ''}>
                    ${compound.charAt(0).toUpperCase() + compound.slice(1)} Tires<br>
                    <span style="font-size: 0.8rem; font-weight: 400; opacity: 0.8;">$${cost.toLocaleString()}</span>
                </button>
            `;
        });

        html += '</div></div>';
        return html;
    }

    renderBrakes(report, _money) {
        const brakes = report.brakes;
        const frontHealth = Math.round((1 - brakes.front) * 100);
        const rearHealth = Math.round((1 - brakes.rear) * 100);
        const frontColor = frontHealth > 80 ? '#44ff44' : frontHealth > 50 ? '#ffaa00' : '#ff4400';
        const rearColor = rearHealth > 80 ? '#44ff44' : rearHealth > 50 ? '#ffaa00' : '#ff4400';

        return `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px;">
                <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px;">
                    <div style="font-weight: 600; color: #fff; margin-bottom: 16px;">Front Brakes</div>
                    <div style="font-size: 2.5rem; font-weight: 700; color: ${frontColor}; margin-bottom: 16px;">${frontHealth}%</div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 0.85rem;">
                        <div><span style="color: #888;">Wear:</span> <span style="color: #fff;">${(brakes.front * 100).toFixed(1)}%</span></div>
                        <div><span style="color: #888;">Temp:</span> <span style="color: ${brakes.temps.front > 300 ? '#ff4400' : '#fff'};">${brakes.temps.front.toFixed(0)}°C</span></div>
                        <div><span style="color: #888;">Fade:</span> <span style="color: ${brakes.fade.front > 0.5 ? '#ff4400' : '#fff'};">${(brakes.fade.front * 100).toFixed(0)}%</span></div>
                        <div><span style="color: #888;">Fluid:</span> <span style="color: ${brakes.fluidLevel < 0.5 ? '#ff4400' : '#fff'};">${(brakes.fluidLevel * 100).toFixed(0)}%</span></div>
                    </div>
                </div>
                <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px;">
                    <div style="font-weight: 600; color: #fff; margin-bottom: 16px;">Rear Brakes</div>
                    <div style="font-size: 2.5rem; font-weight: 700; color: ${rearColor}; margin-bottom: 16px;">${rearHealth}%</div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 0.85rem;">
                        <div><span style="color: #888;">Wear:</span> <span style="color: #fff;">${(brakes.rear * 100).toFixed(1)}%</span></div>
                        <div><span style="color: #888;">Temp:</span> <span style="color: ${brakes.temps.rear > 250 ? '#ff4400' : '#fff'};">${brakes.temps.rear.toFixed(0)}°C</span></div>
                        <div><span style="color: #888;">Fade:</span> <span style="color: ${brakes.fade.rear > 0.5 ? '#ff4400' : '#fff'};">${(brakes.fade.rear * 100).toFixed(0)}%</span></div>
                        <div><span style="color: #888;">Fluid:</span> <span style="color: ${brakes.fluidLevel < 0.5 ? '#ff4400' : '#fff'};">${(brakes.fluidLevel * 100).toFixed(0)}%</span></div>
                    </div>
                </div>
            </div>
            <div style="margin-top: 24px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px;">
                <h3 style="color: #ff6b35; margin-bottom: 16px; font-size: 1rem;">Brake Services</h3>
                <div style="display: flex; gap: 12px; flex-wrap: wrap;">
                    <button class="repair-action-btn" data-action="changeBrakePads" data-param="front" style="padding: 12px 24px; border-radius: 8px; cursor: pointer; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,107,53,0.3); color: #fff; font-weight: 600;">
                        Replace Front Pads ($${this.getBrakeCost('front')})
                    </button>
                    <button class="repair-action-btn" data-action="changeBrakePads" data-param="rear" style="padding: 12px 24px; border-radius: 8px; cursor: pointer; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,107,53,0.3); color: #fff; font-weight: 600;">
                        Replace Rear Pads ($${this.getBrakeCost('rear')})
                    </button>
                    <button class="repair-action-btn" data-action="changeBrakePads" data-param="all" style="padding: 12px 24px; border-radius: 8px; cursor: pointer; background: linear-gradient(135deg, rgba(255,107,53,0.3), rgba(247,147,30,0.3)); border: 1px solid #ff6b35; color: #ff6b35; font-weight: 600;">
                        Replace All Pads + Fluid ($${this.getBrakeCost('all')})
                    </button>
                </div>
            </div>
        `;
    }

    renderEngine(report, _money) {
        const engine = report.engine;
        const health = Math.round((1 - engine.wear) * 100);
        const color = health > 80 ? '#44ff44' : health > 50 ? '#ffaa00' : '#ff4400';

        return `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px;">
                <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px; grid-column: 1 / -1;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                        <div style="font-weight: 600; color: #fff; font-size: 1.1rem;">Engine Health</div>
                        <div style="font-size: 2.5rem; font-weight: 700; color: ${color};">${health}%</div>
                    </div>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px;">
                        <div><span style="color: #888; font-size: 0.75rem;">Wear</span><br><span style="color: #fff; font-size: 1.5rem; font-weight: 600;">${(engine.wear * 100).toFixed(1)}%</span></div>
                        <div><span style="color: #888; font-size: 0.75rem;">Oil Level</span><br><span style="color: ${engine.oilLevel < 0.5 ? '#ff4400' : '#fff'}; font-size: 1.5rem; font-weight: 600;">${(engine.oilLevel * 100).toFixed(0)}%</span></div>
                        <div><span style="color: #888; font-size: 0.75rem;">Oil Quality</span><br><span style="color: ${engine.oilQuality < 0.5 ? '#ff4400' : '#fff'}; font-size: 1.5rem; font-weight: 600;">${(engine.oilQuality * 100).toFixed(0)}%</span></div>
                        <div><span style="color: #888; font-size: 0.75rem;">Oil Temp</span><br><span style="color: ${engine.oilTemp > 120 ? '#ff4400' : '#fff'}; font-size: 1.5rem; font-weight: 600;">${engine.oilTemp.toFixed(0)}°C</span></div>
                        <div><span style="color: #888; font-size: 0.75rem;">Coolant Temp</span><br><span style="color: ${engine.coolantTemp > 110 ? '#ff4400' : '#fff'}; font-size: 1.5rem; font-weight: 600;">${engine.coolantTemp.toFixed(0)}°C</span></div>
                        <div><span style="color: #888; font-size: 0.75rem;">Engine Hours</span><br><span style="color: #fff; font-size: 1.5rem; font-weight: 600;">${engine.hours.toFixed(1)}h</span></div>
                    </div>
                </div>
            </div>
            <div style="margin-top: 24px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px;">
                <h3 style="color: #ff6b35; margin-bottom: 16px; font-size: 1rem;">Engine Services</h3>
                <div style="display: flex; gap: 12px; flex-wrap: wrap;">
                    <button class="repair-action-btn" data-action="changeOil" style="padding: 12px 24px; border-radius: 8px; cursor: pointer; background: linear-gradient(135deg, rgba(255,107,53,0.3), rgba(247,147,30,0.3)); border: 1px solid #ff6b35; color: #ff6b35; font-weight: 600;">
                        Oil Change ($${this.getOilCost()})
                    </button>
                    <button class="repair-action-btn" data-action="topUpOil" style="padding: 12px 24px; border-radius: 8px; cursor: pointer; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,107,53,0.3); color: #fff; font-weight: 600;">
                        Top Up Oil ($${this.getTopUpOilCost()})
                    </button>
                    <button class="repair-action-btn" data-action="engineRebuild" style="padding: 12px 24px; border-radius: 8px; cursor: pointer; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,107,53,0.3); color: #fff; font-weight: 600;">
                        Engine Rebuild ($${this.getEngineRebuildCost()})
                    </button>
                </div>
            </div>
        `;
    }

    renderSuspension(report, _money) {
        const susp = report.suspension;
        const avgHealth = Math.round((1 - susp.average) * 100);
        const color = avgHealth > 80 ? '#44ff44' : avgHealth > 50 ? '#ffaa00' : '#ff4400';

        let html = `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px;">
                <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px; grid-column: 1 / -1;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                        <div style="font-weight: 600; color: #fff; font-size: 1.1rem;">Suspension Health</div>
                        <div style="font-size: 2.5rem; font-weight: 700; color: ${color};">${avgHealth}%</div>
                    </div>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin-bottom: 24px;">
                        <div><span style="color: #888; font-size: 0.75rem;">Average Wear</span><br><span style="color: #fff; font-size: 1.5rem; font-weight: 600;">${(susp.average * 100).toFixed(1)}%</span></div>
                        <div><span style="color: #888; font-size: 0.75rem;">Camber</span><br><span style="color: ${Math.abs(susp.alignment.camber) > 1 ? '#ffaa00' : '#fff'}; font-size: 1.5rem; font-weight: 600;">${susp.alignment.camber.toFixed(2)}°</span></div>
                        <div><span style="color: #888; font-size: 0.75rem;">Toe</span><br><span style="color: ${Math.abs(susp.alignment.toe) > 0.5 ? '#ffaa00' : '#fff'}; font-size: 1.5rem; font-weight: 600;">${susp.alignment.toe.toFixed(2)}°</span></div>
                        <div><span style="color: #888; font-size: 0.75rem;">Caster</span><br><span style="color: #fff; font-size: 1.5rem; font-weight: 600;">${susp.alignment.caster.toFixed(2)}°</span></div>
                    </div>
                </div>

                <div style="grid-column: 1 / -1;">
                    <h4 style="color: #ff6b35; margin-bottom: 12px; font-size: 0.9rem;">Per-Corner Details</h4>
                    <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px;">
        `;

        ['fl', 'fr', 'rl', 'rr'].forEach(key => {
            const label = { fl: 'FL', fr: 'FR', rl: 'RL', rr: 'RR' }[key];
            const wear = susp[key]?.wear || 0;
            const health = Math.round((1 - wear) * 100);
            const c = health > 80 ? '#44ff44' : health > 50 ? '#ffaa00' : '#ff4400';
            html += `
                <div style="background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.05); border-radius: 8px; padding: 16px; text-align: center;">
                    <div style="font-weight: 600; color: #fff; margin-bottom: 8px;">${label}</div>
                    <div style="font-size: 1.5rem; font-weight: 700; color: ${c};">${health}%</div>
                    <div style="font-size: 0.7rem; color: #888;">Wear: ${(wear * 100).toFixed(1)}%</div>
                </div>
            `;
        });

        html += '</div></div>';

        html += `
            <div style="margin-top: 24px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px;">
                <h3 style="color: #ff6b35; margin-bottom: 16px; font-size: 1rem;">Suspension Services</h3>
                <div style="display: flex; gap: 12px; flex-wrap: wrap;">
                    <button class="repair-action-btn" data-action="serviceSuspension" style="padding: 12px 24px; border-radius: 8px; cursor: pointer; background: linear-gradient(135deg, rgba(255,107,53,0.3), rgba(247,147,30,0.3)); border: 1px solid #ff6b35; color: #ff6b35; font-weight: 600;">
                        Full Suspension Service ($${this.getSuspensionCost()})
                    </button>
                    <button class="repair-action-btn" data-action="alignWheels" style="padding: 12px 24px; border-radius: 8px; cursor: pointer; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,107,53,0.3); color: #fff; font-weight: 600;">
                        Wheel Alignment ($${this.getAlignmentCost()})
                    </button>
                </div>
            </div>
        `;

        return html;
    }

    renderDrivetrain(report, _money) {
        const dt = report.drivetrain;
        const avgHealth = Math.round((1 - dt.average) * 100);
        const color = avgHealth > 80 ? '#44ff44' : avgHealth > 50 ? '#ffaa00' : '#ff4400';

        return `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px;">
                <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px; grid-column: 1 / -1;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                        <div style="font-weight: 600; color: #fff; font-size: 1.1rem;">Drivetrain Health</div>
                        <div style="font-size: 2.5rem; font-weight: 700; color: ${color};">${avgHealth}%</div>
                    </div>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px;">
                        <div><span style="color: #888; font-size: 0.75rem;">Clutch</span><br><span style="color: ${dt.clutch > 0.7 ? '#ff4400' : '#fff'}; font-size: 1.5rem; font-weight: 600;">${Math.round((1 - dt.clutch) * 100)}%</span></div>
                        <div><span style="color: #888; font-size: 0.75rem;">Gearbox</span><br><span style="color: ${dt.gearbox > 0.7 ? '#ff4400' : '#fff'}; font-size: 1.5rem; font-weight: 600;">${Math.round((1 - dt.gearbox) * 100)}%</span></div>
                        <div><span style="color: #888; font-size: 0.75rem;">Differential</span><br><span style="color: ${dt.differential > 0.7 ? '#ff4400' : '#fff'}; font-size: 1.5rem; font-weight: 600;">${Math.round((1 - dt.differential) * 100)}%</span></div>
                        <div><span style="color: #888; font-size: 0.75rem;">Fluid Level</span><br><span style="color: ${dt.fluidLevel < 0.5 ? '#ff4400' : '#fff'}; font-size: 1.5rem; font-weight: 600;">${(dt.fluidLevel * 100).toFixed(0)}%</span></div>
                    </div>
                </div>
            </div>
            <div style="margin-top: 24px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px;">
                <h3 style="color: #ff6b35; margin-bottom: 16px; font-size: 1rem;">Drivetrain Services</h3>
                <div style="display: flex; gap: 12px; flex-wrap: wrap;">
                    <button class="repair-action-btn" data-action="serviceDrivetrain" style="padding: 12px 24px; border-radius: 8px; cursor: pointer; background: linear-gradient(135deg, rgba(255,107,53,0.3), rgba(247,147,30,0.3)); border: 1px solid #ff6b35; color: #ff6b35; font-weight: 600;">
                        Full Drivetrain Service ($${this.getDrivetrainCost()})
                    </button>
                    <button class="repair-action-btn" data-action="replaceClutch" style="padding: 12px 24px; border-radius: 8px; cursor: pointer; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,107,53,0.3); color: #fff; font-weight: 600;">
                        Replace Clutch ($${this.getClutchCost()})
                    </button>
                    <button class="repair-action-btn" data-action="rebuildGearbox" style="padding: 12px 24px; border-radius: 8px; cursor: pointer; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,107,53,0.3); color: #fff; font-weight: 600;">
                        Rebuild Gearbox ($${this.getGearboxCost()})
                    </button>
                </div>
            </div>
        `;
    }

    renderBody(report, damageReport, _money) {
        const body = report.body;
        const damageHealth = Math.round((1 - damageReport.totalDamage) * 100);
        const rustHealth = Math.round((1 - body.rust) * 100);
        const flexHealth = Math.round((1 - body.chassisFlex) * 100);
        const damageColor =
            damageHealth > 80 ? '#44ff44' : damageHealth > 50 ? '#ffaa00' : '#ff4400';
        const rustColor = rustHealth > 80 ? '#44ff44' : rustHealth > 50 ? '#ffaa00' : '#ff4400';
        const flexColor = flexHealth > 80 ? '#44ff44' : flexHealth > 50 ? '#ffaa00' : '#ff4400';

        return `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px;">
                <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px; text-align: center;">
                    <div style="font-weight: 600; color: #fff; margin-bottom: 8px;">Collision Damage</div>
                    <div style="font-size: 3rem; font-weight: 700; color: ${damageColor};">${damageHealth}%</div>
                    <div style="font-size: 0.85rem; color: #888; margin-top: 8px;">${damageReport.dentCount} dents, ${damageReport.scratchCount} scratches</div>
                </div>
                <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px; text-align: center;">
                    <div style="font-weight: 600; color: #fff; margin-bottom: 8px;">Rust Level</div>
                    <div style="font-size: 3rem; font-weight: 700; color: ${rustColor};">${rustHealth}%</div>
                </div>
                <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px; text-align: center;">
                    <div style="font-weight: 600; color: #fff; margin-bottom: 8px;">Chassis Flex</div>
                    <div style="font-size: 3rem; font-weight: 700; color: ${flexColor};">${flexHealth}%</div>
                    <div style="font-size: 0.85rem; color: #888; margin-top: 8px;">Increases with mileage</div>
                </div>
            </div>
            <div style="margin-top: 24px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 24px;">
                <h3 style="color: #ff6b35; margin-bottom: 16px; font-size: 1rem;">Body Services</h3>
                <div style="display: flex; gap: 12px; flex-wrap: wrap;">
                    <button class="repair-action-btn" data-action="repairDamage" style="padding: 12px 24px; border-radius: 8px; cursor: pointer; background: linear-gradient(135deg, rgba(255,107,53,0.3), rgba(247,147,30,0.3)); border: 1px solid #ff6b35; color: #ff6b35; font-weight: 600;">
                        Repair All Damage ($${this.getServiceCost('damage')})
                    </button>
                    <button class="repair-action-btn" data-action="rustProofing" style="padding: 12px 24px; border-radius: 8px; cursor: pointer; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,107,53,0.3); color: #fff; font-weight: 600;">
                        Rust Proofing ($${this.getRustProofingCost()})
                    </button>
                    <button class="repair-action-btn" data-action="chassisStiffening" style="padding: 12px 24px; border-radius: 8px; cursor: pointer; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,107,53,0.3); color: #fff; font-weight: 600;">
                        Chassis Stiffening ($${this.getChassisStiffeningCost()})
                    </button>
                </div>
            </div>
        `;
    }

    // Cost calculation methods
    getTireCost(compound) {
        const baseCosts = {
            soft: 800,
            medium: 600,
            hard: 500,
            drift: 700,
            semiSlick: 1000,
            wet: 650,
        };
        return Math.round((baseCosts[compound] || 600) * 4); // 4 tires
    }

    getBrakeCost(position) {
        const costs = { front: 400, rear: 300, all: 1200 };
        return costs[position] || 400;
    }

    getOilCost() {
        return 150;
    }
    getTopUpOilCost() {
        return 50;
    }
    getEngineRebuildCost() {
        return 8000;
    }

    getSuspensionCost() {
        return 1500;
    }
    getAlignmentCost() {
        return 200;
    }

    getDrivetrainCost() {
        return 3000;
    }
    getClutchCost() {
        return 1200;
    }
    getGearboxCost() {
        return 4000;
    }

    getServiceCost(type) {
        const costs = {
            full: 5000,
            damage: 2000,
        };
        return costs[type] || 1000;
    }

    getRustProofingCost() {
        return 800;
    }
    getChassisStiffeningCost() {
        return 3000;
    }

    handleRepairAction(action, param, money) {
        const cost = this.getActionCost(action, param);

        if (money < cost) {
            this.game.ui.showDriftMessage('Insufficient Funds!', 0, 'error');
            return;
        }

        this.game.career.addMoney(-cost);

        switch (action) {
            case 'changeTires':
                this.wearSystem.changeTires(param);
                this.game.ui.showDriftMessage(`Changed to ${param} tires`, 0, 'success');
                break;
            case 'changeBrakePads':
                this.wearSystem.changeBrakePads(param);
                this.game.ui.showDriftMessage(`Replaced ${param} brake pads`, 0, 'success');
                break;
            case 'changeOil':
                this.wearSystem.changeOil();
                this.game.ui.showDriftMessage('Oil changed', 0, 'success');
                break;
            case 'topUpOil':
                this.wearSystem.wear.engine.oilLevel = Math.min(
                    1.0,
                    this.wearSystem.wear.engine.oilLevel + 0.3
                );
                this.wearSystem.saveWearData();
                this.game.ui.showDriftMessage('Oil topped up', 0, 'success');
                break;
            case 'engineRebuild':
                this.wearSystem.wear.engine.wear = 0;
                this.wearSystem.wear.engine.oilLevel = 1.0;
                this.wearSystem.wear.engine.oilQuality = 1.0;
                this.wearSystem.saveWearData();
                this.game.ui.showDriftMessage('Engine rebuilt', 0, 'success');
                break;
            case 'serviceSuspension':
                this.wearSystem.serviceSuspension();
                this.game.ui.showDriftMessage('Suspension serviced', 0, 'success');
                break;
            case 'alignWheels':
                this.wearSystem.wear.suspension.alignment = { camber: 0, toe: 0, caster: 0 };
                this.wearSystem.saveWearData();
                this.game.ui.showDriftMessage('Wheels aligned', 0, 'success');
                break;
            case 'serviceDrivetrain':
                this.wearSystem.serviceDrivetrain();
                this.game.ui.showDriftMessage('Drivetrain serviced', 0, 'success');
                break;
            case 'replaceClutch':
                this.wearSystem.wear.drivetrain.clutch.wear = 0;
                this.wearSystem.saveWearData();
                this.game.ui.showDriftMessage('Clutch replaced', 0, 'success');
                break;
            case 'rebuildGearbox':
                this.wearSystem.wear.drivetrain.gearbox.wear = 0;
                this.wearSystem.wear.drivetrain.gearbox.synchroWear = 0;
                this.wearSystem.saveWearData();
                this.game.ui.showDriftMessage('Gearbox rebuilt', 0, 'success');
                break;
            case 'repairDamage':
                this.damageSystem?.repair(1.0);
                this.game.ui.showDriftMessage('All damage repaired', 0, 'success');
                break;
            case 'rustProofing':
                this.wearSystem.wear.body.rust = 0;
                this.wearSystem.saveWearData();
                this.game.ui.showDriftMessage('Rust proofing applied', 0, 'success');
                break;
            case 'chassisStiffening':
                this.wearSystem.wear.body.chassisFlex = Math.max(
                    0,
                    this.wearSystem.wear.body.chassisFlex - 0.3
                );
                this.wearSystem.saveWearData();
                this.game.ui.showDriftMessage('Chassis stiffened', 0, 'success');
                break;
            case 'fullService':
                this.wearSystem.fullService();
                this.damageSystem?.repair(1.0);
                this.game.ui.showDriftMessage('Full service complete', 0, 'success');
                break;
        }

        this.render(); // Re-render to update UI
    }

    getActionCost(action, param) {
        switch (action) {
            case 'changeTires':
                return this.getTireCost(param);
            case 'changeBrakePads':
                return this.getBrakeCost(param);
            case 'changeOil':
                return this.getOilCost();
            case 'topUpOil':
                return this.getTopUpOilCost();
            case 'engineRebuild':
                return this.getEngineRebuildCost();
            case 'serviceSuspension':
                return this.getSuspensionCost();
            case 'alignWheels':
                return this.getAlignmentCost();
            case 'serviceDrivetrain':
                return this.getDrivetrainCost();
            case 'replaceClutch':
                return this.getClutchCost();
            case 'rebuildGearbox':
                return this.getGearboxCost();
            case 'repairDamage':
                return this.getServiceCost('damage');
            case 'rustProofing':
                return this.getRustProofingCost();
            case 'chassisStiffening':
                return this.getChassisStiffeningCost();
            case 'fullService':
                return this.getServiceCost('full');
            default:
                return 0;
        }
    }

    dispose() {
        if (this.panel && this.panel.parentNode) {
            this.panel.parentNode.removeChild(this.panel);
        }
    }
}
