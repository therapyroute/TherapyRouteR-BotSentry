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
    <title>Multi-Trial Dashboard</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
        .animate-pulse { animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .5; } }
    </style>
</head>
<body class="bg-gray-50 min-h-screen">
    <div class="max-w-7xl mx-auto px-4 py-6">
        <div class="flex items-center justify-between mb-6">
            <div>
                <h1 class="text-2xl font-bold text-gray-900">Multi-Trial Dashboard</h1>
                <p class="text-gray-600">Custom label evaluation system operational</p>
            </div>
            <div class="flex items-center space-x-2">
                <div id="connection-indicator" class="w-3 h-3 bg-red-500 rounded-full"></div>
                <span id="connection-status" class="text-sm text-gray-600">Connecting...</span>
                <span id="trial-count" class="text-xs text-gray-500">(0 active trials)</span>
                <button id="settings-toggle" class="ml-4 px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200">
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

        <div id="settings-panel" class="mt-8 bg-white rounded-lg shadow-sm border p-6 hidden">
            <h2 class="text-xl font-semibold mb-4">Custom Evaluation Labels</h2>
            <div id="custom-labels" class="space-y-4"></div>
        </div>
    </div>

    <script>
        class MultiTrialDashboard {
            constructor() {
                this.trials = [];
                this.evaluationSettings = null;
                this.pollInterval = null;
                this.init();
            }

            async init() {
                await this.loadData();
                this.startPolling();
                this.setupEventListeners();
            }

            async loadData() {
                try {
                    const [trialsResponse, settingsResponse] = await Promise.all([
                        fetch('/api/trials/active'),
                        fetch('/api/evaluation-settings')
                    ]);

                    if (trialsResponse.ok) {
                        this.trials = await trialsResponse.json();
                        this.updateConnectionStatus(true, this.trials.length);
                        this.renderTrials();
                        this.hideLoading();
                    }

                    if (settingsResponse.ok) {
                        this.evaluationSettings = await settingsResponse.json();
                        this.renderCustomLabels();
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

                const panel = document.getElementById('settings-panel');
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
                            
                            panel.classList.remove('hidden');
                        }
                    } catch (error) {
                        console.error('Error parsing custom labels:', error);
                    }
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
                this.pollInterval = setInterval(() => this.loadData(), 3000);
            }

            setupEventListeners() {
                document.getElementById('settings-toggle')?.addEventListener('click', () => {
                    document.getElementById('settings-panel')?.classList.toggle('hidden');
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

        const dashboard = new MultiTrialDashboard();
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
