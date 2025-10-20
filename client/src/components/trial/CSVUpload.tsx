import { useState, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Upload, FileText, CheckCircle, AlertCircle, X } from "lucide-react";
import type { ConversationStep } from "@shared/schema";

interface CSVUploadProps {
  onSequenceLoaded: (sequence: ConversationStep[]) => void;
}

export function CSVUpload({ onSequenceLoaded }: CSVUploadProps) {
  const [uploadMode, setUploadMode] = useState<'file' | 'paste'>('file');
  const [pasteContent, setPasteContent] = useState('');
  const [preview, setPreview] = useState<ConversationStep[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch('/api/upload/csv', {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });
      
      if (!response.ok) {
        // Read response body as text first (can only consume once)
        const responseText = await response.text();
        
        // Try to parse as JSON
        let error;
        try {
          error = JSON.parse(responseText);
        } catch (parseError) {
          // Not JSON, use the text directly
          throw new Error(responseText || 'Upload failed');
        }
        
        // Successfully parsed JSON error response
        // If validation error with details array, show all row-level errors
        if (error.details && Array.isArray(error.details)) {
          const detailMessages = error.details.join('\n');
          throw new Error(`CSV Validation Failed:\n${detailMessages}`);
        }
        
        // Generic error message from JSON (includes rate limit errors)
        throw new Error(error.error || 'Upload failed');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      setPreview(data.sequence);
      setShowPreview(true);
      toast({
        title: "CSV Parsed Successfully",
        description: `${data.count} conversation steps loaded`
      });
    },
    onError: (error) => {
      toast({
        title: "Upload Failed",
        description: error instanceof Error ? error.message : "Failed to parse CSV",
        variant: "destructive"
      });
    }
  });

  const parseCSVContent = (content: string): ConversationStep[] => {
    const lines = content.split('\n').filter(line => line.trim());
    
    if (lines.length < 2) {
      throw new Error('CSV must have at least a header and one data row');
    }

    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    const requiredHeaders = ['step', 'speaker', 'message', 'delay_ms'];
    
    const missingHeaders = requiredHeaders.filter(h => !headers.includes(h));
    if (missingHeaders.length > 0) {
      throw new Error(`Missing required columns: ${missingHeaders.join(', ')}`);
    }

    const sequence: ConversationStep[] = [];
    
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
      const step: any = {};
      
      headers.forEach((header, index) => {
        step[header] = values[index] || '';
      });

      // Validate speaker is 'user'
      if (step.speaker !== 'user') {
        throw new Error(`Row ${i + 1}: Speaker must be "user" (bot responses are generated automatically), got "${step.speaker}"`);
      }

      sequence.push({
        step: parseInt(step.step),
        speaker: step.speaker,
        message: step.message,
        delay_ms: parseInt(step.delay_ms) || 0,
        context: step.context
      });
    }

    // Sort by step number
    sequence.sort((a, b) => a.step - b.step);
    return sequence;
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.csv')) {
      toast({
        title: "Invalid File Type",
        description: "Please select a CSV file",
        variant: "destructive"
      });
      return;
    }

    uploadMutation.mutate(file);
  };

  const handlePasteContent = () => {
    try {
      const sequence = parseCSVContent(pasteContent);
      setPreview(sequence);
      setShowPreview(true);
      toast({
        title: "CSV Parsed Successfully",
        description: `${sequence.length} conversation steps loaded`
      });
    } catch (error) {
      toast({
        title: "Parse Error",
        description: error instanceof Error ? error.message : "Failed to parse CSV content",
        variant: "destructive"
      });
    }
  };

  const handleConfirmSequence = () => {
    onSequenceLoaded(preview);
    setShowPreview(false);
    setPreview([]);
    setPasteContent('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    toast({
      title: "Sequence Loaded",
      description: `${preview.length} conversation steps are ready for testing`
    });
  };

  const handleClearPreview = () => {
    setShowPreview(false);
    setPreview([]);
    setPasteContent('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const exampleCSV = `step,speaker,message,delay_ms,context
1,user,"Hello, how are you today?",0,greeting
2,user,"Can you explain quantum physics simply?",1500,question
3,user,"What are some real-world applications?",2000,follow_up
4,user,"Thank you for the explanation!",1000,closing`;

  if (showPreview) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Preview Conversation Sequence</CardTitle>
            <Button variant="ghost" size="sm" onClick={handleClearPreview}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Badge variant="secondary" className="text-green-700 bg-green-100">
              <CheckCircle className="w-3 h-3 mr-1" />
              {preview.length} steps loaded
            </Badge>
            <div className="text-sm text-muted-foreground">
              Total delay: {preview.reduce((sum, step) => sum + step.delay_ms, 0)}ms
            </div>
          </div>

          <ScrollArea className="h-64 border rounded-md p-4">
            <div className="space-y-3">
              {preview.map((step, index) => (
                <div key={index} className="flex items-start space-x-3 p-2 bg-gray-50 rounded">
                  <Badge variant="outline" className="mt-1">
                    {step.step}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2 mb-1">
                      <span className={`text-sm font-medium ${
                        step.speaker === 'user' ? 'text-blue-600' : 'text-green-600'
                      }`}>
                        {step.speaker}
                      </span>
                      {step.delay_ms > 0 && (
                        <Badge variant="secondary" className="text-xs">
                          {step.delay_ms}ms delay
                        </Badge>
                      )}
                      {step.context && (
                        <Badge variant="outline" className="text-xs">
                          {step.context}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-gray-700 break-words">{step.message}</p>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>

          <div className="flex space-x-2">
            <Button variant="outline" onClick={handleClearPreview} className="flex-1">
              Cancel
            </Button>
            <Button onClick={handleConfirmSequence} className="flex-1">
              <CheckCircle className="w-4 h-4 mr-2" />
              Use This Sequence
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Upload Mode Selector */}
      <div className="flex space-x-2">
        <Button
          variant={uploadMode === 'file' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setUploadMode('file')}
        >
          <Upload className="w-4 h-4 mr-1" />
          Upload File
        </Button>
        <Button
          variant={uploadMode === 'paste' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setUploadMode('paste')}
        >
          <FileText className="w-4 h-4 mr-1" />
          Paste CSV
        </Button>
      </div>

      {uploadMode === 'file' ? (
        <div className="space-y-3">
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
            <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm text-gray-600 mb-2">
              Choose a CSV file with conversation sequences
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleFileUpload}
              className="hidden"
            />
            <Button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadMutation.isPending}
              size="sm"
            >
              {uploadMutation.isPending ? 'Uploading...' : 'Select CSV File'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <Textarea
            placeholder="Paste your CSV content here..."
            value={pasteContent}
            onChange={(e) => setPasteContent(e.target.value)}
            className="min-h-[120px] font-mono text-sm"
          />
          <Button
            onClick={handlePasteContent}
            disabled={!pasteContent.trim()}
            size="sm"
            className="w-full"
          >
            <FileText className="w-4 h-4 mr-2" />
            Parse CSV Content
          </Button>
        </div>
      )}

      {/* Format Help */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="p-4">
          <div className="flex items-start space-x-2">
            <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-medium text-blue-900 mb-2">CSV Format Requirements</h4>
              <p className="text-xs text-blue-700 mb-2">
                Your CSV must include these columns: <code>step</code>, <code>speaker</code> (must be "user"), <code>message</code>, <code>delay_ms</code>
              </p>
              <p className="text-xs text-blue-700 mb-2">
                <strong>Note:</strong> Only include user messages. Your bot will generate its own responses automatically.
              </p>
              <details className="text-xs">
                <summary className="cursor-pointer text-blue-800 font-medium">View example format</summary>
                <pre className="mt-2 p-2 bg-white rounded border text-gray-800 overflow-x-auto">
{exampleCSV}
                </pre>
              </details>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
