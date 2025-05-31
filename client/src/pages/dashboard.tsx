import { DashboardOverview } from "@/components/dashboard/DashboardOverview";
import { ActiveTrialsSection } from "@/components/dashboard/ActiveTrialsSection";
import { QuickActionsSection } from "@/components/dashboard/QuickActionsSection";
import { RecentTrialsSection } from "@/components/dashboard/RecentTrialsSection";
import { SystemHealthSection } from "@/components/dashboard/SystemHealthSection";
import { EvaluatorSummary } from "@/components/dashboard/EvaluatorSummary";

export default function Dashboard() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <DashboardOverview />
      <EvaluatorSummary />
      <ActiveTrialsSection />
      <QuickActionsSection />
      <RecentTrialsSection />
      <SystemHealthSection />
    </div>
  );
}
