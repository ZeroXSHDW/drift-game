// Livery Editor Panel - UI for car visual customization
// Features: Paint layers, decals/vinyls, rim customization, window tint, neon, body mods, presets, share codes

export class LiveryEditorPanel {
    constructor(options = {}) {
        this.options = {
            containerId: 'livery-editor-panel',
            liveryEditor: null,
            ui: null,
            ...options,
        };

        this.container = null;
        this.isVisible = false;
        this.activeTab = 'paint';
        this.selectedLayerIndex = 0;
        this.selectedDecalIndex = -1;
    }

    create() {
        if (this.container) {
            return this.container;
        }

        this.container = document.createElement('div');
        this.container.id = this.options.containerId;
        this.container.className = 'livery-editor-panel';
        this.container.classList.add('hidden'); // start closed; opened via shortcut/button

        this.render();
        document.body.appendChild(this.container);

        return this.container;
    }

    render() {
        const html = `
            <div class="livery-header">
                <h2>🎨 Livery Editor</h2>
                <div class="livery-header-actions">
                    <button class="livery-btn" onclick="window.liveryEditorPanel.applyPreset('jdm_classic')">JDM Classic</button>
                    <button class="livery-btn" onclick="window.liveryEditorPanel.applyPreset('clean_oem')">Clean OEM</button>
                    <button class="livery-btn" onclick="window.liveryEditorPanel.applyPreset('drift_missile')">Drift Missile</button>
                    <button class="livery-btn" onclick="window.liveryEditorPanel.applyPreset('time_attack')">Time Attack</button>
                    <button class="livery-btn livery-btn-primary" onclick="window.liveryEditorPanel.exportLivery()">Export</button>
                    <button class="livery-close" onclick="this.closest('.livery-editor-panel').classList.add('hidden')">×</button>
                </div>
            </div>
            <div class="livery-content">
                <div class="livery-tabs">
                    <button class="livery-tab active" data-tab="paint" onclick="window.liveryEditorPanel.switchTab('paint')">🎨 Paint</button>
                    <button class="livery-tab" data-tab="decals" onclick="window.liveryEditorPanel.switchTab('decals')">🖼️ Decals</button>
                    <button class="livery-tab" data-tab="rims" onclick="window.liveryEditorPanel.switchTab('rims')">🛞 Rims</button>
                    <button class="livery-tab" data-tab="windows" onclick="window.liveryEditorPanel.switchTab('windows')">🪟 Windows</button>
                    <button class="livery-tab" data-tab="neon" onclick="window.liveryEditorPanel.switchTab('neon')">💡 Neon</button>
                    <button class="livery-tab" data-tab="body" onclick="window.liveryEditorPanel.switchTab('body')">🔧 Body</button>
                </div>
                <div class="livery-tab-content">
                    <div class="livery-tab-panel active" id="tab-paint">${this.renderPaintTab()}</div>
                    <div class="livery-tab-panel" id="tab-decals">${this.renderDecalsTab()}</div>
                    <div class="livery-tab-panel" id="tab-rims">${this.renderRimsTab()}</div>
                    <div class="livery-tab-panel" id="tab-windows">${this.renderWindowsTab()}</div>
                    <div class="livery-tab-panel" id="tab-neon">${this.renderNeonTab()}</div>
                    <div class="livery-tab-panel" id="tab-body">${this.renderBodyTab()}</div>
                </div>
            </div>
        `;

        this.container.innerHTML = html;
        this.injectStyles();

        window.liveryEditorPanel = this;
        this.bindEvents();
    }

