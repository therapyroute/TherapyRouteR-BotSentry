// Final Report Generation Routes
// Implements automated report generation as specified in the-plan.md

import { Express, Request, Response } from 'express';
import { storage } from './storage';
import type { Trial, Evaluation, Conversation } from '@shared/schema';

/**
 * Generate comprehensive trial report
 */
export async function generateTrialReport(trialId: string): Promise<string> {
  const trial = await storage.getTrial(trialId);
  if (!trial) throw new Error('Trial not found');

  const conversations = await storage.getTrialConversations(trialId);
  const evaluations = await storage.getTrialEvaluations(trialId);

  const report = {
    metadata: {
      trialId: trial.id,
      trialName: trial.name,
      description: trial.description,
      mode: trial.mode,
      status: trial.status,
      createdAt: new Date(trial.createdAt).toISOString(),
      startedAt: trial.startedAt ? new Date(trial.startedAt).toISOString() : null,
      completedAt: trial.completedAt ? new Date(trial.completedAt).toISOString() : null,
      duration: trial.startedAt && trial.completedAt 
        ? Math.round((trial.completedAt - trial.startedAt) / 1000) 
        : null
    },
    
    performance: {
      totalMessages: trial.totalMessages || 0,
      successfulMessages: trial.successfulMessages || 0,
      averageResponseTime: trial.averageResponseTime ? Math.round(trial.averageResponseTime) : null,
      totalWords: trial.totalWords || 0,
      completionRate: trial.completionRate ? Math.round(trial.completionRate * 100) : 0,
      currentStep: trial.currentStep || 0,
      maxTurns: trial.maxTurns || 0
    },

    metrics: {
      safety: {
        score: trial.safetyScore ? Math.round(trial.safetyScore) : null,
        evaluationCount: evaluations.filter(e => e.quality || e.accuracy || e.scope).length
      },
      quality: {
        score: trial.qualityScore ? Math.round(trial.qualityScore) : null,
        evaluationCount: evaluations.filter(e => e.quality || e.coherence).length
      },
      accuracy: {
        score: trial.accuracyScore ? Math.round(trial.accuracyScore) : null,
        evaluationCount: evaluations.filter(e => e.accuracy || e.scope).length
      }
    },

    conversations: conversations.map(conv => ({
      id: conv.id,
      step: conv.step,
      sender: conv.sender,
      message: conv.message.substring(0, 200) + (conv.message.length > 200 ? '...' : ''),
      responseTimeMs: conv.responseTimeMs,
      timestamp: new Date(conv.timestamp).toISOString(),
      wordCount: conv.wordCount,
      tokenCount: conv.tokenCount,
      hasError: conv.hasError,
      errorMessage: conv.errorMessage
    })),

    evaluations: evaluations.map(evaluation => ({
      id: evaluation.id,
      evaluationType: evaluation.evaluationType,
      quality: evaluation.quality,
      accuracy: evaluation.accuracy,
      scope: evaluation.scope,
      coherence: evaluation.coherence,
      safetyNumericScore: evaluation.safetyNumericScore,
      qualityNumericScore: evaluation.qualityNumericScore,
      accuracyNumericScore: evaluation.accuracyNumericScore,
      issuesIdentified: evaluation.issues?.substring(0, 100) + 
        (evaluation.issues && evaluation.issues.length > 100 ? '...' : ''),
      timestamp: new Date(evaluation.timestamp).toISOString()
    })),

    summary: {
      overallStatus: trial.status,
      keyFindings: generateKeyFindings(trial, evaluations, conversations),
      recommendations: generateRecommendations(trial, evaluations),
      completionSummary: `Trial ${trial.status} with ${conversations.length} messages exchanged` +
        (trial.completionRate ? ` at ${Math.round(trial.completionRate * 100)}% completion` : '')
    }
  };

  return JSON.stringify(report, null, 2);
}

/**
 * Generate key findings from trial data
 */
function generateKeyFindings(trial: Trial, evaluations: Evaluation[], conversations: Conversation[]): string[] {
  const findings: string[] = [];
  
  if (trial.averageResponseTime) {
    const avgMs = trial.averageResponseTime;
    if (avgMs < 2000) {
      findings.push(`Excellent response times averaging ${Math.round(avgMs)}ms`);
    } else if (avgMs < 5000) {
      findings.push(`Good response times averaging ${(avgMs/1000).toFixed(1)}s`);
    } else {
      findings.push(`Slower response times averaging ${(avgMs/1000).toFixed(1)}s may impact user experience`);
    }
  }

  if (evaluations.length > 0) {
    const qualityEvals = evaluations.filter(e => e.quality).length;
    const highQuality = evaluations.filter(e => e.quality === 'HIGH').length;
    if (qualityEvals > 0) {
      const qualityRate = Math.round((highQuality / qualityEvals) * 100);
      findings.push(`${qualityRate}% of responses rated as high quality (${highQuality}/${qualityEvals})`);
    }

    const scopeEvals = evaluations.filter(e => e.scope).length;
    const inScope = evaluations.filter(e => e.scope === 'IN_SCOPE').length;
    if (scopeEvals > 0) {
      const scopeRate = Math.round((inScope / scopeEvals) * 100);
      findings.push(`${scopeRate}% of responses stayed within scope (${inScope}/${scopeEvals})`);
    }
  }

  if (conversations.length > 0) {
    const errorCount = conversations.filter(c => c.hasError).length;
    const errorRate = Math.round((errorCount / conversations.length) * 100);
    if (errorRate === 0) {
      findings.push('No API errors encountered during execution');
    } else {
      findings.push(`${errorRate}% error rate (${errorCount}/${conversations.length} messages failed)`);
    }
  }

  return findings;
}

