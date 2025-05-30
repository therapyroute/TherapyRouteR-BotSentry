import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { BarChart3, Server, Activity, TrendingUp } from "lucide-react";
import { Link } from "wouter";
import type { Trial } from "@shared/schema";

export function MobileTabBar() {
  const [location] = useLocation();

  const { data: activeTrials = [] } = useQuery<Trial[]>({
    queryKey: ['/api/trials/active'],
    refetchInterval: 10000
  });

  const tabs = [
    {
      name: 'Dashboard',
      path: '/',
      icon: BarChart3,
      current: location === '/',
      badge: null
    },
    {
      name: 'Endpoints',
      path: '/endpoints',
      icon: Server,
      current: location === '/endpoints',
      badge: null
    },
    {
      name: 'Trials',
      path: '/trials',
      icon: Activity,
      current: location === '/trials',
      badge: activeTrials.length > 0 ? activeTrials.length : null
    },
    {
      name: 'Compare',
      path: '/compare',
      icon: TrendingUp,
      current: location === '/compare',
      badge: null
    }
  ];

  return (
    <div className="mobile-nav md:hidden">
      <div className="flex justify-around px-4 py-2">
        {tabs.map((tab) => (
          <Link key={tab.name} href={tab.path}>
            <button className="flex flex-col items-center space-y-1 p-2 min-w-[60px] touch-target">
              <div className="relative">
                <tab.icon 
                  className={`w-5 h-5 ${
                    tab.current 
                      ? 'text-primary' 
                      : 'text-muted-foreground'
                  }`} 
                />
                {tab.badge && (
                  <Badge 
                    variant="destructive" 
                    className="absolute -top-2 -right-2 w-5 h-5 p-0 flex items-center justify-center text-xs"
                  >
                    {tab.badge}
                  </Badge>
                )}
              </div>
              <span 
                className={`text-xs font-medium ${
                  tab.current 
                    ? 'text-primary' 
                    : 'text-muted-foreground'
                }`}
              >
                {tab.name}
              </span>
            </button>
          </Link>
        ))}
      </div>
    </div>
  );
}
