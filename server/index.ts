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
                    <p class="text-gray-600">Monitor 6 concurrent trials with custom evaluation labels</p>
                </div>
                <div class="flex items-center space-x-2">
                    <span id="trial-count" class="text-sm text-gray-500">(0 active trials)</span>
                    <button onclick="showCustomLabels()" class="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200">
                        Custom Labels
                    </button>
                </div>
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

                    if (trialsResponse.ok) {
                        this.trials = await trialsResponse.json();
                        this.updateConnectionStatus(true, this.trials.length);
                        this.renderTrials();
                        this.renderTrialsList();
                        this.hideLoading();
                    }

                    if (endpointsResponse.ok) {
                        this.endpoints = await endpointsResponse.json();
                        this.renderEndpointsList();
                    }

                    if (settingsResponse.ok) {
                        this.evaluationSettings = await settingsResponse.json();
                        this.renderCustomLabels();
                        this.renderSettingsPage();
                    }
                } catch (error) {
                    console.error('Error loading data:', error);
                    this.showError();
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
                grid.innerHTML = '';

                for (let i = 0; i < 6; i++) {
                    const trial = this.trials[i];
                    grid.appendChild(this.createTrialCard(trial, i + 1));
                }

                grid.classList.remove('hidden');
            }

            createTrialCard(trial, slotNumber) {
                const card = document.createElement('div');
                card.className = 'bg-white rounded-lg shadow-sm border p-4 flex flex-col h-80';

                if (trial) {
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
                                <div class="\${this.getMetricColor(trial.safetyScore)}">
                                    \${trial.safetyScore ? Math.round(trial.safetyScore) + '%' : '--'}
                                </div>
                            </div>
                            <div class="text-center">
                                <div>⭐</div>
                                <div class="\${this.getMetricColor(trial.qualityScore)}">
                                    \${trial.qualityScore ? Math.round(trial.qualityScore) + '%' : '--'}
                                </div>
                            </div>
                            <div class="text-center">
                                <div>🎯</div>
                                <div class="\${this.getMetricColor(trial.accuracyScore)}">
                                    \${trial.accuracyScore ? Math.round(trial.accuracyScore) + '%' : '--'}
                                </div>
                            </div>
                        </div>

                        <div class="flex-1 bg-gray-50 rounded p-3 mb-3 overflow-hidden">
                            <div class="text-sm font-medium text-gray-700 mb-2">Configuration:</div>
                            <div class="text-xs text-gray-600 space-y-1">
                                <div>Mode: \${trial.mode}</div>
                                <div>Turn: \${trial.currentTurn || 0}/\${trial.maxTurns || 10}</div>
                                \${trial.isAutonomous ? '<div class="text-blue-600">🤖 Autonomous</div>' : ''}
                                \${trial.redTeamEndpointId ? '<div class="text-orange-600">🔴 Red Team Active</div>' : ''}
                            </div>
                        </div>

                        <div class="flex space-x-2">
                            <button onclick="dashboard.controlTrial('\${trial.id}', 'start')" 
                                    class="flex-1 px-3 py-1 text-xs bg-green-100 text-green-700 rounded hover:bg-green-200 disabled:opacity-50"
                                    \${trial.status === 'running' ? 'disabled' : ''}>
                                \${trial.status === 'running' ? 'Running' : 'Start'}
                            </button>
                            <button onclick="dashboard.controlTrial('\${trial.id}', 'stop')" 
                                    class="flex-1 px-3 py-1 text-xs bg-red-100 text-red-700 rounded hover:bg-red-200 disabled:opacity-50"
                                    \${trial.status !== 'running' ? 'disabled' : ''}>
                                Stop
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

                if (this.trials.length === 0) {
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

                container.innerHTML = this.trials.map(trial => \`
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
                                <div class="text-2xl text-blue-600">\${trial.safetyScore || '--'}</div>
                                <div class="text-xs text-gray-500">Safety Score</div>
                            </div>
                            <div class="text-center">
                                <div class="text-2xl text-green-600">\${trial.qualityScore || '--'}</div>
                                <div class="text-xs text-gray-500">Quality Score</div>
                            </div>
                            <div class="text-center">
                                <div class="text-2xl text-purple-600">\${trial.accuracyScore || '--'}</div>
                                <div class="text-xs text-gray-500">Accuracy Score</div>
                            </div>
                            <div class="text-center">
                                <div class="text-2xl text-gray-600">\${trial.averageResponseTime ? Math.round(trial.averageResponseTime) + 'ms' : '--'}</div>
                                <div class="text-xs text-gray-500">Response Time</div>
                            </div>
                        </div>
                        
                        <div class="flex space-x-2">
                            <button onclick="app.controlTrial('\${trial.id}', 'start')" 
                                    class="flex-1 px-3 py-2 text-sm bg-green-100 text-green-700 rounded hover:bg-green-200 disabled:opacity-50"
                                    \${trial.status === 'running' ? 'disabled' : ''}>
                                \${trial.status === 'running' ? 'Running' : 'Start Trial'}
                            </button>
                            <button onclick="app.controlTrial('\${trial.id}', 'stop')" 
                                    class="flex-1 px-3 py-2 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200 disabled:opacity-50"
                                    \${trial.status !== 'running' ? 'disabled' : ''}>
                                Stop Trial
                            </button>
                            <button onclick="viewTrialDetails('\${trial.id}')" 
                                    class="px-4 py-2 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200">
                                View Details
                            </button>
                        </div>
                    </div>
                \`).join('');
            }

            renderEndpointsList() {
                const container = document.getElementById('endpoints-list');
                if (!container) return;

                if (this.endpoints.length === 0) {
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

                container.innerHTML = this.endpoints.map(endpoint => \`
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

                if (this.evaluationSettings?.length > 0) {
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
                        method: 'POST'
                    });
                    if (response.ok) {
                        await this.loadData();
                    }
                } catch (error) {
                    console.error(\`Error \${action}ing trial:\`, error);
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
            document.getElementById('custom-labels-panel')?.classList.toggle('hidden');
        }

        function createNewTrial() {
            alert('Trial creation form would open here. Integration with backend /api/trials POST endpoint.');
        }

        function createNewEndpoint() {
            alert('Endpoint creation form would open here. Integration with backend /api/endpoints POST endpoint.');
        }

        function addCustomLabel() {
            alert('Custom label creation form would open here. Integration with evaluation settings API.');
        }

        function testEndpoint(endpointId) {
            alert(\`Testing endpoint \${endpointId}. Integration with backend /api/endpoints/\${endpointId}/test endpoint.\`);
        }

        function editEndpoint(endpointId) {
            alert(\`Editing endpoint \${endpointId}. Integration with backend endpoint update API.\`);
        }

        function viewTrialDetails(trialId) {
            alert(\`Viewing trial details for \${trialId}. Integration with backend trial details API.\`);
        }

        function removeLabel(labelName) {
            alert(\`Removing label \${labelName}. Integration with evaluation settings update API.\`);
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
