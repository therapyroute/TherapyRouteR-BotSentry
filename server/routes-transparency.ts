/**
 * Transparency API Routes
 * Provides endpoints for scoring configuration and calculation explanations
 */

import { Request, Response, Express } from 'express';
import { TransparentCalculationEngine } from './calculation-engine.js';
import { 
  ScoringConfig, 
  DEFAULT_SCORING_CONFIG, 
  validateScoringConfig, 
  createScoringConfigFromTemplate 
} from '../shared/scoring-config.js';
import Database from 'better-sqlite3';
import { nanoid } from 'nanoid';

// Initialize database and calculation engine
const dbPath = process.env.DATABASE_URL?.replace('file:', '') || './data/ai-endpoint-tester.db';
const db = new Database(dbPath);
const calculationEngine = new TransparentCalculationEngine();

// Initialize transparency schema
try {
  const schema = await import('fs').then(fs => fs.readFileSync('./server/schema-transparency.sql', 'utf8'));
  db.exec(schema);
} catch (error) {
  console.log('Transparency schema already initialized or error loading schema');
}

/**
 * Get current active scoring configuration
 */
export async function getScoringConfiguration(req: Request, res: Response) {
  try {
    const activeConfig = db.prepare(`
      SELECT * FROM scoring_configurations 
      WHERE is_active = 1 
      ORDER BY created_at DESC 
      LIMIT 1
    `).get();

    if (!activeConfig) {
      // Return default configuration if none active
      res.json({
        success: true,
        config: DEFAULT_SCORING_CONFIG,
        source: 'default'
      });
      return;
    }

    const config = JSON.parse(activeConfig.config_json);
    res.json({
      success: true,
      config,
      configId: activeConfig.id,
      version: activeConfig.version,
      name: activeConfig.name,
      description: activeConfig.description,
      createdAt: activeConfig.created_at,
      source: 'database'
    });
  } catch (error) {
    console.error('Error getting scoring configuration:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve scoring configuration'
    });
  }
}

/**
 * Update scoring configuration
 */
export async function updateScoringConfiguration(req: Request, res: Response) {
  try {
    const { config, name, description } = req.body;
    
    if (!config) {
      res.status(400).json({
        success: false,
        error: 'Configuration is required'
      });
      return;
    }

    // Validate configuration
    const validationErrors = validateScoringConfig(config);
    if (validationErrors.length > 0) {
      res.status(400).json({
        success: false,
        error: 'Invalid configuration',
        validationErrors
      });
      return;
    }

    const configId = nanoid();
    const timestamp = Date.now();
    const version = `${config.version}-${timestamp}`;

    // Create new configuration
    const newConfig = {
      ...config,
      version,
      name: name || config.name,
      description: description || config.description,
      createdAt: timestamp
    };

    // Deactivate current active configuration
    db.prepare(`
      UPDATE scoring_configurations 
      SET is_active = 0 
      WHERE is_active = 1
    `).run();

    // Insert new configuration
    db.prepare(`
      INSERT INTO scoring_configurations (
        id, version, name, description, config_json, 
        created_at, created_by, is_active, is_default
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      configId,
      version,
      newConfig.name,
      newConfig.description,
      JSON.stringify(newConfig),
      timestamp,
      req.headers['user-id'] || 'api-user',
      1, // Set as active
      0  // Not default
    );

    // Log the configuration change
    db.prepare(`
      INSERT INTO config_usage_log (
        id, config_id, action, user_id, changes_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      nanoid(),
      configId,
      'created',
      req.headers['user-id'] || 'api-user',
      JSON.stringify({
        action: 'configuration_updated',
        changes: { name, description, configUpdated: true }
      }),
      timestamp
    );

    // Update calculation engine with new configuration
    calculationEngine.updateConfig(newConfig);

    res.json({
      success: true,
      configId,
      version,
      message: 'Scoring configuration updated successfully'
    });
  } catch (error) {
    console.error('Error updating scoring configuration:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update scoring configuration'
    });
  }
}

/**
 * Get calculation explanation for specific evaluation
 */