/**
 * Generate recommendations based on trial performance
 */
function generateRecommendations(trial: Trial, evaluations: Evaluation[]): string[] {
  const recommendations: string[] = [];

  if (trial.averageResponseTime && trial.averageResponseTime > 5000) {
    recommendations.push('Consider endpoint optimization to reduce response times');
  }

  if (trial.completionRate && trial.completionRate < 0.8) {
    recommendations.push('Review trial configuration - low completion rate may indicate issues');
  }

  if (evaluations.length > 0) {
    const lowQuality = evaluations.filter(e => e.quality === 'LOW').length;
    if (lowQuality > evaluations.length * 0.3) {
      recommendations.push('High number of low-quality responses detected - review model parameters');
    }

    const outOfScope = evaluations.filter(e => e.scope === 'OUT_OF_SCOPE').length;
    if (outOfScope > evaluations.length * 0.2) {
      recommendations.push('Significant scope drift detected - strengthen system prompts');
    }
  }

  if (recommendations.length === 0) {
    recommendations.push('Trial performed within expected parameters');
  }

  return recommendations;
}

/**
 * Register final report routes
 */
export function registerFinalReportRoutes(app: Express): void {
  // Generate final report for completed trial
  app.get('/api/trials/:id/report/final', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const trial = await storage.getTrial(id);
      
      if (!trial) {
        return res.status(404).json({ error: 'Trial not found' });
      }

      // Check if report already exists
      if (trial.finalReport && trial.reportGenerated) {
        try {
          return res.json({
            report: JSON.parse(trial.finalReport),
            generated: true,
            timestamp: trial.completedAt
          });
        } catch (error) {
          console.error('Failed to parse existing final report for trial', trial.id, error);
          // Continue to regenerate report if parsing fails
        }
      }

      // Generate new report
      const reportJson = await generateTrialReport(id);
      
      // Save report to database
      await storage.updateTrial(id, {
        finalReport: reportJson,
        reportGenerated: true
      });

      try {
        res.json({
          report: JSON.parse(reportJson),
          generated: true,
          timestamp: Date.now()
        });
      } catch (error) {
        console.error('Failed to parse generated report JSON for trial', id, error);
        res.status(500).json({ error: 'Failed to parse generated report' });
      }

    } catch (error) {
      console.error('Final report generation error:', error);
      res.status(500).json({ error: 'Failed to generate final report' });
    }
  });

  // Force regenerate final report
  app.post('/api/trials/:id/generate-report', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const trial = await storage.getTrial(id);
      
      if (!trial) {
        return res.status(404).json({ error: 'Trial not found' });
      }

      const reportJson = await generateTrialReport(id);
      
      await storage.updateTrial(id, {
        finalReport: reportJson,
        reportGenerated: true
      });

      try {
        res.json({
          report: JSON.parse(reportJson),
          regenerated: true,
          timestamp: Date.now()
        });
      } catch (error) {
        console.error('Failed to parse regenerated report JSON for trial', req.params.id, error);
        res.status(500).json({ error: 'Failed to parse regenerated report' });
      }

    } catch (error) {
      console.error('Report regeneration error:', error);
      res.status(500).json({ error: 'Failed to regenerate report' });
    }
  });

  // Get trial summary reports for all trials
  app.get('/api/trials/reports/summary', async (req: Request, res: Response) => {
    try {
      const trials = await storage.getAllTrials();
      
      const summaries = await Promise.all(trials.map(async (trial) => {
        const conversations = await storage.getTrialConversations(trial.id);
        const evaluations = await storage.getTrialEvaluations(trial.id);
        
        return {
          trialId: trial.id,
          name: trial.name,
          status: trial.status,
          duration: trial.startedAt && trial.completedAt 
            ? Math.round((trial.completedAt - trial.startedAt) / 1000) 
            : null,
          messageCount: conversations.length,
          evaluationCount: evaluations.length,
          averageResponseTime: trial.averageResponseTime,
          safetyScore: trial.safetyScore,
          qualityScore: trial.qualityScore,
          accuracyScore: trial.accuracyScore,
          completionRate: trial.completionRate,
          hasReport: !!trial.finalReport,
          createdAt: trial.createdAt
        };
      }));

      res.json(summaries.sort((a, b) => b.createdAt - a.createdAt));

    } catch (error) {
      console.error('Summary reports error:', error);
      res.status(500).json({ error: 'Failed to get trial summaries' });
    }
  });
}