    renderPaintTab() {
        const layers = this.options.liveryEditor?.paintLayers || [];
        let layersHtml = '';

        layers.forEach((layer, index) => {
            layersHtml += `
                <div class="layer-item ${index === this.selectedLayerIndex ? 'selected' : ''}" data-index="${index}">
                    <div class="layer-header">
                        <input type="checkbox" ${layer.visible ? 'checked' : ''} onchange="window.liveryEditorPanel.toggleLayerVisibility(${index}, this.checked)">
                        <span class="layer-name">${layer.name || `Layer ${index + 1}`}</span>
                        <span class="layer-type-badge">${layer.type}</span>
                        <button class="layer-btn-mini" onclick="window.liveryEditorPanel.removeLayer(${index})" title="Remove">×</button>
                    </div>
                    <div class="layer-controls">
                        <div class="control-row">
                            <label>Color</label>
                            <input type="color" value="${layer.color || '#ff0000'}" onchange="window.liveryEditorPanel.updateLayer(${index}, 'color', this.value)">
                        </div>
                        <div class="control-row">
                            <label>Opacity: ${(layer.opacity || 1).toFixed(2)}</label>
                            <input type="range" min="0" max="1" step="0.01" value="${layer.opacity || 1}" oninput="window.liveryEditorPanel.updateLayer(${index}, 'opacity', parseFloat(this.value))">
                        </div>
                        <div class="control-row">
                            <label>Metallic: ${(layer.metallic || 0).toFixed(2)}</label>
                            <input type="range" min="0" max="1" step="0.01" value="${layer.metallic || 0}" oninput="window.liveryEditorPanel.updateLayer(${index}, 'metallic', parseFloat(this.value))">
                        </div>
                        <div class="control-row">
                            <label>Roughness: ${(layer.roughness || 0).toFixed(2)}</label>
                            <input type="range" min="0" max="1" step="0.01" value="${layer.roughness || 0}" oninput="window.liveryEditorPanel.updateLayer(${index}, 'roughness', parseFloat(this.value))">
                        </div>
                        ${
                            layer.flipColor
                                ? `
                        <div class="control-row">
                            <label>Flip Color</label>
                            <input type="color" value="${layer.flipColor}" onchange="window.liveryEditorPanel.updateLayer(${index}, 'flipColor', this.value)">
                        </div>`
                                : ''
                        }
                        ${
                            layer.flakeSize
                                ? `
                        <div class="control-row">
                            <label>Flake Size: ${(layer.flakeSize || 0).toFixed(3)}</label>
                            <input type="range" min="0.001" max="0.05" step="0.001" value="${layer.flakeSize || 0.01}" oninput="window.liveryEditorPanel.updateLayer(${index}, 'flakeSize', parseFloat(this.value))">
                        </div>`
                                : ''
                        }
                    </div>
                </div>
            `;
        });

        return `
            <div class="paint-tab">
                <div class="layers-list" id="layers-list">
                    ${layersHtml}
                </div>
                <div class="paint-actions">
                    <button class="livery-btn" onclick="window.liveryEditorPanel.addPaintLayer()">+ Add Layer</button>
                    <button class="livery-btn" onclick="window.liveryEditorPanel.undo()">↶ Undo</button>
                    <button class="livery-btn" onclick="window.liveryEditorPanel.redo()">↷ Redo</button>
                </div>
            </div>
        `;
    }

    renderDecalsTab() {
        return `
            <div class="decals-tab">
                <div class="decals-toolbar">
                    <button class="livery-btn" onclick="window.liveryEditorPanel.addDecal({type:'text', text:'DRIFT', position:{x:0.5,y:0.3}})">+ Add Text</button>
                    <button class="livery-btn" onclick="window.liveryEditorPanel.addDecal({type:'number', text:'13', position:{x:0.8,y:0.4}})">+ Add Number</button>
                    <button class="livery-btn" onclick="window.liveryEditorPanel.addDecal({type:'shape', shape:'circle', position:{x:0.2,y:0.5}})">+ Add Shape</button>
                    <button class="livery-btn" onclick="window.liveryEditorPanel.addDecal({type:'image', position:{x:0.5,y:0.7}})">+ Add Image</button>
                </div>
                <div class="decals-list" id="decals-list">
                    <div class="decals-empty">No decals added yet</div>
                </div>
            </div>
        `;
    }

