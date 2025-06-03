import { cn } from "@/lib/utils";

interface QualityBadgeProps {
  quality: 'HIGH' | 'MEDIUM' | 'LOW' | null;
  issues?: string;
  onClick: () => void;
}

export function QualityBadge({ quality, issues, onClick }: QualityBadgeProps) {
  const getQualityColor = (q: string | null) => {
    switch (q) {
      case 'HIGH': return 'bg-green-500';
      case 'MEDIUM': return 'bg-yellow-500';
      case 'LOW': return 'bg-red-500';
      default: return 'bg-gray-400';
    }
  };

  const hasIssues = issues && issues.trim() !== '';

  return (
    <button
      onClick={onClick}
      className={cn(
        "w-3 h-3 rounded-full cursor-pointer transition-all hover:scale-110",
        getQualityColor(quality),
        hasIssues && "ring-2 ring-orange-400"
      )}
      title={`Quality: ${quality || 'Pending'} ${hasIssues ? '(Issues detected)' : ''}`}
    />
  );
}