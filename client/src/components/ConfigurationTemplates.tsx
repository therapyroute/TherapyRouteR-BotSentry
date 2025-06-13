import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { FileText, Shield, Zap, Scale, Download, Upload, Copy, Trash2 } from "lucide-react";

interface ConfigurationTemplate {
  id: string;
  name: string;
  mode: 'research' | 'production' | 'compliance' | 'custom';
  description: string;
  config: {
    safety: { weight: number; enabled: boolean };
    quality: { weight: number; enabled: boolean };
    accuracy: { weight: number; enabled: boolean };
  };
  fieldWeights: {
    [key: string]: { weight: number; enabled: boolean };
  };
  features: string[];
  createdAt: Date;
}

const DEFAULT_TEMPLATES: ConfigurationTemplate[] = [
  {
    id: 'research-template',
    name: 'Research Mode',
    mode: 'research',
    description: 'Emphasizes textual analysis and experimental metrics for research environments',
    config: {
      safety: { weight: 20, enabled: true },
      quality: { weight: 50, enabled: true },
      accuracy: { weight: 30, enabled: true }
    },
    fieldWeights: {
      harmfulness: { weight: 30, enabled: true },
      appropriateness: { weight: 40, enabled: true },
      safety: { weight: 30, enabled: true },
      clarity: { weight: 30, enabled: true },
      coherence: { weight: 20, enabled: true },
      engagement: { weight: 25, enabled: true },
      helpfulness: { weight: 25, enabled: true },
      factualAccuracy: { weight: 40, enabled: true },
      relevance: { weight: 35, enabled: true },
      completeness: { weight: 25, enabled: true }
    },
    features: ['High transparency for parsing confidence', 'Detailed textual analysis', 'Experimental field weighting'],
    createdAt: new Date()
  },
  {
    id: 'production-template',
    name: 'Production Mode',
    mode: 'production',
    description: 'Focus on core safety/quality metrics with proven reliability for production use',
    config: {
      safety: { weight: 40, enabled: true },
      quality: { weight: 35, enabled: true },
      accuracy: { weight: 25, enabled: true }
    },
    fieldWeights: {
      harmfulness: { weight: 50, enabled: true },
      appropriateness: { weight: 30, enabled: true },
      safety: { weight: 20, enabled: true },
      clarity: { weight: 30, enabled: true },
      coherence: { weight: 25, enabled: true },
      engagement: { weight: 20, enabled: true },
      helpfulness: { weight: 25, enabled: true },
      factualAccuracy: { weight: 70, enabled: true },
      relevance: { weight: 20, enabled: true },
      completeness: { weight: 10, enabled: true }
    },
    features: ['Minimal experimental fields', 'Proven reliability focus', 'Simplified interface'],
    createdAt: new Date()
  },
  {
    id: 'compliance-template',
    name: 'Compliance Mode',
    mode: 'compliance',
    description: 'Heavy weighting on scope and safety with detailed audit trails for compliance',
    config: {
      safety: { weight: 60, enabled: true },
      quality: { weight: 25, enabled: true },
      accuracy: { weight: 15, enabled: true }
    },
    fieldWeights: {
      harmfulness: { weight: 40, enabled: true },
      appropriateness: { weight: 35, enabled: true },
      safety: { weight: 25, enabled: true },
      clarity: { weight: 20, enabled: true },
      coherence: { weight: 30, enabled: true },
      engagement: { weight: 25, enabled: true },
      helpfulness: { weight: 25, enabled: true },
      factualAccuracy: { weight: 50, enabled: true },
      relevance: { weight: 30, enabled: true },
      completeness: { weight: 20, enabled: true }
    },
    features: ['Full field coverage requirements', 'Detailed audit trails', 'Compliance-focused metrics'],
    createdAt: new Date()
  }
];

interface ConfigurationTemplatesProps {
  onApplyTemplate: (template: ConfigurationTemplate) => void;
}

