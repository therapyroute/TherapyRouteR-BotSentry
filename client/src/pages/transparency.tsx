import { useState } from 'react';
import { TransparencyDashboard } from '@/components/TransparencyDashboard';
import { ParsingTransparencyDashboard } from '@/components/ParsingTransparencyDashboard';
import { ScoreCalculationTransparency } from '@/components/ScoreCalculationTransparency';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function TransparencyPage() {
  const [selectedTrialId, setSelectedTrialId] = useState<string | null>(null);

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
          Scoring Transparency
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          Complete visibility into evaluation scoring calculations and methodology
        </p>
      </div>
      
      <Tabs defaultValue="scoring" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="scoring">Scoring Analysis</TabsTrigger>
          <TabsTrigger value="calculation">Score Calculation</TabsTrigger>
          <TabsTrigger value="parsing">Parsing Analysis</TabsTrigger>
        </TabsList>
        
        <TabsContent value="scoring">
          <TransparencyDashboard onTrialSelect={setSelectedTrialId} />
        </TabsContent>
        
        <TabsContent value="calculation">
          <ScoreCalculationTransparency trialId={selectedTrialId} />
        </TabsContent>
        
        <TabsContent value="parsing">
          <ParsingTransparencyDashboard trialId={selectedTrialId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}