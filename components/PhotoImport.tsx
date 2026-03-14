'use client';

import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AnyBall, Position } from '@/types';

interface DetectedBall {
  ball: AnyBall;
  position: Position;
  confidence: number;
}

interface AnalysisResult {
  balls: DetectedBall[];
  overallConfidence: number;
}

interface PhotoImportProps {
  onLoadBalls: (balls: Partial<Record<AnyBall, Position>>) => void;
}

export default function PhotoImport({ onLoadBalls }: PhotoImportProps) {
  const [image, setImage] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<string>('image/jpeg');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be under 5MB');
      return;
    }

    // Validate type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError('Only JPG, PNG, and WebP images are supported');
      return;
    }

    setMediaType(file.type);
    setError(null);
    setResult(null);

    const reader = new FileReader();
    reader.onload = () => {
      setImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  }

  async function handleAnalyze() {
    if (!image) return;
    setAnalyzing(true);
    setError(null);

    try {
      // Extract base64 data from data URL
      const base64 = image.split(',')[1];
      const res = await fetch('/api/analyze-table', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64, mediaType }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Analysis failed');
      }

      const data: AnalysisResult = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  }

  function handleLoadOntoTable() {
    if (!result) return;
    const balls: Partial<Record<AnyBall, Position>> = {};
    for (const detected of result.balls) {
      balls[detected.ball] = detected.position;
    }
    onLoadBalls(balls);
  }

  function getConfidenceBadge(confidence: number) {
    if (confidence >= 80)
      return <Badge className="bg-green-600 text-white text-[10px]">{confidence}%</Badge>;
    if (confidence >= 50)
      return <Badge className="bg-yellow-600 text-white text-[10px]">{confidence}%</Badge>;
    return <Badge className="bg-red-600 text-white text-[10px]">{confidence}%</Badge>;
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm text-pool-muted font-mono uppercase tracking-wider">
        Photo Import
      </h3>

      <div>
        <input
          ref={fileRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp"
          onChange={handleFileChange}
          className="hidden"
        />
        <Button
          variant="outline"
          size="sm"
          onClick={() => fileRef.current?.click()}
          className="w-full text-xs"
        >
          Choose Photo
        </Button>
      </div>

      {image && (
        <div className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image}
            alt="Pool table photo"
            className="w-full rounded border border-pool-muted/30"
          />
          <Button
            size="sm"
            onClick={handleAnalyze}
            disabled={analyzing}
            className="w-full text-xs bg-pool-accent text-pool-bg hover:bg-pool-accent/80"
          >
            {analyzing ? (
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 border-2 border-pool-bg border-t-transparent rounded-full animate-spin" />
                Analyzing...
              </span>
            ) : (
              'Analyze Table'
            )}
          </Button>
        </div>
      )}

      {error && (
        <p className="text-xs text-red-400">{error}</p>
      )}

      {result && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-xs text-pool-muted">Confidence:</span>
            {getConfidenceBadge(result.overallConfidence)}
          </div>

          <div className="space-y-1 max-h-40 overflow-y-auto">
            {result.balls.map((b) => (
              <div
                key={b.ball}
                className="flex items-center justify-between text-xs px-2 py-1 rounded bg-pool-felt/20"
              >
                <span>Ball {b.ball}</span>
                {getConfidenceBadge(b.confidence)}
              </div>
            ))}
          </div>

          {result.overallConfidence < 50 && (
            <p className="text-xs text-yellow-400">
              Low confidence — consider adjusting positions manually after loading
            </p>
          )}

          <Button
            size="sm"
            onClick={handleLoadOntoTable}
            className="w-full text-xs bg-pool-accent text-pool-bg hover:bg-pool-accent/80"
          >
            Load onto Table
          </Button>
        </div>
      )}
    </div>
  );
}