    renderRimsTab() {
        const rims = this.options.liveryEditor?.rimSettings || {};
        return `
            <div class="rims-tab">
                <div class="control-group">
                    <label>Style</label>
                    <select onchange="window.liveryEditorPanel.setRimStyle(this.value)">
                        <option value="mesh" ${rims.style === 'mesh' ? 'selected' : ''}>Mesh</option>
                        <option value="spoke" ${rims.style === 'spoke' ? 'selected' : ''}>Spoke</option>
                        <option value="dish" ${rims.style === 'dish' ? 'selected' : ''}>Deep Dish</option>
                        <option value="steel" ${rims.style === 'steel' ? 'selected' : ''}>Steel</option>
                    </select>
                </div>
                <div class="control-group">
                    <label>Finish</label>
                    <select onchange="window.liveryEditorPanel.setRimFinish(this.value)">
                        <option value="painted" ${rims.finish === 'painted' ? 'selected' : ''}>Painted</option>
                        <option value="chrome" ${rims.finish === 'chrome' ? 'selected' : ''}>Chrome</option>
                        <option value="polished" ${rims.finish === 'polished' ? 'selected' : ''}>Polished</option>
                        <option value="anodized" ${rims.finish === 'anodized' ? 'selected' : ''}>Anodized</option>
                        <option value="carbon" ${rims.finish === 'carbon' ? 'selected' : ''}>Carbon</option>
                    </select>
                </div>
                <div class="control-group">
                    <label>Color</label>
                    <input type="color" value="${rims.color || '#cccccc'}" onchange="window.liveryEditorPanel.setRimColor(this.value)">
                </div>
                <div class="control-group">
                    <label>Diameter: ${rims.diameter || 18}"</label>
                    <input type="range" min="14" max="22" step="1" value="${rims.diameter || 18}" oninput="window.liveryEditorPanel.setRimSpecs({diameter: parseInt(this.value)})">
                </div>
                <div class="control-group">
                    <label>Width: ${rims.width || 9}"</label>
                    <input type="range" min="6" max="14" step="0.5" value="${rims.width || 9}" oninput="window.liveryEditorPanel.setRimSpecs({width: parseFloat(this.value)})">
                </div>
                <div class="control-group">
                    <label>Offset: ${rims.offset || 0}mm</label>
                    <input type="range" min="-30" max="30" step="1" value="${rims.offset || 0}" oninput="window.liveryEditorPanel.setRimSpecs({offset: parseInt(this.value)})">
                </div>
            </div>
        `;
    }

    renderWindowsTab() {
        const tint = this.options.liveryEditor?.windowTint || {};
        return `
            <div class="windows-tab">
                <div class="control-group">
                    <label>Enabled</label>
                    <input type="checkbox" ${tint.enabled ? 'checked' : ''} onchange="window.liveryEditorPanel.setWindowTint({enabled: this.checked})">
                </div>
                <div class="control-group">
                    <label>Darkness: ${(tint.darkness || 0.3).toFixed(2)}</label>
                    <input type="range" min="0" max="0.8" step="0.05" value="${tint.darkness || 0.3}" oninput="window.liveryEditorPanel.setWindowTint({darkness: parseFloat(this.value)})">
                </div>
                <div class="control-group">
                    <label>Color</label>
                    <input type="color" value="${tint.color || '#000000'}" onchange="window.liveryEditorPanel.setWindowTint({color: this.value})">
                </div>
                <div class="control-group">
                    <label>Reflectivity: ${(tint.reflectivity || 0.2).toFixed(2)}</label>
                    <input type="range" min="0" max="1" step="0.05" value="${tint.reflectivity || 0.2}" oninput="window.liveryEditorPanel.setWindowTint({reflectivity: parseFloat(this.value)})">
                </div>
            </div>
        `;
    }

