import { TransparencyDashboard } from '@/components/TransparencyDashboard';

export default function TransparencyPage() {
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
      
      <TransparencyDashboard />
    </div>
  );
}