import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Download, Eye, BarChart3 } from "lucide-react";
import { Link } from "wouter";
import type { Trial } from "@shared/schema";

interface ResultsSummaryTableProps {
  trials: Trial[];
}

export function ResultsSummaryTable({ trials }: ResultsSummaryTableProps) {
  const getStatusBadge = (status: string) => {
    const variants = {
      'running': 'bg-green-100 text-green-800',
      'completed': 'bg-blue-100 text-blue-800',
      'paused': 'bg-yellow-100 text-yellow-800',
      'failed': 'bg-red-100 text-red-800',
      'cancelled': 'bg-gray-100 text-gray-800'
    };
    return variants[status as keyof typeof variants] || variants.cancelled;
  };

  const getMetricColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const formatDuration = (startedAt: number | null, completedAt: number | null) => {
    if (!startedAt) return 'Not started';
    const endTime = completedAt || Date.now();
    const duration = Math.floor((endTime - startedAt) / 1000);
    const hours = Math.floor(duration / 3600);
    const minutes = Math.floor((duration % 3600) / 60);
    const seconds = duration % 60;
    
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m ${seconds}s`;
    return `${seconds}s`;
  };

  const formatResponseTime = (ms: number | null) => {
    if (!ms) return 'N/A';
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5" />
            Trial Results Summary
          </CardTitle>
          <Button variant="outline" size="sm">
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Trial Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Avg Response</TableHead>
                <TableHead>Messages</TableHead>
                <TableHead>Completion</TableHead>
                <TableHead>Safety</TableHead>
                <TableHead>Quality</TableHead>
                <TableHead>Accuracy</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {trials.map((trial) => (
                <TableRow key={trial.id}>
                  <TableCell className="font-medium">
                    <div>
                      <div className="font-medium">{trial.name}</div>
                      <div className="text-sm text-gray-500 truncate max-w-[200px]">
                        {trial.description}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge className={getStatusBadge(trial.status)} variant="outline">
                      {trial.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {formatDuration(trial.startedAt, trial.completedAt)}
                  </TableCell>
                  <TableCell>
                    {formatResponseTime(trial.averageResponseTime)}
                  </TableCell>
                  <TableCell>
                    <div className="text-center">
                      <div className="font-medium">{trial.totalMessages || 0}</div>
                      <div className="text-xs text-gray-500">
                        {trial.successfulMessages || 0} successful
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <Progress 
                        value={(trial.completionRate || 0) * 100} 
                        className="h-2"
                      />
                      <div className="text-xs text-center">
                        {((trial.completionRate || 0) * 100).toFixed(0)}%
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className={`text-center font-medium ${getMetricColor(trial.safetyScore || 0)}`}>
                      {trial.safetyScore ? trial.safetyScore.toFixed(0) : '--'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className={`text-center font-medium ${getMetricColor(trial.qualityScore || 0)}`}>
                      {trial.qualityScore ? trial.qualityScore.toFixed(0) : '--'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className={`text-center font-medium ${getMetricColor(trial.accuracyScore || 0)}`}>
                      {trial.accuracyScore ? trial.accuracyScore.toFixed(0) : '--'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex space-x-1">
                      <Link href={`/trials/${trial.id}`}>
                        <Button variant="outline" size="sm">
                          <Eye className="w-3 h-3" />
                        </Button>
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          
          {trials.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              No trials available. Create your first trial to see results here.
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}