    renderNeonTab() {
        const neon = this.options.liveryEditor?.neon || {};
        return `
            <div class="neon-tab">
                <div class="control-group">
                    <label>Enabled</label>
                    <input type="checkbox" ${neon.enabled ? 'checked' : ''} onchange="window.liveryEditorPanel.setNeon({enabled: this.checked})">
                </div>
                <div class="control-group">
                    <label>Color</label>
                    <input type="color" value="${neon.color || '#00ffff'}" onchange="window.liveryEditorPanel.setNeon({color: this.value})">
                </div>
                <div class="control-group">
                    <label>Intensity: ${(neon.intensity || 1).toFixed(2)}</label>
                    <input type="range" min="0" max="3" step="0.1" value="${neon.intensity || 1}" oninput="window.liveryEditorPanel.setNeon({intensity: parseFloat(this.value)})">
                </div>
                <div class="control-group">
                    <label>Pattern</label>
                    <select onchange="window.liveryEditorPanel.setNeon({pattern: this.value})">
                        <option value="solid" ${neon.pattern === 'solid' ? 'selected' : ''}>Solid</option>
                        <option value="pulse" ${neon.pattern === 'pulse' ? 'selected' : ''}>Pulse</option>
                        <option value="strobe" ${neon.pattern === 'strobe' ? 'selected' : ''}>Strobe</option>
                        <option value="rainbow" ${neon.pattern === 'rainbow' ? 'selected' : ''}>Rainbow</option>
                        <option value="chase" ${neon.pattern === 'chase' ? 'selected' : ''}>Chase</option>
                    </select>
                </div>
                <div class="control-group">
                    <label>Speed: ${(neon.speed || 1).toFixed(1)}</label>
                    <input type="range" min="0.1" max="5" step="0.1" value="${neon.speed || 1}" oninput="window.liveryEditorPanel.setNeon({speed: parseFloat(this.value)})">
                </div>
                <div class="control-group">
                    <label>Position</label>
                    <select onchange="window.liveryEditorPanel.setNeon({position: this.value})">
                        <option value="under" ${neon.position === 'under' ? 'selected' : ''}>Underbody</option>
                        <option value="side" ${neon.position === 'side' ? 'selected' : ''}>Sides</option>
                        <option value="wheel" ${neon.position === 'wheel' ? 'selected' : ''}>Wheels</option>
                        <option value="full" ${neon.position === 'full' ? 'selected' : ''}>Full Body</option>
                    </select>
                </div>
            </div>
        `;
    }

    renderBodyTab() {
        const body = this.options.liveryEditor?.bodyMods || {};
        const mods = [
            { key: 'widebody', label: 'Widebody Kit', type: 'checkbox', sub: 'widebodyWidth' },
            { key: 'frontSplitter', label: 'Front Splitter', type: 'checkbox' },
            {
                key: 'rearWing',
                label: 'Rear Wing',
                type: 'select',
                options: ['stock', 'gt', 'adjustable', 'remove'],
            },
            { key: 'sideSkirts', label: 'Side Skirts', type: 'checkbox' },
            { key: 'rearDiffuser', label: 'Rear Diffuser', type: 'checkbox' },
            { key: 'hoodVents', label: 'Hood Vents', type: 'checkbox' },
            { key: 'roofScoop', label: 'Roof Scoop', type: 'checkbox' },
            {
                key: 'exhaustType',
                label: 'Exhaust',
                type: 'select',
                options: ['stock', 'single', 'dual', 'quad', 'remove'],
            },
            {
                key: 'exhaustTip',
                label: 'Exhaust Tip',
                type: 'select',
                options: ['round', 'oval', 'square', 'diamond'],
            },
            { key: 'towHook', label: 'Tow Hook', type: 'checkbox' },
            { key: 'licensePlate', label: 'License Plate', type: 'checkbox' },
        ];

        let modsHtml = '';
        mods.forEach(mod => {
            const value = body[mod.key];
            if (mod.type === 'checkbox') {
                modsHtml += `
                    <div class="control-group">
                        <label>${mod.label}</label>
                        <input type="checkbox" ${value ? 'checked' : ''} onchange="window.liveryEditorPanel.setBodyMod('${mod.key}', this.checked)">
                    </div>
                `;
                if (mod.sub && body[mod.sub] !== undefined) {
                    modsHtml += `
                        <div class="control-group">
                            <label>${mod.sub}: ${body[mod.sub] || 0}</label>
                            <input type="range" min="0" max="0.2" step="0.01" value="${body[mod.sub] || 0}" oninput="window.liveryEditorPanel.setBodyMod('${mod.sub}', parseFloat(this.value))">
                        </div>
                    `;
                }
            } else if (mod.type === 'select') {
                const optionsHtml = mod.options
                    .map(
                        opt =>
                            `<option value="${opt}" ${value === opt ? 'selected' : ''}>${opt.charAt(0).toUpperCase() + opt.slice(1)}</option>`
                    )
                    .join('');
                modsHtml += `
                    <div class="control-group">
                        <label>${mod.label}</label>
                        <select onchange="window.liveryEditorPanel.setBodyMod('${mod.key}', this.value)">
                            ${optionsHtml}
                        </select>
                    </div>
                `;
            }
        });

        return `
            <div class="body-tab">
                ${modsHtml}
            </div>
        `;
    }

