import { DashboardOverview } from "@/components/dashboard/DashboardOverview";
import { QuickActionsSection } from "@/components/dashboard/QuickActionsSection";
import { SystemHealthSection } from "@/components/dashboard/SystemHealthSection";
import { EvaluatorSummary } from "@/components/dashboard/EvaluatorSummary";
import { CompactTrialActivity } from "@/components/dashboard/CompactTrialActivity";
import { CompactPerformanceOverview } from "@/components/dashboard/CompactPerformanceOverview";
import { CriticalMetricsStrip } from "@/components/dashboard/CriticalMetricsStrip";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";

export default function Dashboard() {
  return (
    <div className="container mx-auto p-4 space-y-6">
      {/* Critical Metrics Strip */}
      <CriticalMetricsStrip />
      
      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Chat Flow */}
        <div className="space-y-6">
          <CompactTrialActivity />
        </div>
        
        {/* Right Column: Performance Analysis */}
        <div className="space-y-6">
          <CompactPerformanceOverview />
        </div>
      </div>
      
      {/* Secondary Information - Collapsible */}
      <Collapsible>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="w-full justify-between">
            System Details & Health
            <ChevronDown className="h-4 w-4" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-6 pt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <DashboardOverview />
            <div className="space-y-4">
              <EvaluatorSummary />
              <QuickActionsSection />
            </div>
          </div>
          <SystemHealthSection />
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
