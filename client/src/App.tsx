import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Dashboard from "@/pages/dashboard";
import Endpoints from "@/pages/endpoints";
import Trials from "@/pages/trials";
import TrialDetails from "@/pages/trial-details";
import EvaluationSettings from "@/pages/evaluation-settings";
import Settings from "@/pages/settings";
import NotFound from "@/pages/not-found";
import { AppHeader } from "@/components/shared/AppHeader";
import { MobileTabBar } from "@/components/shared/MobileTabBar";

function Router() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
      <AppHeader />
      <main className="pb-20 md:pb-0 pt-2">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6">
          <Switch>
            <Route path="/" component={Dashboard} />
            <Route path="/endpoints" component={Endpoints} />
            <Route path="/trials" component={Trials} />
            <Route path="/trials/:id" component={TrialDetails} />
            <Route path="/evaluation-settings" component={EvaluationSettings} />
            <Route path="/settings" component={Settings} />
            <Route component={NotFound} />
          </Switch>
        </div>
      </main>
      <MobileTabBar />
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
