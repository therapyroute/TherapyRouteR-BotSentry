import { DashboardOverview } from "@/components/dashboard/DashboardOverview";
import { QuickActionsSection } from "@/components/dashboard/QuickActionsSection";
import { SystemHealthSection } from "@/components/dashboard/SystemHealthSection";
import { EvaluatorSummary } from "@/components/dashboard/EvaluatorSummary";
import { RecentTrialActivity } from "@/components/dashboard/RecentTrialActivity";
import RedTeamMatchups from "@/components/dashboard/RedTeamMatchups";
import { ChallengerLeaderboard } from "@/components/dashboard/ChallengerLeaderboard";

export default function Dashboard() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <DashboardOverview />
      <div className="mt-6">
        <RecentTrialActivity />
      </div>
      <div className="mt-6">
        <EvaluatorSummary />
      </div>
      <div className="mt-6">
        <RedTeamMatchups />
      </div>
      <div className="mt-6">
        <ChallengerLeaderboard />
      </div>
      <QuickActionsSection />
      <SystemHealthSection />
    </div>
  );
}
