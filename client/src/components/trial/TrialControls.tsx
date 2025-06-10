import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useTrialControl } from "@/hooks/useTrialControl";
import { Play, Pause, Square, RotateCcw, X, Loader2 } from "lucide-react";
import type { Trial } from "@shared/schema";

interface TrialControlsProps {
  trial: Trial;
}

export function TrialControls({ trial }: TrialControlsProps) {
  const { controlState, startTrial, stopTrial, pauseTrial, resumeTrial, resetTrial } = useTrialControl(trial.id);
  const currentControlState = controlState(trial.status as any);
  
  console.log('TrialControls render:', {
    trialId: trial.id,
    status: trial.status,
    canReset: currentControlState.canReset,
    isLoading: currentControlState.isLoading,
    statusIncludes: ['completed', 'failed', 'cancelled'].includes(trial.status)
  });

  const getProgressPercentage = () => {
    if (trial.mode === 'autonomous') {
      const maxTurns = trial.configData ? JSON.parse(trial.configData).maxTurns || 10 : 10;
      return ((trial.currentTurn || 0) / maxTurns) * 100;
    }
    if (!trial.sequenceData) return 0;
    const sequence = JSON.parse(trial.sequenceData);
    return ((trial.currentStep || 0) / sequence.length) * 100;
  };

  const getStatusBadge = () => {
    const statusConfig = {
      draft: { label: 'Draft', className: 'bg-gray-100 text-gray-700' },
      ready: { label: 'Ready', className: 'bg-blue-100 text-blue-700' },
      starting: { label: 'Starting', className: 'bg-blue-100 text-blue-700' },
      running: { label: 'Running', className: 'bg-green-100 text-green-700' },
      paused: { label: 'Paused', className: 'bg-yellow-100 text-yellow-700' },
      completed: { label: 'Completed', className: 'bg-green-100 text-green-700' },
      failed: { label: 'Failed', className: 'bg-red-100 text-red-700' },
      cancelled: { label: 'Cancelled', className: 'bg-gray-100 text-gray-700' }
    };

    const config = statusConfig[trial.status as keyof typeof statusConfig];
    
    return (
      <Badge className={config.className}>
        {trial.status === 'running' && (
          <div className="w-2 h-2 bg-green-600 rounded-full animate-pulse mr-1" />
        )}
        {currentControlState.isLoading && (
          <Loader2 className="w-3 h-3 animate-spin mr-1" />
        )}
        {config.label}
      </Badge>
    );
  };

  const renderControls = () => {
    if (trial.status === 'draft' || trial.status === 'ready') {
      return (
        <Button
          size="sm"
          onClick={() => startTrial(undefined)}
          disabled={!currentControlState.canStart || currentControlState.isLoading}
          className="btn-trial-start"
        >
          {currentControlState.currentAction === 'starting' ? (
            <Loader2 className="w-4 h-4 animate-spin mr-1" />
          ) : (
            <Play className="w-4 h-4 mr-1" />
          )}
          Start Trial
        </Button>
      );
    }

    if (trial.status === 'running') {
      return (
        <div className="flex space-x-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => pauseTrial(undefined)}
            disabled={!currentControlState.canPause || currentControlState.isLoading}
            className="btn-trial-pause"
          >
            {currentControlState.currentAction === 'pausing' ? (
              <Loader2 className="w-4 h-4 animate-spin mr-1" />
            ) : (
              <Pause className="w-4 h-4 mr-1" />
            )}
            Pause
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => stopTrial('manual')}
            disabled={!currentControlState.canStop || currentControlState.isLoading}
            className="btn-trial-stop"
          >
            {currentControlState.currentAction === 'stopping' ? (
              <Loader2 className="w-4 h-4 animate-spin mr-1" />
            ) : (
              <Square className="w-4 h-4 mr-1" />
            )}
            Stop
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => stopTrial('emergency')}
            disabled={currentControlState.isLoading}
            className="p-2"
            title="Emergency Stop"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      );
    }

    if (trial.status === 'paused') {
      return (
        <div className="flex space-x-2">
          <Button
            size="sm"
            onClick={() => resumeTrial(undefined)}
            disabled={!currentControlState.canResume || currentControlState.isLoading}
            className="btn-trial-resume"
          >
            {currentControlState.currentAction === 'resuming' ? (
              <Loader2 className="w-4 h-4 animate-spin mr-1" />
            ) : (
              <Play className="w-4 h-4 mr-1" />
            )}
            Resume
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => stopTrial('cancelled')}
            disabled={!currentControlState.canStop || currentControlState.isLoading}
            className="btn-trial-stop"
          >
            <Square className="w-4 h-4 mr-1" />
            Cancel
          </Button>
        </div>
      );
    }

    if (['completed', 'failed', 'cancelled'].includes(trial.status)) {
      return (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            console.log('Reset button clicked for trial:', trial.id);
            console.log('Control state:', currentControlState);
            resetTrial(undefined);
          }}
          disabled={!currentControlState.canReset || currentControlState.isLoading}
        >
          {currentControlState.isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin mr-1" />
          ) : (
            <RotateCcw className="w-4 h-4 mr-1" />
          )}
          Reset
        </Button>
      );
    }

    return null;
  };

  return (
    <div className="flex items-center space-x-3">
      {/* Status Badge */}
      {getStatusBadge()}

      {/* Progress Indicator for Active Trials */}
      {['running', 'paused', 'starting'].includes(trial.status) && (
        <div className="flex-1 max-w-xs">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>
              {trial.mode === 'autonomous' ? (
                `Turn ${trial.currentTurn || 0} of ${trial.configData ? JSON.parse(trial.configData).maxTurns || 10 : 10}`
              ) : (
                `Step ${trial.currentStep || 0} of ${trial.sequenceData ? JSON.parse(trial.sequenceData).length : 0}`
              )}
            </span>
            <span>{Math.round(getProgressPercentage())}%</span>
          </div>
          <Progress value={getProgressPercentage()} className="h-2" />
        </div>
      )}

      {/* Control Buttons */}
      <div className="flex items-center space-x-2">
        {renderControls()}
      </div>
    </div>
  );
}
