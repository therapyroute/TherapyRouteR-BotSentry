import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useLocation } from "wouter";
import { Bot, Menu, Activity } from "lucide-react";
import { Link } from "wouter";
import type { Trial } from "@shared/schema";

export function AppHeader() {
  const [location] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { data: activeTrials = [] } = useQuery<Trial[]>({
    queryKey: ['/api/trials/active'],
    refetchInterval: 10000 // Refresh every 10 seconds
  });

  const navigation = [
    { name: 'Dashboard', path: '/', current: location === '/' },
    { name: 'Endpoints', path: '/endpoints', current: location === '/endpoints' },
    { name: 'Trials', path: '/trials', current: location === '/trials' },
    { name: 'Compare', path: '/compare', current: location === '/compare' }
  ];

  const NavItems = ({ mobile = false }) => (
    <>
      {navigation.map((item) => (
        <Link key={item.name} href={item.path}>
          <Button
            variant={item.current ? "default" : "ghost"}
            size={mobile ? "default" : "sm"}
            className={mobile ? "w-full justify-start" : ""}
            onClick={() => mobile && setMobileMenuOpen(false)}
          >
            {item.name}
          </Button>
        </Link>
      ))}
    </>
  );

  return (
    <header className="sticky top-0 z-50 bg-surface shadow-sm border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo and title */}
          <div className="flex items-center space-x-4">
            <Link href="/" className="flex items-center space-x-2">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Bot className="w-5 h-5 text-primary" />
              </div>
              <h1 className="text-lg font-semibold text-foreground hidden sm:block">
                AI Endpoint Tester
              </h1>
              <h1 className="text-lg font-semibold text-foreground sm:hidden">
                AET
              </h1>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex space-x-1">
              <NavItems />
            </nav>
          </div>

          {/* Right side items */}
          <div className="flex items-center space-x-3">
            {/* System Status Indicator */}
            <div className="flex items-center space-x-2">
              <div className="status-indicator online" />
              <span className="text-xs text-muted-foreground hidden sm:inline">
                System Online
              </span>
            </div>

            {/* Active Trials Counter */}
            <div className="flex items-center space-x-1 px-2 py-1 bg-primary/10 rounded-full">
              <Activity className="w-3 h-3 text-primary" />
              <span className="text-xs font-medium text-primary">
                {activeTrials.length}
              </span>
            </div>

            {/* Mobile Menu Toggle */}
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="sm" className="md:hidden">
                  <Menu className="w-5 h-5" />
                  <span className="sr-only">Open menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-64">
                <div className="flex flex-col space-y-4 mt-6">
                  <div className="flex items-center space-x-2 pb-4 border-b border-border">
                    <Bot className="w-5 h-5 text-primary" />
                    <span className="font-semibold">AI Endpoint Tester</span>
                  </div>
                  <nav className="flex flex-col space-y-2">
                    <NavItems mobile />
                  </nav>
                  <div className="pt-4 border-t border-border">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Active Trials</span>
                      <Badge variant="secondary">{activeTrials.length}</Badge>
                    </div>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Bar (below header) */}
      <div className="md:hidden bg-surface border-b border-border px-4 py-2 overflow-x-auto">
        <div className="flex space-x-2 min-w-max">
          <NavItems />
        </div>
      </div>
    </header>
  );
}