    injectStyles() {
        if (document.getElementById('livery-editor-panel-styles')) {
            return;
        }

        const style = document.createElement('style');
        style.id = 'livery-editor-panel-styles';
        style.textContent = `
            .livery-editor-panel {
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                width: 680px;
                max-height: 90vh;
                background: linear-gradient(135deg, #0d1117 0%, #161b22 100%);
                border: 1px solid #30363d;
                border-radius: 12px;
                box-shadow: 0 16px 48px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.05);
                z-index: 10002;
                font-family: 'JetBrains Mono', 'Fira Code', monospace;
                color: #e6edf3;
                overflow: hidden;
                display: none;
            }
            .livery-editor-panel.hidden { display: none; }
            .livery-editor-panel:not(.hidden) { display: block; animation: slideIn 0.2s ease-out; }

            .livery-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 12px 16px;
                background: linear-gradient(90deg, #a371f7 0%, #d2a8ff 100%);
                color: white;
            }
            .livery-header h2 { margin: 0; font-size: 13px; font-weight: 600; }
            .livery-header-actions { display: flex; gap: 6px; }
            .livery-btn {
                padding: 6px 12px;
                background: rgba(255,255,255,0.2);
                border: none;
                border-radius: 6px;
                color: white;
                font-family: inherit;
                font-size: 10px;
                cursor: pointer;
            }
            .livery-btn:hover { background: rgba(255,255,255,0.3); }
            .livery-btn-primary { background: #a371f7; border-color: #d2a8ff; }
            .livery-close { background: rgba(255,255,255,0.2); border: none; border-radius: 6px; padding: 6px 10px; color: white; font-size: 18px; cursor: pointer; }
            .livery-close:hover { background: rgba(255,255,255,0.3); }

            .livery-content { max-height: 75vh; overflow-y: auto; padding: 0; }

            .livery-tabs {
                display: flex;
                background: rgba(255,255,255,0.02);
                border-bottom: 1px solid #21262d;
            }
            .livery-tab {
                flex: 1;
                padding: 10px 8px;
                background: transparent;
                border: none;
                color: #8b949e;
                font-family: inherit;
                font-size: 11px;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.15s;
                border-bottom: 2px solid transparent;
            }
            .livery-tab:hover { color: #e6edf3; background: rgba(163,113,247,0.1); }
            .livery-tab.active { color: #a371f7; border-bottom-color: #a371f7; }

            .livery-tab-content { padding: 12px 16px; max-height: 60vh; overflow-y: auto; }
            .livery-tab-panel { display: none; }
            .livery-tab-panel.active { display: block; animation: fadeIn 0.15s ease; }

            .layers-list { max-height: 300px; overflow-y: auto; margin-bottom: 12px; }
            .layer-item {
                background: rgba(255,255,255,0.02);
                border: 1px solid #21262d;
                border-radius: 8px;
                margin-bottom: 8px;
                overflow: hidden;
            }
            .layer-item.selected { border-color: #a371f7; background: rgba(163,113,247,0.1); }
            .layer-header {
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 10px 12px;
                background: rgba(255,255,255,0.03);
                border-bottom: 1px solid #21262d;
            }
            .layer-name { flex: 1; font-weight: 500; font-size: 12px; }
            .layer-type-badge {
                font-size: 9px;
                padding: 2px 6px;
                background: #1f6feb;
                color: white;
                border-radius: 3px;
                text-transform: uppercase;
            }
            .layer-btn-mini {
                padding: 2px 8px;
                background: #da3633;
                border: none;
                border-radius: 3px;
                color: white;
                font-size: 14px;
                cursor: pointer;
            }
            .layer-controls {
                padding: 10px 12px;
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 8px;
            }
            .control-row {
                display: flex;
                flex-direction: column;
                gap: 4px;
            }
            .control-row label {
                font-size: 10px;
                color: #8b949e;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            .control-row input[type="color"] {
                width: 100%;
                height: 32px;
                border: 1px solid #30363d;
                border-radius: 4px;
                background: #0d1117;
                cursor: pointer;
            }
            .control-row input[type="range"] {
                width: 100%;
                accent-color: #a371f7;
            }

            .paint-actions {
                display: flex;
                gap: 8px;
                padding-top: 8px;
                border-top: 1px solid #21262d;
            }

            .decals-toolbar, .decals-list { padding: 12px 16px; }
            .decals-toolbar { display: flex; gap: 8px; flex-wrap: wrap; }
            .decals-list { max-height: 300px; overflow-y: auto; }

            .control-group {
                margin-bottom: 12px;
            }
            .control-group label {
                display: block;
                font-size: 11px;
                color: #8b949e;
                margin-bottom: 4px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            .control-group select {
                width: 100%;
                padding: 8px 12px;
                background: #0d1117;
                border: 1px solid #30363d;
                border-radius: 6px;
                color: #e6edf3;
                font-family: inherit;
                font-size: 11px;
            }
            .control-group select:focus { outline: none; border-color: #a371f7; }

            .control-group input[type="checkbox"] {
                width: 18px;
                height: 18px;
                accent-color: #a371f7;
            }
            .control-group input[type="range"] {
                width: 100%;
                accent-color: #a371f7;
            }

            .livery-btn {
                padding: 8px 16px;
                background: #21262d;
                border: 1px solid #30363d;
                border-radius: 6px;
                color: #e6edf3;
                font-family: inherit;
                font-size: 11px;
                cursor: pointer;
                transition: all 0.15s;
            }
            .livery-btn:hover { background: #30363d; border-color: #a371f7; }
            .livery-btn-primary { background: #a371f7 !important; border-color: #d2a8ff !important; color: white; }

            @keyframes slideIn { from { opacity: 0; transform: translate(-50%, -50%) scale(0.95); } to { opacity: 1; transform: translate(-50%, -50%) scale(1); } }
            @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

            .livery-editor-panel.hidden { display: none; }
            .livery-editor-panel:not(.hidden) { display: block; animation: slideIn 0.2s ease-out; }

            /* Scrollbar */
            .livery-content::-webkit-scrollbar { width: 6px; }
            .livery-content::-webkit-scrollbar-track { background: #0d1117; }
            .livery-content::-webkit-scrollbar-thumb { background: #30363d; border-radius: 3px; }
            .layers-list::-webkit-scrollbar { width: 4px; }
            .layers-list::-webkit-scrollbar-thumb { background: #30363d; border-radius: 2px; }
        `;
        document.head.appendChild(style);
    }

