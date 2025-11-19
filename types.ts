export enum ProcessingState {
  IDLE = 'IDLE',
  UPLOADING = 'UPLOADING',
  PROCESSING = 'PROCESSING',
  COMPLETE = 'COMPLETE',
  ERROR = 'ERROR',
}

export interface OCRResult {
  original: string;
  corrected: string;
  confidence?: number;
}

export type FileType = 'image' | 'text';