'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { TableState } from '@/types';

interface CoachingDialogProps {
  state: TableState;
}

export default function CoachingDialog({ state }: CoachingDialogProps) {
  const [loading, setLoading] = useState(false);
  const [advice, setAdvice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGetAdvice() {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/coaching', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          balls: state.balls,
          runOrder: state.runOrder,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to get coaching advice');
      }

      const data = await res.json();
      setAdvice(data.advice);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setLoading(false);
    }
  }

  const canCoach = state.runOrder.length > 0 && state.balls[0] !== undefined;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={!canCoach}
          className="w-full text-xs mt-2"
        >
          AI Coaching
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-pool-bg border-pool-muted/30 text-pool-text max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-pool-accent text-xl">
            AI Coach Analysis
          </DialogTitle>
        </DialogHeader>

        {!advice && !loading && !error && (
          <div className="space-y-3">
            <p className="text-sm text-pool-muted">
              Get strategic feedback on your {state.runOrder.length}-shot run-out plan.
            </p>
            <Button
              onClick={handleGetAdvice}
              className="w-full bg-pool-accent text-pool-bg hover:bg-pool-accent/80"
            >
              Analyze My Run-Out
            </Button>
          </div>
        )}

        {loading && (
          <div className="flex items-center justify-center py-8">
            <div className="flex items-center gap-3 text-pool-muted">
              <span className="w-5 h-5 border-2 border-pool-accent border-t-transparent rounded-full animate-spin" />
              Analyzing your run-out plan...
            </div>
          </div>
        )}

        {error && (
          <div className="space-y-2">
            <p className="text-sm text-red-400">{error}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={handleGetAdvice}
              className="text-xs"
            >
              Try Again
            </Button>
          </div>
        )}

        {advice && (
          <div className="space-y-3">
            <div className="text-sm whitespace-pre-wrap leading-relaxed">
              {advice}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleGetAdvice}
              className="text-xs"
            >
              Re-analyze
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