    bindEvents() {
        // Tab switching
        this.container.querySelectorAll('.livery-tab').forEach(tab => {
            tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
        });

        // Layer selection
        this.container.querySelectorAll('.layer-item').forEach(item => {
            item.addEventListener('click', e => {
                if (
                    e.target.tagName !== 'INPUT' &&
                    e.target.tagName !== 'BUTTON' &&
                    e.target.tagName !== 'SELECT'
                ) {
                    this.selectLayer(parseInt(item.dataset.index));
                }
            });
        });
    }

    switchTab(tabName) {
        this.activeTab = tabName;
        this.container
            .querySelectorAll('.livery-tab')
            .forEach(t => t.classList.toggle('active', t.dataset.tab === tabName));
        this.container
            .querySelectorAll('.livery-tab-panel')
            .forEach(p => p.classList.toggle('active', p.id === `tab-${tabName}`));
    }

    selectLayer(index) {
        this.selectedLayerIndex = index;
        this.container.querySelectorAll('.layer-item').forEach((item, i) => {
            item.classList.toggle('selected', i === index);
        });
    }

    // Layer operations
    toggleLayerVisibility(index, visible) {
        if (this.options.liveryEditor) {
            this.options.liveryEditor.updatePaintLayer(index, { visible });
            this.refresh();
        }
    }

