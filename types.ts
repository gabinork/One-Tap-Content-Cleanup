export enum EnhancementPreset {
  CLEAN = 'Clean & Natural',
  WARM = 'Warm Social',
  CINEMATIC = 'Cinematic Tone',
  VIBRANT = 'Vibrant Commercial',
}

export enum AspectRatio {
  ORIGINAL = 'Original',
  SQUARE = '1:1',
  PORTRAIT = '9:16',
  LANDSCAPE = '16:9',
}

export interface GeneratedCaption {
  title: string;
  hashtags: string[];
  keywords: string[];
}

export interface MediaItem {
  id: string;
  file: File;
  originalPreview: string;
  processedPreview: string | null;
  status: 'idle' | 'processing' | 'completed' | 'failed';
  error?: string; // Reason for failure
  captions: GeneratedCaption | null;
  selectedPreset: EnhancementPreset;
  selectedRatio: AspectRatio;
}

export const PRESET_DESCRIPTIONS: Record<EnhancementPreset, string> = {
  [EnhancementPreset.CLEAN]: "Balance lighting, neutral colors, sharp details, remove noise.",
  [EnhancementPreset.WARM]: "Golden hour lighting, soft skin tones, cozy atmosphere, slight grain reduction.",
  [EnhancementPreset.CINEMATIC]: "High contrast, moody lighting, teal and orange shadows, dramatic depth.",
  [EnhancementPreset.VIBRANT]: "High saturation, bright exposure, commercial polish, pop colors.",
};