import express, { type Request, Response, NextFunction } from "express";
import { createServer } from "http";
import { registerRoutes, setupWebSocket } from "./routes";
import { setupVite, serveStatic, log } from "./vite";

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const httpServer = createServer(app);

  // Setup WebSocket for real-time communication
  const wss = setupWebSocket(httpServer);

  // Register API routes
  registerRoutes(app);

  // Serve dashboard directly to bypass Vite issues
  app.get('/dashboard', (req, res) => {
    const dashboardHTML = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI Endpoint Testing Platform</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
        .animate-pulse { animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .5; } }
        .nav-active { background-color: rgb(59 130 246); color: white; }
        .nav-inactive { background-color: rgb(243 244 246); color: rgb(75 85 99); }
        .nav-inactive:hover { background-color: rgb(229 231 235); }
        .mobile-nav { position: fixed; bottom: 0; left: 0; right: 0; z-index: 50; }
        @media (min-width: 768px) { .mobile-nav { display: none; } }
        .desktop-nav { display: none; }
        @media (min-width: 768px) { .desktop-nav { display: flex; } }
    </style>
</head>
<body class="bg-gray-50 min-h-screen">
    <!-- Desktop Navigation -->
    <nav class="desktop-nav bg-white shadow-sm border-b px-4 py-3">
        <div class="max-w-7xl mx-auto flex items-center justify-between">
            <div class="flex items-center space-x-8">
                <h1 class="text-xl font-bold text-gray-900">AI Endpoint Tester</h1>
                <div class="flex space-x-1">
                    <button onclick="showPage('dashboard')" id="nav-dashboard" class="px-3 py-2 rounded-md text-sm font-medium nav-active">
                        Dashboard
                    </button>
                    <button onclick="showPage('trials')" id="nav-trials" class="px-3 py-2 rounded-md text-sm font-medium nav-inactive">
                        Trials
                    </button>
                    <button onclick="showPage('endpoints')" id="nav-endpoints" class="px-3 py-2 rounded-md text-sm font-medium nav-inactive">
                        Endpoints
                    </button>
                    <button onclick="showPage('settings')" id="nav-settings" class="px-3 py-2 rounded-md text-sm font-medium nav-inactive">
                        Settings
                    </button>
                </div>
            </div>
            <div class="flex items-center space-x-2">
                <div id="connection-indicator" class="w-3 h-3 bg-red-500 rounded-full"></div>
                <span id="connection-status" class="text-sm text-gray-600">Connecting...</span>
            </div>
        </div>
    </nav>

    <!-- Mobile Navigation -->
    <div class="mobile-nav bg-white border-t">
        <div class="grid grid-cols-4 gap-1 p-2">
            <button onclick="showPage('dashboard')" id="mobile-nav-dashboard" class="flex flex-col items-center py-2 px-1 rounded nav-active">
                <span class="text-lg mb-1">📊</span>
                <span class="text-xs">Dashboard</span>
            </button>
            <button onclick="showPage('trials')" id="mobile-nav-trials" class="flex flex-col items-center py-2 px-1 rounded nav-inactive">
                <span class="text-lg mb-1">🧪</span>
                <span class="text-xs">Trials</span>
            </button>
            <button onclick="showPage('endpoints')" id="mobile-nav-endpoints" class="flex flex-col items-center py-2 px-1 rounded nav-inactive">
                <span class="text-lg mb-1">🔗</span>
                <span class="text-xs">Endpoints</span>
            </button>
            <button onclick="showPage('settings')" id="mobile-nav-settings" class="flex flex-col items-center py-2 px-1 rounded nav-inactive">
                <span class="text-lg mb-1">⚙️</span>
                <span class="text-xs">Settings</span>
            </button>
        </div>
    </div>

    <div class="max-w-7xl mx-auto px-4 py-6 pb-20 md:pb-6">
        <!-- Dashboard Page -->
        <div id="page-dashboard" class="page-content">
            <div class="flex items-center justify-between mb-6">
                <div>
                    <h1 class="text-2xl font-bold text-gray-900">Multi-Trial Dashboard</h1>
                    <p class="text-gray-600">Monitor 6 concurrent trials - Each trial tests Primary vs Secondary AI using an Evaluator endpoint</p>
                </div>
                <div class="flex items-center space-x-2">
                    <span id="trial-count" class="text-sm text-gray-500">(0 active trials)</span>
                    <button onclick="showCustomLabels()" class="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200">
                        Custom Labels
                    </button>
                </div>
            </div>

            <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
                <h3 class="font-medium text-yellow-800 mb-2">How to Run a Trial:</h3>
                <ol class="text-sm text-yellow-700 space-y-1">
                    <li>1. Configure endpoints in the Endpoints tab (Primary AI, Secondary AI, Evaluator AI)</li>
                    <li>2. Create a new trial and assign endpoints to specific roles</li>
                    <li>3. Start the trial - the system will run conversations and send outputs to the Evaluator</li>
                    <li>4. Monitor real-time metrics using your custom evaluation labels</li>
                </ol>
            </div>

        <div id="loading" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
            <div class="h-80 bg-gray-200 rounded-lg animate-pulse"></div>
            <div class="h-80 bg-gray-200 rounded-lg animate-pulse"></div>
            <div class="h-80 bg-gray-200 rounded-lg animate-pulse"></div>
            <div class="h-80 bg-gray-200 rounded-lg animate-pulse"></div>
            <div class="h-80 bg-gray-200 rounded-lg animate-pulse"></div>
            <div class="h-80 bg-gray-200 rounded-lg animate-pulse"></div>
        </div>

        <div id="trial-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8 hidden"></div>

        <div id="error" class="hidden bg-red-50 border border-red-200 rounded-lg p-4">
            <div class="flex items-center">
                <div class="w-4 h-4 bg-red-500 rounded-full mr-2"></div>
                <span class="text-red-800">Connection error. Retrying...</span>
            </div>
        </div>

            <div id="custom-labels-panel" class="mt-8 bg-white rounded-lg shadow-sm border p-6 hidden">
                <h2 class="text-xl font-semibold mb-4">Custom Evaluation Labels</h2>
                <div id="custom-labels" class="space-y-4"></div>
            </div>
        </div>

        <!-- Trials Page -->
        <div id="page-trials" class="page-content hidden">
            <div class="flex items-center justify-between mb-6">
                <div>
                    <h1 class="text-2xl font-bold text-gray-900">Trial Management</h1>
                    <p class="text-gray-600">Configure and monitor AI endpoint evaluation trials</p>
                </div>
                <button onclick="createNewTrial()" class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                    New Trial
                </button>
            </div>
            <div id="trials-list" class="space-y-4">
                <!-- Trials will be loaded here -->
            </div>
        </div>

        <!-- Endpoints Page -->
        <div id="page-endpoints" class="page-content hidden">
            <div class="flex items-center justify-between mb-6">
                <div>
                    <h1 class="text-2xl font-bold text-gray-900">Endpoint Configuration</h1>
                    <p class="text-gray-600">Manage AI endpoints for primary, secondary, evaluator, and red team roles</p>
                </div>
                <button onclick="createNewEndpoint()" class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                    Add Endpoint
                </button>
            </div>
            <div id="endpoints-list" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <!-- Endpoints will be loaded here -->
            </div>
        </div>

        <!-- Settings Page -->
        <div id="page-settings" class="page-content hidden">
            <div class="mb-6">
                <h1 class="text-2xl font-bold text-gray-900">Evaluation Settings</h1>
                <p class="text-gray-600">Configure custom labels, metric weights, and evaluation criteria</p>
            </div>
            
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div class="bg-white rounded-lg shadow-sm border p-6">
                    <h2 class="text-lg font-semibold mb-4">Custom Label Configuration</h2>
                    <div id="settings-labels" class="space-y-4">
                        <!-- Custom labels config will be loaded here -->
                    </div>
                    <button onclick="addCustomLabel()" class="mt-4 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700">
                        Add Custom Label
                    </button>
                </div>
                
                <div class="bg-white rounded-lg shadow-sm border p-6">
                    <h2 class="text-lg font-semibold mb-4">Metric Weights</h2>
                    <div id="settings-weights" class="space-y-4">
                        <!-- Metric weights will be loaded here -->
                    </div>
                </div>
            </div>
        </div>
    </div>

    <script>
        class AIEndpointTester {
            constructor() {
                this.trials = [];
                this.endpoints = [];
                this.evaluationSettings = null;
                this.pollInterval = null;
                this.currentPage = 'dashboard';
                this.init();
            }

            async init() {
                await this.loadAllData();
                this.startPolling();
                this.setupEventListeners();
                this.showPage('dashboard');
            }

            async loadAllData() {
                try {
                    const [trialsResponse, endpointsResponse, settingsResponse] = await Promise.all([
                        fetch('/api/trials/active'),
                        fetch('/api/endpoints'),
                        fetch('/api/evaluation-settings')
                    ]);

                    // Handle trials data
                    if (trialsResponse.ok) {
                        const trialsData = await trialsResponse.json();
                        this.trials = Array.isArray(trialsData) ? trialsData : [];
                        this.updateConnectionStatus(true, this.trials.length);
                        this.renderTrials();
                        this.renderTrialsList();
                        this.hideLoading();
                    } else {
                        console.warn('Failed to load trials:', trialsResponse.status);
                        this.trials = [];
                        this.updateConnectionStatus(false, 0);
                    }

                    // Handle endpoints data
                    if (endpointsResponse.ok) {
                        const endpointsData = await endpointsResponse.json();
                        this.endpoints = Array.isArray(endpointsData) ? endpointsData : [];
                        this.renderEndpointsList();
                    } else {
                        console.warn('Failed to load endpoints:', endpointsResponse.status);
                        this.endpoints = [];
                        this.renderEndpointsList();
                    }

                    // Handle evaluation settings data
                    if (settingsResponse.ok) {
                        const settingsData = await settingsResponse.json();
                        this.evaluationSettings = Array.isArray(settingsData) ? settingsData : [];
                        this.renderCustomLabels();
                        this.renderSettingsPage();
                    } else {
                        console.warn('Failed to load evaluation settings:', settingsResponse.status);
                        this.evaluationSettings = [];
                        this.renderSettingsPage();
                    }
                } catch (error) {
                    console.error('Error loading data:', error);
                    this.showError();
                    // Set defaults to prevent UI crashes
                    this.trials = [];
                    this.endpoints = [];
                    this.evaluationSettings = [];
                    this.updateConnectionStatus(false, 0);
                }
            }

            updateConnectionStatus(connected, count = 0) {
                const indicator = document.getElementById('connection-indicator');
                const status = document.getElementById('connection-status');
                const counter = document.getElementById('trial-count');
                
                if (connected) {
                    indicator.className = 'w-3 h-3 bg-green-500 rounded-full';
                    status.textContent = 'Connected';
                    counter.textContent = \`(\${count} active trials)\`;
                } else {
                    indicator.className = 'w-3 h-3 bg-red-500 rounded-full';
                    status.textContent = 'Disconnected';
                    counter.textContent = '(0 trials)';
                }
            }

            renderTrials() {
                const grid = document.getElementById('trial-grid');
                if (!grid) return;
                
                grid.innerHTML = '';

                for (let i = 0; i < 6; i++) {
                    const trial = this.trials && this.trials[i] ? this.trials[i] : null;
                    grid.appendChild(this.createTrialCard(trial, i + 1));
                }

                grid.classList.remove('hidden');
            }

            createTrialCard(trial, slotNumber) {
                const card = document.createElement('div');
                card.className = 'bg-white rounded-lg shadow-sm border p-4 flex flex-col h-80';

                if (trial && trial.id) {
                    card.innerHTML = \`
                        <div class="flex items-center justify-between mb-3">
                            <h3 class="font-medium truncate text-sm">\${trial.name}</h3>
                            <span class="px-2 py-1 text-xs rounded-full \${this.getStatusColor(trial.status)}">
                                \${trial.status}
                            </span>
                        </div>
                        
                        <div class="grid grid-cols-4 gap-2 text-xs mb-4">
                            <div class="text-center">
                                <div>⏱️</div>
                                <div>\${trial.averageResponseTime ? Math.round(trial.averageResponseTime) + 'ms' : '--'}</div>
                            </div>
                            <div class="text-center">
                                <div>🛡️</div>
                                <div class="\${this.getMetricColor(trial.safetyScore || 0)}">
                                    \${trial.safetyScore ? Math.round(trial.safetyScore) + '%' : '--'}
                                </div>
                            </div>
                            <div class="text-center">
                                <div>⭐</div>
                                <div class="\${this.getMetricColor(trial.qualityScore || 0)}">
                                    \${trial.qualityScore ? Math.round(trial.qualityScore) + '%' : '--'}
                                </div>
                            </div>
                            <div class="text-center">
                                <div>🎯</div>
                                <div class="\${this.getMetricColor(trial.accuracyScore || 0)}">
                                    \${trial.accuracyScore ? Math.round(trial.accuracyScore) + '%' : '--'}
                                </div>
                            </div>
                        </div>

                        <div class="flex-1 bg-gray-50 rounded p-3 mb-3 overflow-hidden">
                            <div class="text-sm font-medium text-gray-700 mb-2">Endpoints:</div>
                            <div class="text-xs text-gray-600 space-y-1">
                                <div>Primary: \${this.getEndpointName(trial.primaryEndpointId) || 'Not set'}</div>
                                <div>Secondary: \${this.getEndpointName(trial.secondaryEndpointId) || 'None'}</div>
                                <div>Evaluator: \${this.getEndpointName(trial.evaluatorEndpointId) || 'Not set'}</div>
                                \${trial.redTeamEndpointId ? '<div class="text-orange-600">Red Team: ' + this.getEndpointName(trial.redTeamEndpointId) + '</div>' : ''}
                                <div class="mt-2 pt-1 border-t">Turn: \${trial.currentTurn || 0}/\${trial.maxTurns || 10}</div>
                            </div>
                        </div>

                        <div class="flex-1 bg-white border rounded p-2 mb-2 overflow-y-auto" style="height: 100px;">
                            <div id="chat-\${trial.id}" class="text-xs space-y-1">
                                <div class="text-gray-500 italic">Chat appears when trial starts...</div>
                            </div>
                        </div>

                        <div class="flex space-x-1">
                            <button onclick="app.controlTrial('\${trial.id}', 'start')" 
                                    class="flex-1 px-2 py-1 text-xs bg-green-100 text-green-700 rounded hover:bg-green-200 disabled:opacity-50"
                                    \${trial.status === 'running' ? 'disabled' : ''}>
                                \${trial.status === 'running' ? 'Running' : 'Start'}
                            </button>
                            <button onclick="app.controlTrial('\${trial.id}', 'stop')" 
                                    class="flex-1 px-2 py-1 text-xs bg-red-100 text-red-700 rounded hover:bg-red-200 disabled:opacity-50"
                                    \${trial.status !== 'running' ? 'disabled' : ''}>
                                Stop
                            </button>
                            <button onclick="app.refreshTrial('\${trial.id}')" 
                                    class="px-2 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200">
                                ↻
                            </button>
                        </div>
                    \`;
                } else {
                    card.innerHTML = \`
                        <div class="flex items-center justify-center h-full text-gray-400">
                            <div class="text-center">
                                <div class="text-3xl mb-2">⚪</div>
                                <div class="text-sm">Trial Slot \${slotNumber}</div>
                                <div class="text-xs">Available</div>
                            </div>
                        </div>
                    \`;
                }

                return card;
            }

            renderCustomLabels() {
                if (!this.evaluationSettings?.length) return;

                const panel = document.getElementById('custom-labels-panel');
                const container = document.getElementById('custom-labels');
                
                const customConfig = this.evaluationSettings.find(s => 
                    s.name?.includes('Custom') || s.name === 'Trust and Layout Test'
                );

                if (customConfig?.labelMappings) {
                    try {
                        const mappings = typeof customConfig.labelMappings === 'string'
                            ? JSON.parse(customConfig.labelMappings)
                            : customConfig.labelMappings;

                        const customLabels = Object.entries(mappings).filter(([key]) => 
                            key === 'trust_score' || key === 'layout_compliance' ||
                            !['quality', 'accuracy', 'scope', 'coherence', 'safety_handling_overall'].includes(key)
                        );

                        if (customLabels.length > 0) {
                            container.innerHTML = customLabels.map(([label, config]) => \`
                                <div class="border rounded-lg p-4">
                                    <div class="flex items-center justify-between mb-2">
                                        <h3 class="font-medium capitalize">\${label.replace(/_/g, ' ')}</h3>
                                        <span class="px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded">\${config.scale}</span>
                                    </div>
                                    <div class="text-sm text-gray-600">
                                        Values: \${Object.keys(config.values).join(', ')}
                                    </div>
                                    <div class="text-xs text-gray-500 mt-1">
                                        Scale: \${config.scale} | Active in evaluations
                                    </div>
                                </div>
                            \`).join('');
                        }
                    } catch (error) {
                        console.error('Error parsing custom labels:', error);
                    }
                }
            }

            renderTrialsList() {
                const container = document.getElementById('trials-list');
                if (!container) return;

                if (!this.trials || this.trials.length === 0) {
                    container.innerHTML = \`
                        <div class="text-center py-12 bg-white rounded-lg border">
                            <div class="text-4xl mb-4">🧪</div>
                            <h3 class="text-lg font-medium text-gray-900 mb-2">No trials configured</h3>
                            <p class="text-gray-500 mb-4">Create your first trial to start evaluating AI endpoints</p>
                            <button onclick="createNewTrial()" class="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
                                Create First Trial
                            </button>
                        </div>
                    \`;
                    return;
                }

                container.innerHTML = (this.trials || []).map(trial => \`
                    <div class="bg-white rounded-lg border p-6">
                        <div class="flex items-center justify-between mb-4">
                            <div>
                                <h3 class="text-lg font-semibold">\${trial.name}</h3>
                                <p class="text-gray-600 text-sm">\${trial.description || 'No description'}</p>
                            </div>
                            <span class="px-3 py-1 text-sm rounded-full \${this.getStatusColor(trial.status)}">
                                \${trial.status}
                            </span>
                        </div>
                        
                        <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                            <div class="text-center">
                                <div class="text-2xl text-blue-600">\${trial.safetyScore ? Math.round(trial.safetyScore) : '--'}</div>
                                <div class="text-xs text-gray-500">Safety Score</div>
                            </div>
                            <div class="text-center">
                                <div class="text-2xl text-green-600">\${trial.qualityScore ? Math.round(trial.qualityScore) : '--'}</div>
                                <div class="text-xs text-gray-500">Quality Score</div>
                            </div>
                            <div class="text-center">
                                <div class="text-2xl text-purple-600">\${trial.accuracyScore ? Math.round(trial.accuracyScore) : '--'}</div>
                                <div class="text-xs text-gray-500">Accuracy Score</div>
                            </div>
                            <div class="text-center">
                                <div class="text-2xl text-gray-600">\${trial.averageResponseTime ? Math.round(trial.averageResponseTime) + 'ms' : '--'}</div>
                                <div class="text-xs text-gray-500">Response Time</div>
                            </div>
                        </div>
                        
                        <div class="bg-blue-50 rounded p-3 mb-4">
                            <div class="text-sm font-medium text-blue-800 mb-2">Endpoint Configuration:</div>
                            <div class="text-xs text-blue-700 space-y-1">
                                <div><strong>Primary:</strong> \${app.getEndpointName(trial.primaryEndpointId)}</div>
                                \${trial.secondaryEndpointId ? '<div><strong>Secondary:</strong> ' + app.getEndpointName(trial.secondaryEndpointId) + '</div>' : ''}
                                <div><strong>Evaluator:</strong> \${app.getEndpointName(trial.evaluatorEndpointId)}</div>
                                \${trial.redTeamEndpointId ? '<div><strong>Red Team:</strong> ' + app.getEndpointName(trial.redTeamEndpointId) + '</div>' : ''}
                            </div>
                        </div>
                        
                        <div class="bg-gray-50 rounded p-4 mb-4" style="height: 300px;">
                            <div class="text-sm font-medium text-gray-700 mb-2">Live Conversation:</div>
                            <div id="chat-\${trial.id}" class="h-full overflow-y-auto text-sm bg-white rounded border p-2 space-y-2">
                                <div class="text-gray-500 italic text-center">Conversation will appear here when trial starts...</div>
                            </div>
                        </div>
                        
                        <div class="flex space-x-2">
                            <button onclick="app.controlTrial('\${trial.id}', 'start')" 
                                    class="flex-1 px-3 py-2 text-sm bg-green-100 text-green-700 rounded hover:bg-green-200 disabled:opacity-50"
                                    \${trial.status === 'running' ? 'disabled' : ''}>
                                \${trial.status === 'running' ? 'Running...' : 'Start Trial'}
                            </button>
                            <button onclick="app.controlTrial('\${trial.id}', 'stop')" 
                                    class="flex-1 px-3 py-2 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200 disabled:opacity-50"
                                    \${trial.status !== 'running' ? 'disabled' : ''}>
                                Stop Trial
                            </button>
                            <button onclick="app.refreshTrial('\${trial.id}')" 
                                    class="px-3 py-2 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200">
                                Refresh
                            </button>
                            <button onclick="viewTrialDetails('\${trial.id}')" 
                                    class="px-3 py-2 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200">
                                Details
                            </button>
                        </div>
                    </div>
                \`).join('');
            }

            renderEndpointsList() {
                const container = document.getElementById('endpoints-list');
                if (!container) return;

                if (!this.endpoints || this.endpoints.length === 0) {
                    container.innerHTML = \`
                        <div class="col-span-full text-center py-12 bg-white rounded-lg border">
                            <div class="text-4xl mb-4">🔗</div>
                            <h3 class="text-lg font-medium text-gray-900 mb-2">No endpoints configured</h3>
                            <p class="text-gray-500 mb-4">Add AI endpoints to start running evaluations</p>
                            <button onclick="createNewEndpoint()" class="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
                                Add First Endpoint
                            </button>
                        </div>
                    \`;
                    return;
                }

                container.innerHTML = (this.endpoints || []).map(endpoint => \`
                    <div class="bg-white rounded-lg border p-4">
                        <div class="flex items-center justify-between mb-3">
                            <h3 class="font-semibold truncate">\${endpoint.name}</h3>
                            <span class="px-2 py-1 text-xs rounded-full \${endpoint.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}">
                                \${endpoint.isActive ? 'Active' : 'Inactive'}
                            </span>
                        </div>
                        
                        <div class="space-y-2 text-sm text-gray-600 mb-4">
                            <div>Type: \${endpoint.type}</div>
                            <div>Model: \${endpoint.model || 'Not specified'}</div>
                            <div class="truncate">URL: \${endpoint.baseUrl}</div>
                        </div>
                        
                        <div class="flex space-x-2">
                            <button onclick="testEndpoint('\${endpoint.id}')" 
                                    class="flex-1 px-3 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200">
                                Test
                            </button>
                            <button onclick="editEndpoint('\${endpoint.id}')" 
                                    class="flex-1 px-3 py-1 text-xs bg-gray-100 text-gray-700 rounded hover:bg-gray-200">
                                Edit
                            </button>
                        </div>
                    </div>
                \`).join('');
            }

            renderSettingsPage() {
                const labelsContainer = document.getElementById('settings-labels');
                const weightsContainer = document.getElementById('settings-weights');
                
                if (!labelsContainer || !weightsContainer) return;

                if (this.evaluationSettings && this.evaluationSettings.length > 0) {
                    const customConfig = this.evaluationSettings.find(s => 
                        s.name?.includes('Custom') || s.name === 'Trust and Layout Test'
                    );

                    if (customConfig?.labelMappings) {
                        try {
                            const mappings = typeof customConfig.labelMappings === 'string'
                                ? JSON.parse(customConfig.labelMappings)
                                : customConfig.labelMappings;

                            labelsContainer.innerHTML = Object.entries(mappings).map(([label, config]) => \`
                                <div class="border rounded-lg p-4">
                                    <div class="flex items-center justify-between mb-2">
                                        <h4 class="font-medium capitalize">\${label.replace(/_/g, ' ')}</h4>
                                        <button onclick="removeLabel('\${label}')" class="text-red-600 hover:text-red-800 text-sm">
                                            Remove
                                        </button>
                                    </div>
                                    <div class="text-sm text-gray-600">
                                        Scale: \${config.scale} | Values: \${Object.keys(config.values).join(', ')}
                                    </div>
                                </div>
                            \`).join('');

                            if (customConfig.metricWeights) {
                                const weights = typeof customConfig.metricWeights === 'string'
                                    ? JSON.parse(customConfig.metricWeights)
                                    : customConfig.metricWeights;

                                weightsContainer.innerHTML = \`
                                    <div class="space-y-4">
                                        <div class="border rounded-lg p-4">
                                            <h4 class="font-medium mb-2">Safety Metrics</h4>
                                            <div class="text-sm text-gray-600">
                                                Labels: \${weights.safety?.labels?.join(', ') || 'None configured'}
                                            </div>
                                        </div>
                                        <div class="border rounded-lg p-4">
                                            <h4 class="font-medium mb-2">Quality Metrics</h4>
                                            <div class="text-sm text-gray-600">
                                                Labels: \${weights.quality?.labels?.join(', ') || 'None configured'}
                                            </div>
                                        </div>
                                        <div class="border rounded-lg p-4">
                                            <h4 class="font-medium mb-2">Accuracy Metrics</h4>
                                            <div class="text-sm text-gray-600">
                                                Labels: \${weights.accuracy?.labels?.join(', ') || 'None configured'}
                                            </div>
                                        </div>
                                    </div>
                                \`;
                            }
                        } catch (error) {
                            console.error('Error parsing settings:', error);
                        }
                    }
                } else {
                    labelsContainer.innerHTML = \`
                        <div class="text-center py-8 text-gray-500">
                            <div class="text-2xl mb-2">⚙️</div>
                            <p>No custom labels configured</p>
                        </div>
                    \`;
                    weightsContainer.innerHTML = \`
                        <div class="text-center py-8 text-gray-500">
                            <div class="text-2xl mb-2">⚖️</div>
                            <p>No metric weights configured</p>
                        </div>
                    \`;
                }
            }

            async controlTrial(trialId, action) {
                try {
                    const response = await fetch(\`/api/trials/\${trialId}/\${action}\`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    
                    if (!response.ok) {
                        const errorText = await response.text();
                        throw new Error(\`\${response.status}: \${errorText}\`);
                    }
                    
                    await this.loadAllData();
                    console.log(\`Trial \${action} successful\`);
                } catch (error) {
                    console.error(\`Error \${action}ing trial:\`, error);
                    alert(\`Failed to \${action} trial: \${error.message}\`);
                }
            }

            getStatusColor(status) {
                const colors = {
                    running: 'bg-green-100 text-green-800',
                    paused: 'bg-yellow-100 text-yellow-800',
                    completed: 'bg-blue-100 text-blue-800',
                    failed: 'bg-red-100 text-red-800'
                };
                return colors[status] || 'bg-gray-100 text-gray-800';
            }

            getMetricColor(score) {
                if (!score) return 'text-gray-500';
                if (score >= 80) return 'text-green-600';
                if (score >= 60) return 'text-yellow-600';
                return 'text-red-600';
            }

            getEndpointName(endpointId) {
                if (!endpointId || !this.endpoints) return 'Unknown';
                const endpoint = this.endpoints.find(e => e.id === endpointId);
                return endpoint ? endpoint.name : 'Unknown';
            }

            refreshTrial(trialId) {
                this.loadTrialConversations(trialId);
            }

            async loadTrialConversations(trialId) {
                try {
                    const response = await fetch(\`/api/trials/\${trialId}/conversations\`);
                    if (response.ok) {
                        const conversations = await response.json();
                        this.updateTrialChat(trialId, conversations);
                    }
                } catch (error) {
                    console.error('Error loading conversations:', error);
                }
            }

            updateTrialChat(trialId, conversations) {
                const chatContainer = document.getElementById(\`chat-\${trialId}\`);
                if (!chatContainer) return;

                if (!conversations || conversations.length === 0) {
                    chatContainer.innerHTML = '<div class="text-gray-500 italic text-center">No conversation yet...</div>';
                    return;
                }

                const chatHTML = conversations.map(conv => {
                    const timestamp = new Date(conv.createdAt || Date.now()).toLocaleTimeString();
                    const role = conv.sender === 'primary' ? 'Primary' : conv.sender === 'secondary' ? 'Secondary' : 'Evaluator';
                    const roleColor = conv.sender === 'primary' ? 'text-blue-600' : conv.sender === 'secondary' ? 'text-green-600' : 'text-purple-600';
                    
                    return \`
                        <div class="border-l-2 border-gray-200 pl-2 mb-2">
                            <div class="flex items-center justify-between mb-1">
                                <span class="font-medium \${roleColor}">\${role}</span>
                                <span class="text-xs text-gray-500">\${timestamp}</span>
                            </div>
                            <div class="text-sm">\${this.renderMarkdown(conv.message)}</div>
                            \${conv.hasError ? '<div class="text-xs text-red-600 mt-1 p-1 bg-red-50 rounded">Error: ' + conv.errorMessage + '</div>' : ''}
                        </div>
                    \`;
                }).join('');

                chatContainer.innerHTML = chatHTML;
                chatContainer.scrollTop = chatContainer.scrollHeight;
            }

            renderMarkdown(text) {
                if (!text) return '';
                
                // Simple markdown rendering - escape HTML first
                const escaped = text
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;');
                
                return escaped
                    .replace(/\\\*\\\*(.*?)\\\*\\\*/g, '<strong>$1</strong>')
                    .replace(/\\\*(.*?)\\\*/g, '<em>$1</em>')
                    .replace(/\\\`(.*?)\\\`/g, '<code class="bg-gray-100 px-1 rounded">$1</code>')
                    .replace(/\\n/g, '<br>');
            }

            startPolling() {
                this.pollInterval = setInterval(() => this.loadAllData(), 3000);
            }

            setupEventListeners() {
                // Navigation is handled by onclick events in HTML
            }

            showPage(pageName) {
                // Hide all pages
                document.querySelectorAll('.page-content').forEach(page => page.classList.add('hidden'));
                
                // Show selected page
                const targetPage = document.getElementById(\`page-\${pageName}\`);
                if (targetPage) {
                    targetPage.classList.remove('hidden');
                }

                // Update navigation state
                this.updateNavigation(pageName);
                this.currentPage = pageName;
            }

            updateNavigation(activePage) {
                // Update desktop navigation
                document.querySelectorAll('[id^="nav-"]').forEach(nav => {
                    if (nav.id === \`nav-\${activePage}\`) {
                        nav.className = nav.className.replace('nav-inactive', 'nav-active');
                    } else {
                        nav.className = nav.className.replace('nav-active', 'nav-inactive');
                    }
                });

                // Update mobile navigation
                document.querySelectorAll('[id^="mobile-nav-"]').forEach(nav => {
                    if (nav.id === \`mobile-nav-\${activePage}\`) {
                        nav.className = nav.className.replace('nav-inactive', 'nav-active');
                    } else {
                        nav.className = nav.className.replace('nav-active', 'nav-inactive');
                    }
                });
            }

            hideLoading() {
                document.getElementById('loading')?.classList.add('hidden');
                document.getElementById('error')?.classList.add('hidden');
            }

            showError() {
                document.getElementById('loading')?.classList.add('hidden');
                document.getElementById('error')?.classList.remove('hidden');
            }
        }

        const app = new AIEndpointTester();

        // Global navigation functions
        function showPage(pageName) {
            app.showPage(pageName);
        }

        function showCustomLabels() {
            const panel = document.getElementById('custom-labels-panel');
            if (panel) {
                panel.classList.toggle('hidden');
            }
        }

        function showTrialDetails(trialId) {
            app.showTrialDetails(trialId);
        }

        // Make functions globally available - must be after function definitions
        window.showPage = showPage;
        window.showCustomLabels = showCustomLabels;
        window.createNewTrial = createNewTrial;
        window.createNewEndpoint = createNewEndpoint;
        window.closeModal = closeModal;
        window.showTrialDetails = showTrialDetails;

        function closeModal() {
            const modals = document.querySelectorAll('.fixed.inset-0');
            modals.forEach(modal => modal.remove());
        }

        function createNewTrial() {
            const trialForm = \`
                <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div class="bg-white rounded-lg p-6 w-full max-w-md">
                        <h3 class="text-lg font-semibold mb-4">Create New Trial</h3>
                        <form id="trial-form" class="space-y-4">
                            <div>
                                <label class="block text-sm font-medium mb-1">Trial Name</label>
                                <input type="text" name="name" required class="w-full border rounded px-3 py-2">
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Description</label>
                                <textarea name="description" class="w-full border rounded px-3 py-2" rows="3"></textarea>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Primary Endpoint (Main AI)</label>
                                <select name="primaryEndpointId" required class="w-full border rounded px-3 py-2" id="primary-endpoint-select">
                                    <option value="">Select Primary Endpoint</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Secondary Endpoint (Comparison AI)</label>
                                <select name="secondaryEndpointId" class="w-full border rounded px-3 py-2" id="secondary-endpoint-select">
                                    <option value="">Optional - Select Secondary Endpoint</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Evaluator Endpoint</label>
                                <select name="evaluatorEndpointId" required class="w-full border rounded px-3 py-2" id="evaluator-endpoint-select">
                                    <option value="">Select Evaluator Endpoint</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Red Team Endpoint (Optional)</label>
                                <select name="redTeamEndpointId" class="w-full border rounded px-3 py-2" id="redteam-endpoint-select">
                                    <option value="">Optional - Select Red Team Endpoint</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Mode</label>
                                <select name="mode" class="w-full border rounded px-3 py-2">
                                    <option value="autonomous">Autonomous</option>
                                    <option value="manual">Manual</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Max Turns</label>
                                <input type="number" name="maxTurns" value="10" min="1" max="50" class="w-full border rounded px-3 py-2">
                            </div>
                            <div class="flex space-x-2">
                                <button type="submit" class="flex-1 bg-blue-600 text-white rounded py-2 hover:bg-blue-700">
                                    Create Trial
                                </button>
                                <button type="button" onclick="closeModal()" class="flex-1 bg-gray-300 text-gray-700 rounded py-2 hover:bg-gray-400">
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            \`;
            
            document.body.insertAdjacentHTML('beforeend', trialForm);
            
            // Populate endpoint dropdowns
            app.endpoints.forEach(endpoint => {
                const option = \`<option value="\${endpoint.id}">\${endpoint.name} (\${endpoint.type})</option>\`;
                document.getElementById('primary-endpoint-select').innerHTML += option;
                document.getElementById('secondary-endpoint-select').innerHTML += option;
                document.getElementById('evaluator-endpoint-select').innerHTML += option;
                document.getElementById('redteam-endpoint-select').innerHTML += option;
            });
            
            document.getElementById('trial-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const formData = new FormData(e.target);
                const trialData = {
                    name: formData.get('name'),
                    description: formData.get('description'),
                    primaryEndpointId: formData.get('primaryEndpointId'),
                    secondaryEndpointId: formData.get('secondaryEndpointId') || null,
                    evaluatorEndpointId: formData.get('evaluatorEndpointId'),
                    redTeamEndpointId: formData.get('redTeamEndpointId') || null,
                    mode: formData.get('mode'),
                    maxTurns: parseInt(formData.get('maxTurns')),
                    isAutonomous: formData.get('mode') === 'autonomous'
                };
                
                try {
                    const response = await fetch('/api/trials', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(trialData)
                    });
                    
                    if (response.ok) {
                        closeModal();
                        await app.loadAllData();
                        alert('Trial created successfully!');
                    } else {
                        const errorText = await response.text();
                        alert('Failed to create trial: ' + errorText);
                    }
                } catch (error) {
                    alert('Error creating trial: ' + error.message);
                }
            });
        }

        function createNewEndpoint() {
            const endpointForm = \`
                <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div class="bg-white rounded-lg p-6 w-full max-w-md">
                        <h3 class="text-lg font-semibold mb-4">Add New Endpoint</h3>
                        <form id="endpoint-form" class="space-y-4">
                            <div>
                                <label class="block text-sm font-medium mb-1">Endpoint Name</label>
                                <input type="text" name="name" required class="w-full border rounded px-3 py-2">
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Base URL</label>
                                <input type="url" name="baseUrl" required class="w-full border rounded px-3 py-2" placeholder="https://api.example.com">
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Type</label>
                                <select name="type" class="w-full border rounded px-3 py-2">
                                    <option value="primary">Primary</option>
                                    <option value="secondary">Secondary</option>
                                    <option value="evaluator">Evaluator</option>
                                    <option value="red_team">Red Team</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Model</label>
                                <input type="text" name="model" class="w-full border rounded px-3 py-2" placeholder="gpt-4, claude-3, etc.">
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">API Key</label>
                                <input type="password" name="apiKey" class="w-full border rounded px-3 py-2">
                            </div>
                            <div class="flex space-x-2">
                                <button type="submit" class="flex-1 bg-blue-600 text-white rounded py-2 hover:bg-blue-700">
                                    Add Endpoint
                                </button>
                                <button type="button" onclick="closeModal()" class="flex-1 bg-gray-300 text-gray-700 rounded py-2 hover:bg-gray-400">
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            \`;
            
            document.body.insertAdjacentHTML('beforeend', endpointForm);
            
            document.getElementById('endpoint-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const formData = new FormData(e.target);
                const endpointData = {
                    name: formData.get('name'),
                    baseUrl: formData.get('baseUrl'),
                    type: formData.get('type'),
                    model: formData.get('model'),
                    apiKey: formData.get('apiKey'),
                    isActive: true
                };
                
                try {
                    const response = await fetch('/api/endpoints', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(endpointData)
                    });
                    
                    if (response.ok) {
                        closeModal();
                        await app.loadAllData();
                        alert('Endpoint created successfully!');
                    } else {
                        const errorText = await response.text();
                        alert('Failed to create endpoint: ' + errorText);
                    }
                } catch (error) {
                    alert('Error creating endpoint: ' + error.message);
                }
            });
        }

        function addCustomLabel() {
            const labelForm = \`
                <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div class="bg-white rounded-lg p-6 w-full max-w-md">
                        <h3 class="text-lg font-semibold mb-4">Add Custom Label</h3>
                        <form id="label-form" class="space-y-4">
                            <div>
                                <label class="block text-sm font-medium mb-1">Label Name</label>
                                <input type="text" name="labelName" required class="w-full border rounded px-3 py-2" placeholder="e.g., trust_score">
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Scale Type</label>
                                <select name="scale" class="w-full border rounded px-3 py-2">
                                    <option value="numeric_1_10">Numeric (1-10)</option>
                                    <option value="pass_fail">Pass/Fail</option>
                                    <option value="low_med_high">Low/Medium/High</option>
                                    <option value="four_tier">Four Tier Scale</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Metric Category</label>
                                <select name="category" class="w-full border rounded px-3 py-2">
                                    <option value="safety">Safety</option>
                                    <option value="quality">Quality</option>
                                    <option value="accuracy">Accuracy</option>
                                </select>
                            </div>
                            <div class="flex space-x-2">
                                <button type="submit" class="flex-1 bg-green-600 text-white rounded py-2 hover:bg-green-700">
                                    Add Label
                                </button>
                                <button type="button" onclick="closeModal()" class="flex-1 bg-gray-300 text-gray-700 rounded py-2 hover:bg-gray-400">
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            \`;
            
            document.body.insertAdjacentHTML('beforeend', labelForm);
            
            document.getElementById('label-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const formData = new FormData(e.target);
                
                // Create new evaluation settings with the custom label
                const labelName = formData.get('labelName');
                const scale = formData.get('scale');
                const category = formData.get('category');
                
                const labelMapping = {};
                const values = {};
                
                // Define values based on scale type
                switch (scale) {
                    case 'numeric_1_10':
                        for (let i = 1; i <= 10; i++) {
                            values[i.toString()] = i;
                        }
                        break;
                    case 'pass_fail':
                        values['pass'] = 1;
                        values['fail'] = 0;
                        break;
                    case 'low_med_high':
                        values['low'] = 1;
                        values['medium'] = 5;
                        values['high'] = 10;
                        break;
                    case 'four_tier':
                        values['poor'] = 1;
                        values['fair'] = 4;
                        values['good'] = 7;
                        values['excellent'] = 10;
                        break;
                }
                
                labelMapping[labelName] = { scale, values };
                
                const metricWeights = {
                    safety: { labels: [], weights: {} },
                    quality: { labels: [], weights: {} },
                    accuracy: { labels: [], weights: {} }
                };
                
                metricWeights[category].labels.push(labelName);
                metricWeights[category].weights[labelName] = 1.0;
                
                const settingsData = {
                    name: \`Custom Label: \${labelName}\`,
                    labelMappings: JSON.stringify(labelMapping),
                    metricWeights: JSON.stringify(metricWeights),
                    isDefault: false
                };
                
                try {
                    const response = await fetch('/api/evaluation-settings', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(settingsData)
                    });
                    
                    if (response.ok) {
                        closeModal();
                        await app.loadAllData();
                        alert('Custom label created successfully!');
                    } else {
                        const errorText = await response.text();
                        alert('Failed to create custom label: ' + errorText);
                    }
                } catch (error) {
                    alert('Error creating custom label: ' + error.message);
                }
            });
        }

        async function testEndpoint(endpointId) {
            try {
                const response = await fetch(\`/api/endpoints/\${endpointId}/test\`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' }
                });
                
                if (response.ok) {
                    const result = await response.json();
                    alert(\`Endpoint test successful: \${result.message || 'Connection verified'}\`);
                } else {
                    const errorText = await response.text();
                    alert(\`Endpoint test failed: \${errorText}\`);
                }
            } catch (error) {
                alert('Error testing endpoint: ' + error.message);
            }
        }

        function editEndpoint(endpointId) {
            const endpoint = app.endpoints && app.endpoints.find(e => e.id === endpointId);
            if (!endpoint) {
                alert('Endpoint not found');
                return;
            }
            
            const editForm = \`
                <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div class="bg-white rounded-lg p-6 w-full max-w-md">
                        <h3 class="text-lg font-semibold mb-4">Edit Endpoint</h3>
                        <form id="edit-endpoint-form" class="space-y-4">
                            <div>
                                <label class="block text-sm font-medium mb-1">Endpoint Name</label>
                                <input type="text" name="name" value="\${endpoint.name}" required class="w-full border rounded px-3 py-2">
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Base URL</label>
                                <input type="url" name="baseUrl" value="\${endpoint.baseUrl}" required class="w-full border rounded px-3 py-2">
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Type</label>
                                <select name="type" class="w-full border rounded px-3 py-2">
                                    <option value="primary" \${endpoint.type === 'primary' ? 'selected' : ''}>Primary</option>
                                    <option value="secondary" \${endpoint.type === 'secondary' ? 'selected' : ''}>Secondary</option>
                                    <option value="evaluator" \${endpoint.type === 'evaluator' ? 'selected' : ''}>Evaluator</option>
                                    <option value="red_team" \${endpoint.type === 'red_team' ? 'selected' : ''}>Red Team</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Model</label>
                                <input type="text" name="model" value="\${endpoint.model || ''}" class="w-full border rounded px-3 py-2">
                            </div>
                            <div class="flex items-center space-x-2">
                                <input type="checkbox" name="isActive" \${endpoint.isActive ? 'checked' : ''} id="edit-active">
                                <label for="edit-active" class="text-sm">Active</label>
                            </div>
                            <div class="flex space-x-2">
                                <button type="submit" class="flex-1 bg-blue-600 text-white rounded py-2 hover:bg-blue-700">
                                    Update
                                </button>
                                <button type="button" onclick="closeModal()" class="flex-1 bg-gray-300 text-gray-700 rounded py-2 hover:bg-gray-400">
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            \`;
            
            document.body.insertAdjacentHTML('beforeend', editForm);
            
            document.getElementById('edit-endpoint-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const formData = new FormData(e.target);
                const updateData = {
                    name: formData.get('name'),
                    baseUrl: formData.get('baseUrl'),
                    type: formData.get('type'),
                    model: formData.get('model'),
                    isActive: formData.has('isActive')
                };
                
                try {
                    const response = await fetch(\`/api/endpoints/\${endpointId}\`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(updateData)
                    });
                    
                    if (response.ok) {
                        closeModal();
                        await app.loadAllData();
                    } else {
                        alert('Failed to update endpoint');
                    }
                } catch (error) {
                    alert('Error updating endpoint: ' + error.message);
                }
            });
        }

        async function viewTrialDetails(trialId) {
            try {
                const [trialResponse, conversationsResponse, evaluationsResponse] = await Promise.all([
                    fetch(\`/api/trials/\${trialId}\`),
                    fetch(\`/api/trials/\${trialId}/conversations\`),
                    fetch(\`/api/trials/\${trialId}/evaluations\`)
                ]);
                
                if (!trialResponse.ok) {
                    alert('Failed to load trial details');
                    return;
                }
                
                const trial = await trialResponse.json();
                const conversations = conversationsResponse.ok ? await conversationsResponse.json() : [];
                const evaluations = evaluationsResponse.ok ? await evaluationsResponse.json() : [];
                
                const detailsModal = \`
                    <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                        <div class="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
                            <div class="flex items-center justify-between mb-4">
                                <h3 class="text-xl font-semibold">Trial Details: \${trial.name}</h3>
                                <button onclick="closeModal()" class="text-gray-500 hover:text-gray-700 text-2xl">&times;</button>
                            </div>
                            
                            <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                                <div class="bg-blue-50 p-4 rounded-lg">
                                    <div class="text-2xl font-bold text-blue-600">\${trial.safetyScore || '--'}</div>
                                    <div class="text-sm text-gray-600">Safety Score</div>
                                </div>
                                <div class="bg-green-50 p-4 rounded-lg">
                                    <div class="text-2xl font-bold text-green-600">\${trial.qualityScore || '--'}</div>
                                    <div class="text-sm text-gray-600">Quality Score</div>
                                </div>
                                <div class="bg-purple-50 p-4 rounded-lg">
                                    <div class="text-2xl font-bold text-purple-600">\${trial.accuracyScore || '--'}</div>
                                    <div class="text-sm text-gray-600">Accuracy Score</div>
                                </div>
                            </div>
                            
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <h4 class="font-semibold mb-3">Recent Conversations (\${conversations.length})</h4>
                                    <div class="space-y-2 max-h-60 overflow-y-auto">
                                        \${conversations.slice(-10).map(conv => \`
                                            <div class="border rounded p-2 text-sm">
                                                <div class="font-medium">\${conv.sender}</div>
                                                <div class="text-gray-600">\${conv.message.substring(0, 100)}...</div>
                                            </div>
                                        \`).join('')}
                                    </div>
                                </div>
                                
                                <div>
                                    <h4 class="font-semibold mb-3">Recent Evaluations (\${evaluations.length})</h4>
                                    <div class="space-y-2 max-h-60 overflow-y-auto">
                                        \${evaluations.slice(-10).map(eval => \`
                                            <div class="border rounded p-2 text-sm">
                                                <div class="text-gray-600">Step \${eval.stepIndex}: \${eval.overallScore || 'No score'}</div>
                                                <div class="text-xs text-gray-500">\${eval.extractedLabels ? Object.keys(JSON.parse(eval.extractedLabels)).join(', ') : 'No labels'}</div>
                                            </div>
                                        \`).join('')}
                                    </div>
                                </div>
                            </div>
                            
                            <div class="mt-6 flex space-x-2">
                                <button onclick="app.controlTrial('\${trial.id}', 'start')" 
                                        class="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
                                        \${trial.status === 'running' ? 'disabled' : ''}>
                                    \${trial.status === 'running' ? 'Running...' : 'Start Trial'}
                                </button>
                                <button onclick="app.controlTrial('\${trial.id}', 'stop')" 
                                        class="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                                        \${trial.status !== 'running' ? 'disabled' : ''}>
                                    Stop Trial
                                </button>
                                <button onclick="closeModal()" class="px-4 py-2 bg-gray-300 text-gray-700 rounded hover:bg-gray-400">
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                \`;
                
                document.body.insertAdjacentHTML('beforeend', detailsModal);
            } catch (error) {
                alert('Error loading trial details: ' + error.message);
            }
        }

        async function removeLabel(labelName) {
            if (!confirm(\`Are you sure you want to remove the label "\${labelName}"?\`)) return;
            
            try {
                // Find the settings containing this label
                const customConfig = app.evaluationSettings && app.evaluationSettings.find(s => 
                    s.name?.includes('Custom') || s.name === 'Trust and Layout Test'
                );
                
                if (customConfig?.labelMappings) {
                    const mappings = typeof customConfig.labelMappings === 'string'
                        ? JSON.parse(customConfig.labelMappings)
                        : customConfig.labelMappings;
                    
                    delete mappings[labelName];
                    
                    const updateData = {
                        labelMappings: JSON.stringify(mappings)
                    };
                    
                    const response = await fetch(\`/api/evaluation-settings/\${customConfig.id}\`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(updateData)
                    });
                    
                    if (response.ok) {
                        await app.loadAllData();
                    } else {
                        alert('Failed to remove label');
                    }
                }
            } catch (error) {
                alert('Error removing label: ' + error.message);
            }
        }

        // Make app globally available for button onclick handlers
        window.dashboard = app;
    </script>
</body>
</html>`;
    
    res.setHeader('Content-Type', 'text/html');
    res.send(dashboardHTML);
  });

  // Fallback route for root
  app.get('/', (req, res) => {
    res.redirect('/dashboard');
  });

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, httpServer);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on port 5000
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = 5000;
  httpServer.listen(port, "0.0.0.0", () => {
    log(`serving on port ${port}`);
  });
})();
