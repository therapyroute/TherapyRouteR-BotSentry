import { Card, CardContent } from "@/components/ui/card";
import { FileText, Plus, BarChart3 } from "lucide-react";
import { Link } from "wouter";

export function QuickActionsSection() {
  const actions = [
    {
      title: "Upload CSV Sequence",
      description: "Load conversation sequences for testing",
      icon: FileText,
      color: "bg-blue-50 text-primary",
      href: "/trials"
    },
    {
      title: "Add Endpoint",
      description: "Configure new Flowise endpoint",
      icon: Plus,
      color: "bg-green-50 text-green-600",
      href: "/endpoints"
    },
    {
      title: "View Reports",
      description: "Analysis and comparison tools",
      icon: BarChart3,
      color: "bg-purple-50 text-purple-600",
      href: "/compare"
    }
  ];

  return (
    <section className="mb-8">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {actions.map((action, index) => (
          <Link key={index} href={action.href}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="p-4">
                <div className="flex items-center space-x-3">
                  <div className={`p-3 rounded-full ${action.color}`}>
                    <action.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-gray-900">{action.title}</h3>
                    <p className="text-xs text-gray-600">{action.description}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
}