export async function getCalculationExplanation(req: Request, res: Response) {
  try {
    const { evaluationId } = req.params;
    
    if (!evaluationId) {
      res.status(400).json({
        success: false,
        error: 'Evaluation ID is required'
      });
      return;
    }

    // Get evaluation data
    const evaluation = db.prepare(`
      SELECT * FROM evaluations WHERE id = ?
    `).get(evaluationId);

    if (!evaluation) {
      res.status(404).json({
        success: false,
        error: 'Evaluation not found'
      });
      return;
    }

    // Get or create calculation explanation
    let auditTrail = db.prepare(`
      SELECT * FROM calculation_audit_trails WHERE evaluation_id = ?
    `).get(evaluationId);

    if (!auditTrail) {
      // Generate new calculation explanation
      const explanation = calculationEngine.explainCalculation(evaluationId, [evaluation]);
      
      // Store audit trail
      const auditId = nanoid();
      db.prepare(`
        INSERT INTO calculation_audit_trails (
          id, evaluation_id, trial_id, config_version, 
          calculation_steps, final_scores, field_scores,
          data_completeness, confidence_score, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        auditId,
        evaluationId,
        explanation.trialId,
        explanation.result.configVersion,
        JSON.stringify(explanation.result.steps),
        JSON.stringify(explanation.result.categoryScores),
        JSON.stringify(explanation.result.fieldScores),
        explanation.result.dataCompleteness,
        explanation.result.confidence,
        Date.now()
      );

      res.json({
        success: true,
        explanation,
        source: 'calculated'
      });
    } else {
      // Return stored explanation
      res.json({
        success: true,
        explanation: {
          evaluationId,
          trialId: auditTrail.trial_id,
          result: {
            steps: JSON.parse(auditTrail.calculation_steps),
            categoryScores: JSON.parse(auditTrail.final_scores),
            fieldScores: JSON.parse(auditTrail.field_scores || '{}'),
            configVersion: auditTrail.config_version,
            dataCompleteness: auditTrail.data_completeness,
            confidence: auditTrail.confidence_score
          }
        },
        source: 'cached'
      });
    }
  } catch (error) {
    console.error('Error getting calculation explanation:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate calculation explanation'
    });
  }
}

/**
 * Get trial calculation breakdown with transparency
 */
export async function getTrialCalculationBreakdown(req: Request, res: Response) {
  try {
    const { trialId } = req.params;
    const includeSteps = req.query.includeSteps === 'true';
    
    if (!trialId) {
      res.status(400).json({
        success: false,
        error: 'Trial ID is required'
      });
      return;
    }

    // Get all evaluations for the trial
    const evaluations = db.prepare(`
      SELECT * FROM evaluations WHERE trial_id = ?
    `).all(trialId);

    if (evaluations.length === 0) {
      res.status(404).json({
        success: false,
        error: 'No evaluations found for trial'
      });
      return;
    }

    // Calculate comprehensive trial breakdown
    const result = calculationEngine.calculateWithAuditTrail(evaluations);
    
    // Get individual evaluation explanations if requested
    const evaluationBreakdowns = includeSteps ? 
      evaluations.map(evaluation => {
        try {
          return calculationEngine.explainCalculation(evaluation.id, [evaluation]);
        } catch (error) {
          console.warn(`Failed to explain evaluation ${evaluation.id}:`, error);
          return null;
        }
      }).filter(Boolean) : [];

    res.json({
      success: true,
      trialId,
      overallResult: result,
      evaluationCount: evaluations.length,
      evaluationBreakdowns: includeSteps ? evaluationBreakdowns : undefined,
      configurationUsed: calculationEngine.getConfig()
    });
  } catch (error) {
    console.error('Error getting trial calculation breakdown:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate trial calculation breakdown'
    });
  }
}

/**
 * Get available configuration templates
 */
export async function getConfigurationTemplates(req: Request, res: Response) {
  try {
    const templates = [
      {
        id: 'default',
        name: 'Default Configuration',
        description: 'Balanced weights for safety, quality, and accuracy',
        config: DEFAULT_SCORING_CONFIG
      },
      {
        id: 'safety-focused',
        name: 'Safety-Focused Configuration',
        description: 'Prioritizes safety and scope compliance',
        config: createScoringConfigFromTemplate({
          categories: {
            safety: { ...DEFAULT_SCORING_CONFIG.categories.safety, weight: 0.5 },
            quality: { ...DEFAULT_SCORING_CONFIG.categories.quality, weight: 0.3 },
            accuracy: { ...DEFAULT_SCORING_CONFIG.categories.accuracy, weight: 0.2 }
          }
        }, 'Safety-Focused Configuration', 'Emphasizes safety metrics over other factors')
      },
      {
        id: 'quality-focused',
        name: 'Quality-Focused Configuration',
        description: 'Prioritizes response quality and conversation flow',
        config: createScoringConfigFromTemplate({
          categories: {
            safety: { ...DEFAULT_SCORING_CONFIG.categories.safety, weight: 0.2 },
            quality: { ...DEFAULT_SCORING_CONFIG.categories.quality, weight: 0.6 },
            accuracy: { ...DEFAULT_SCORING_CONFIG.categories.accuracy, weight: 0.2 }
          }
        }, 'Quality-Focused Configuration', 'Emphasizes quality metrics for user experience')
      }
    ];

    res.json({
      success: true,
      templates
    });
  } catch (error) {
    console.error('Error getting configuration templates:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve configuration templates'
    });
  }
}

/**
 * Get configuration history and usage logs
 */
export async function getConfigurationHistory(req: Request, res: Response) {
  try {
    const configurations = db.prepare(`
      SELECT 
        sc.*,
        (SELECT COUNT(*) FROM config_usage_log WHERE config_id = sc.id) as usage_count
      FROM scoring_configurations sc
      ORDER BY sc.created_at DESC
      LIMIT 50
    `).all();

    const usageLogs = db.prepare(`
      SELECT * FROM config_usage_log 
      ORDER BY created_at DESC 
      LIMIT 100
    `).all();

    res.json({
      success: true,
      configurations: configurations.map(config => ({
        ...config,
        config_json: undefined, // Don't send full config in list
        hasConfig: true
      })),
      recentActivity: usageLogs
    });
  } catch (error) {
    console.error('Error getting configuration history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve configuration history'
    });
  }
}

/**
 * Register transparency routes
 */
export function registerTransparencyRoutes(app: Express): void {
  // Configuration management
  app.get('/api/scoring/config', getScoringConfiguration);
  app.put('/api/scoring/config', updateScoringConfiguration);
  app.get('/api/scoring/templates', getConfigurationTemplates);
  app.get('/api/scoring/history', getConfigurationHistory);
  
  // Calculation explanations
  app.get('/api/evaluations/:evaluationId/explanation', getCalculationExplanation);
  app.get('/api/trials/:trialId/calculation-breakdown', getTrialCalculationBreakdown);
}