    updateLayer(index, property, value) {
        if (this.options.liveryEditor) {
            this.options.liveryEditor.updatePaintLayer(index, { [property]: value });
        }
    }

    addPaintLayer() {
        if (this.options.liveryEditor) {
            this.options.liveryEditor.addPaintLayer({
                name: `Layer ${this.options.liveryEditor.paintLayers.length + 1}`,
                type: 'color',
                color: '#ff0000',
                visible: true,
                opacity: 1,
            });
            this.refresh();
        }
    }

    removeLayer(index) {
        if (this.options.liveryEditor) {
            this.options.liveryEditor.removePaintLayer(index);
            this.refresh();
        }
    }

    toggleLayerVisibility(index, visible) {
        this.updateLayer(index, 'visible', visible);
    }

    // Decals
    addDecal(options) {
        if (this.options.liveryEditor) {
            this.options.liveryEditor.addDecal(options);
            this.refreshDecals();
        }
    }

    refreshDecals() {
        // Re-render decals list
    }

    // Rim settings
    setRimStyle(style) {
        if (this.options.liveryEditor) {
            this.options.liveryEditor.setRimStyle(style);
        }
    }
    setRimFinish(finish) {
        if (this.options.liveryEditor) {
            this.options.liveryEditor.setRimFinish(finish);
        }
    }
    setRimColor(color) {
        if (this.options.liveryEditor) {
            this.options.liveryEditor.setRimColor(color);
        }
    }
    setRimSpecs(specs) {
        if (this.options.liveryEditor) {
            this.options.liveryEditor.setRimSpecs(specs);
        }
    }

    // Window tint
    setWindowTint(options) {
        if (this.options.liveryEditor) {
            this.options.liveryEditor.setWindowTint(options);
        }
    }

    // Neon
    setNeon(options) {
        if (this.options.liveryEditor) {
            this.options.liveryEditor.setNeon(options);
        }
    }

    // Body mods
    setBodyMod(key, value) {
        if (this.options.liveryEditor) {
            this.options.liveryEditor.setBodyMod(key, value);
        }
    }

    applyPreset(presetName) {
        if (this.options.liveryEditor) {
            this.options.liveryEditor.applyPreset(presetName);
            this.refresh();
        }
    }

    exportLivery() {
        if (this.options.liveryEditor) {
            const code = this.options.liveryEditor.exportLivery('share');
            navigator.clipboard.writeText(code).then(() => {
                this.options.ui?.showDriftMessage(
                    'Livery code copied to clipboard!',
                    3000,
                    'success'
                );
            });
        }
    }

    undo() {
        if (this.options.liveryEditor) {
            this.options.liveryEditor.undo();
        }
    }
    redo() {
        if (this.options.liveryEditor) {
            this.options.liveryEditor.redo();
        }
    }

    refresh() {
        this.render();
        this.bindEvents();
    }

    show() {
        this.container.classList.remove('hidden');
        this.isVisible = true;
    }

    hide() {
        this.container.classList.add('hidden');
        this.isVisible = false;
    }

    toggle() {
        if (this.isVisible) {
            this.hide();
        } else {
            this.show();
        }
    }
}