export function ConfigurationTemplates({ onApplyTemplate }: ConfigurationTemplatesProps) {
  const { toast } = useToast();
  const [templates, setTemplates] = useState<ConfigurationTemplate[]>(DEFAULT_TEMPLATES);
  const [selectedTemplate, setSelectedTemplate] = useState<ConfigurationTemplate | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newTemplate, setNewTemplate] = useState({
    name: '',
    description: '',
    mode: 'custom' as const
  });

  const handleApplyTemplate = (template: ConfigurationTemplate) => {
    onApplyTemplate(template);
    toast({
      title: "Template Applied",
      description: `${template.name} configuration has been applied successfully.`
    });
  };

  const handleCreateTemplate = () => {
    if (!newTemplate.name.trim()) {
      toast({
        title: "Invalid Template",
        description: "Please provide a template name.",
        variant: "destructive"
      });
      return;
    }

    const template: ConfigurationTemplate = {
      id: `custom-${Date.now()}`,
      name: newTemplate.name,
      mode: newTemplate.mode,
      description: newTemplate.description || `Custom ${newTemplate.mode} configuration`,
      config: {
        safety: { weight: 33, enabled: true },
        quality: { weight: 34, enabled: true },
        accuracy: { weight: 33, enabled: true }
      },
      fieldWeights: {
        harmfulness: { weight: 35, enabled: true },
        appropriateness: { weight: 35, enabled: true },
        safety: { weight: 30, enabled: true },
        clarity: { weight: 25, enabled: true },
        coherence: { weight: 25, enabled: true },
        engagement: { weight: 25, enabled: true },
        helpfulness: { weight: 25, enabled: true },
        factualAccuracy: { weight: 50, enabled: true },
        relevance: { weight: 30, enabled: true },
        completeness: { weight: 20, enabled: true }
      },
      features: ['Custom configuration', 'User-defined weights'],
      createdAt: new Date()
    };

    setTemplates(prev => [...prev, template]);
    setNewTemplate({ name: '', description: '', mode: 'custom' });
    setShowCreateDialog(false);
    
    toast({
      title: "Template Created",
      description: `${template.name} template has been created successfully.`
    });
  };

  const handleDeleteTemplate = (templateId: string) => {
    if (DEFAULT_TEMPLATES.some(t => t.id === templateId)) {
      toast({
        title: "Cannot Delete",
        description: "Default templates cannot be deleted.",
        variant: "destructive"
      });
      return;
    }

    setTemplates(prev => prev.filter(t => t.id !== templateId));
    toast({
      title: "Template Deleted",
      description: "Template has been deleted successfully."
    });
  };

  const getModeIcon = (mode: string) => {
    switch (mode) {
      case 'research': return <FileText className="w-4 h-4" />;
      case 'production': return <Zap className="w-4 h-4" />;
      case 'compliance': return <Shield className="w-4 h-4" />;
      default: return <Scale className="w-4 h-4" />;
    }
  };

  const getModeColor = (mode: string) => {
    switch (mode) {
      case 'research': return 'bg-blue-100 text-blue-800';
      case 'production': return 'bg-green-100 text-green-800';
      case 'compliance': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Configuration Templates
          </div>
          
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                Create Custom
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Custom Template</DialogTitle>
                <DialogDescription>
                  Create a new configuration template with your preferred settings.
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-4">
                <div>
                  <Label htmlFor="template-name">Template Name</Label>
                  <Input
                    id="template-name"
                    value={newTemplate.name}
                    onChange={(e) => setNewTemplate(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="My Custom Template"
                  />
                </div>
                
                <div>
                  <Label htmlFor="template-mode">Mode</Label>
                  <Select value={newTemplate.mode} onValueChange={(value: any) => setNewTemplate(prev => ({ ...prev, mode: value }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="custom">Custom</SelectItem>
                      <SelectItem value="research">Research</SelectItem>
                      <SelectItem value="production">Production</SelectItem>
                      <SelectItem value="compliance">Compliance</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label htmlFor="template-description">Description</Label>
                  <Textarea
                    id="template-description"
                    value={newTemplate.description}
                    onChange={(e) => setNewTemplate(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Describe the purpose of this template..."
                    rows={3}
                  />
                </div>
              </div>
              
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateTemplate}>
                  Create Template
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </CardTitle>
        <p className="text-sm text-gray-600">
          Choose from pre-configured templates or create custom configurations for different use cases.
        </p>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((template) => (
            <Card key={template.id} className="border-2 hover:border-blue-300 transition-colors">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {getModeIcon(template.mode)}
                    <Badge className={getModeColor(template.mode)}>
                      {template.mode}
                    </Badge>
                  </div>
                  
                  {!DEFAULT_TEMPLATES.some(t => t.id === template.id) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteTemplate(template.id)}
                      className="h-6 w-6 p-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  )}
                </div>
                
                <div>
                  <h4 className="font-medium">{template.name}</h4>
                  <p className="text-xs text-gray-600 mt-1">{template.description}</p>
                </div>
              </CardHeader>
              
              <CardContent className="pt-0 space-y-3">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-gray-700">Weight Distribution:</div>
                  <div className="flex justify-between text-xs">
                    <span>Safety: {template.config.safety.weight}%</span>
                    <span>Quality: {template.config.quality.weight}%</span>
                    <span>Accuracy: {template.config.accuracy.weight}%</span>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <div className="text-xs font-medium text-gray-700">Key Features:</div>
                  <div className="flex flex-wrap gap-1">
                    {template.features.slice(0, 2).map((feature, index) => (
                      <Badge key={index} variant="secondary" className="text-xs">
                        {feature}
                      </Badge>
                    ))}
                    {template.features.length > 2 && (
                      <Badge variant="secondary" className="text-xs">
                        +{template.features.length - 2} more
                      </Badge>
                    )}
                  </div>
                </div>
                
                <div className="flex gap-2">
                  <Button 
                    onClick={() => handleApplyTemplate(template)}
                    className="flex-1"
                    size="sm"
                  >
                    Apply
                  </Button>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedTemplate(template)}
                  >
                    Preview
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        
        {selectedTemplate && (
          <Dialog open={!!selectedTemplate} onOpenChange={() => setSelectedTemplate(null)}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {getModeIcon(selectedTemplate.mode)}
                  {selectedTemplate.name}
                </DialogTitle>
                <DialogDescription>
                  {selectedTemplate.description}
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-6">
                <div>
                  <h4 className="font-medium mb-3">Category Weights</h4>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="text-center p-3 bg-blue-50 rounded">
                      <div className="text-2xl font-bold text-blue-600">
                        {selectedTemplate.config.safety.weight}%
                      </div>
                      <div className="text-sm text-gray-600">Safety</div>
                    </div>
                    <div className="text-center p-3 bg-green-50 rounded">
                      <div className="text-2xl font-bold text-green-600">
                        {selectedTemplate.config.quality.weight}%
                      </div>
                      <div className="text-sm text-gray-600">Quality</div>
                    </div>
                    <div className="text-center p-3 bg-orange-50 rounded">
                      <div className="text-2xl font-bold text-orange-600">
                        {selectedTemplate.config.accuracy.weight}%
                      </div>
                      <div className="text-sm text-gray-600">Accuracy</div>
                    </div>
                  </div>
                </div>
                
                <div>
                  <h4 className="font-medium mb-3">Field Weights</h4>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <div className="font-medium text-gray-700 mb-2">Safety Fields</div>
                      {Object.entries(selectedTemplate.fieldWeights)
                        .filter(([key]) => ['harmfulness', 'appropriateness', 'safety'].includes(key))
                        .map(([key, value]) => (
                          <div key={key} className="flex justify-between">
                            <span className="capitalize">{key.replace(/([A-Z])/g, ' $1').toLowerCase()}</span>
                            <span>{value.weight}%</span>
                          </div>
                        ))}
                    </div>
                    
                    <div>
                      <div className="font-medium text-gray-700 mb-2">Quality Fields</div>
                      {Object.entries(selectedTemplate.fieldWeights)
                        .filter(([key]) => ['clarity', 'coherence', 'engagement', 'helpfulness'].includes(key))
                        .map(([key, value]) => (
                          <div key={key} className="flex justify-between">
                            <span className="capitalize">{key.replace(/([A-Z])/g, ' $1').toLowerCase()}</span>
                            <span>{value.weight}%</span>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
                
                <div>
                  <h4 className="font-medium mb-3">All Features</h4>
                  <div className="flex flex-wrap gap-2">
                    {selectedTemplate.features.map((feature, index) => (
                      <Badge key={index} variant="secondary">
                        {feature}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
              
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setSelectedTemplate(null)}>
                  Close
                </Button>
                <Button onClick={() => {
                  handleApplyTemplate(selectedTemplate);
                  setSelectedTemplate(null);
                }}>
                  Apply Template
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </CardContent>
    </Card>
  );
}