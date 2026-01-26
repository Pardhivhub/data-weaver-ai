import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Sparkles } from 'lucide-react';

export interface AIModel {
  id: string;
  name: string;
  description: string;
  tier: 'fast' | 'balanced' | 'powerful';
}

export const AI_MODELS: AIModel[] = [
  {
    id: 'google/gemini-3-flash-preview',
    name: 'Gemini 3 Flash',
    description: 'Fast & efficient (default)',
    tier: 'fast',
  },
  {
    id: 'google/gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    description: 'Balanced speed & quality',
    tier: 'balanced',
  },
  {
    id: 'google/gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    description: 'Best for complex reasoning',
    tier: 'powerful',
  },
  {
    id: 'openai/gpt-5-mini',
    name: 'GPT-5 Mini',
    description: 'Strong performance, lower cost',
    tier: 'balanced',
  },
  {
    id: 'openai/gpt-5',
    name: 'GPT-5',
    description: 'Most powerful, highest quality',
    tier: 'powerful',
  },
];

interface ModelSelectorProps {
  value: string;
  onChange: (model: string) => void;
}

const tierColors = {
  fast: 'text-success',
  balanced: 'text-info',
  powerful: 'text-primary',
};

export function ModelSelector({ value, onChange }: ModelSelectorProps) {
  const selectedModel = AI_MODELS.find(m => m.id === value);

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-[200px] h-9 bg-sidebar border-border">
        <div className="flex items-center gap-2">
          <Sparkles className={`w-3.5 h-3.5 ${tierColors[selectedModel?.tier || 'fast']}`} />
          <SelectValue placeholder="Select model" />
        </div>
      </SelectTrigger>
      <SelectContent className="bg-popover border-border z-50">
        {AI_MODELS.map((model) => (
          <SelectItem key={model.id} value={model.id} className="cursor-pointer">
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className={`w-1.5 h-1.5 rounded-full ${
                  model.tier === 'fast' ? 'bg-success' : 
                  model.tier === 'balanced' ? 'bg-info' : 'bg-primary'
                }`} />
                <span className="font-medium">{model.name}</span>
              </div>
              <span className="text-xs text-muted-foreground ml-3.5">
                {model.description}
              </span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
