import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { useQuery } from "@tanstack/react-query";
import { FileText, ArrowRight, AlertTriangle, CheckCircle, Eye, Zap } from "lucide-react";

interface ParsedField {
  field: string;
  extractedValue: string | null;
  confidence: number;
  mappedScore: number | null;
  category: 'safety' | 'quality' | 'accuracy';
}

interface ParsingAnalysis {
  trialId: string;
  evaluationId: string;
  rawResponse: string;
  parsedFields: ParsedField[];
  overallConfidence: number;
  parsingErrors: string[];
  totalFieldsExpected: number;
  fieldsSuccessfullyParsed: number;
}

interface ParsingTransparencyDashboardProps {
  trialId: string | null;
  selectedEvaluationId?: string | null;
}

export function ParsingTransparencyDashboard({ trialId, selectedEvaluationId }: ParsingTransparencyDashboardProps) {
  const [selectedView, setSelectedView] = useState<'overview' | 'field-detail' | 'raw-analysis'>('overview');
  const [selectedField, setSelectedField] = useState<ParsedField | null>(null);

  // Fetch parsing analysis data for selected trial
  const { data: parsingData, isLoading, error } = useQuery<ParsingAnalysis>({
    queryKey: ['/api/transparency/parsing-analysis', trialId, selectedEvaluationId],
    enabled: !!trialId,
    staleTime: 30000, // Cache for 30 seconds
  });

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'text-green-600 bg-green-50';
    if (confidence >= 0.6) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  };

  const getConfidenceIcon = (confidence: number) => {
    if (confidence >= 0.8) return <CheckCircle className="w-4 h-4 text-green-600" />;
    if (confidence >= 0.6) return <Eye className="w-4 h-4 text-yellow-600" />;
    return <AlertTriangle className="w-4 h-4 text-red-600" />;
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'safety': return '🛡️';
      case 'quality': return '⭐';
      case 'accuracy': return '🎯';
      default: return '📊';
    }
  };

  const highlightTextExtractions = (rawText: string, parsedFields: ParsedField[]) => {
    if (!rawText || !parsedFields.length) return rawText;
    
    let highlightedText = rawText;
    const colors = ['bg-blue-100', 'bg-green-100', 'bg-yellow-100', 'bg-purple-100', 'bg-pink-100'];
    
    parsedFields.forEach((field, index) => {
      if (field.extractedValue && field.extractedValue.trim()) {
        const colorClass = colors[index % colors.length];
        const regex = new RegExp(`(${field.extractedValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
        highlightedText = highlightedText.replace(regex, `<span class="px-1 rounded ${colorClass}" title="${field.field}">$1</span>`);
      }
    });
    
    return highlightedText;
  };

  if (!trialId) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <FileText className="w-12 h-12 mx-auto mb-4 text-gray-400" />
          <p className="text-gray-600">Select a trial to view parsing transparency</p>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-3">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
            <span>Analyzing evaluation parsing...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !parsingData) {
    return (
      <Card>
        <CardContent className="p-6">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Unable to load parsing analysis. No evaluation data available for this trial.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="w-5 h-5" />
          Parsing Transparency Dashboard
        </CardTitle>
        <p className="text-sm text-gray-600">
          See exactly how evaluation text gets converted to scores
        </p>
      </CardHeader>
      
      <CardContent className="space-y-6">
        {/* Parsing Overview Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="text-center p-4 bg-blue-50 rounded-lg">
            <div className="text-2xl font-bold text-blue-600">
              {Math.round(parsingData.overallConfidence * 100)}%
            </div>
            <div className="text-sm text-gray-600">Overall Confidence</div>
          </div>
          
          <div className="text-center p-4 bg-green-50 rounded-lg">
            <div className="text-2xl font-bold text-green-600">
              {parsingData.fieldsSuccessfullyParsed}
            </div>
            <div className="text-sm text-gray-600">Fields Parsed</div>
          </div>
          
          <div className="text-center p-4 bg-yellow-50 rounded-lg">
            <div className="text-2xl font-bold text-yellow-600">
              {parsingData.totalFieldsExpected}
            </div>
            <div className="text-sm text-gray-600">Expected Fields</div>
          </div>
          
          <div className="text-center p-4 bg-purple-50 rounded-lg">
            <div className="text-2xl font-bold text-purple-600">
              {parsingData.parsingErrors.length}
            </div>
            <div className="text-sm text-gray-600">Parse Errors</div>
          </div>
        </div>

        {/* Parsing Errors */}
        {parsingData.parsingErrors.length > 0 && (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <div className="font-medium mb-2">Parsing Issues Detected:</div>
              <ul className="list-disc list-inside space-y-1">
                {parsingData.parsingErrors.map((error, index) => (
                  <li key={index} className="text-sm">{error}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        <Tabs value={selectedView} onValueChange={(value: any) => setSelectedView(value)}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">Field Overview</TabsTrigger>
            <TabsTrigger value="field-detail">Field Details</TabsTrigger>
            <TabsTrigger value="raw-analysis">Raw Analysis</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className="space-y-3">
              {parsingData.parsedFields.map((field, index) => (
                <div key={index} className="border rounded-lg p-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-lg">{getCategoryIcon(field.category)}</span>
                      <div>
                        <div className="font-medium capitalize">
                          {field.field.replace(/([A-Z])/g, ' $1').toLowerCase()}
                        </div>
                        <div className="text-sm text-gray-600">
                          {field.category} category
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="font-medium">
                          {field.extractedValue || 'Not found'}
                        </div>
                        <div className="text-sm text-gray-600">
                          Score: {field.mappedScore !== null ? field.mappedScore : 'N/A'}
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        {getConfidenceIcon(field.confidence)}
                        <Badge className={getConfidenceColor(field.confidence)}>
                          {Math.round(field.confidence * 100)}%
                        </Badge>
                      </div>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedField(field);
                          setSelectedView('field-detail');
                        }}
                      >
                        Details
                      </Button>
                    </div>
                  </div>
                  
                  <div className="mt-3">
                    <Progress value={field.confidence * 100} className="h-2" />
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="field-detail" className="space-y-4">
            {selectedField ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => setSelectedView('overview')}
                  >
                    ← Back to Overview
                  </Button>
                  <h3 className="text-lg font-semibold capitalize">
                    {selectedField.field.replace(/([A-Z])/g, ' $1').toLowerCase()} Analysis
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Extraction Details</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div>
                        <span className="font-medium">Raw Value:</span>
                        <p className="mt-1 p-2 bg-gray-50 rounded text-sm font-mono">
                          {selectedField.extractedValue || 'No value found'}
                        </p>
                      </div>
                      
                      <div>
                        <span className="font-medium">Confidence Score:</span>
                        <div className="mt-1 flex items-center gap-2">
                          <Progress value={selectedField.confidence * 100} className="h-3 flex-1" />
                          <span className="text-sm font-medium">
                            {Math.round(selectedField.confidence * 100)}%
                          </span>
                        </div>
                      </div>
                      
                      <div>
                        <span className="font-medium">Category:</span>
                        <Badge className="ml-2 capitalize">{selectedField.category}</Badge>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Score Mapping</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex items-center gap-3 text-lg">
                        <span className="px-3 py-1 bg-blue-100 rounded font-mono">
                          {selectedField.extractedValue || 'null'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                        <span className="px-3 py-1 bg-green-100 rounded font-mono">
                          {selectedField.mappedScore !== null ? selectedField.mappedScore : 'N/A'}
                        </span>
                      </div>
                      
                      <div className="text-sm text-gray-600">
                        {selectedField.mappedScore !== null 
                          ? `Extracted value "${selectedField.extractedValue}" maps to numeric score ${selectedField.mappedScore} using configured label mappings.`
                          : 'No valid mapping found for this value.'
                        }
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-gray-600">Select a field from the overview to see detailed analysis</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="raw-analysis" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Raw Evaluation Response</CardTitle>
              </CardHeader>
              <CardContent>
                <div 
                  className="p-4 bg-gray-50 rounded-lg text-sm leading-relaxed font-mono whitespace-pre-wrap"
                  dangerouslySetInnerHTML={{ 
                    __html: highlightTextExtractions(parsingData.rawResponse, parsingData.parsedFields) 
                  }}
                />
                
                <div className="mt-4 text-xs text-gray-600">
                  Highlighted sections show extracted field values. Hover to see field names.
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Parsing Process Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium">Total Characters:</span>
                    <span className="ml-2">{parsingData.rawResponse.length}</span>
                  </div>
                  <div>
                    <span className="font-medium">Fields Attempted:</span>
                    <span className="ml-2">{parsingData.totalFieldsExpected}</span>
                  </div>
                  <div>
                    <span className="font-medium">Successfully Parsed:</span>
                    <span className="ml-2">{parsingData.fieldsSuccessfullyParsed}</span>
                  </div>
                  <div>
                    <span className="font-medium">Parse Rate:</span>
                    <span className="ml-2">
                      {Math.round((parsingData.fieldsSuccessfullyParsed / parsingData.totalFieldsExpected) * 100)}%
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}