import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'ANTHROPIC_API_KEY not configured' },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { balls, runOrder } = body;

    if (!balls || !runOrder || runOrder.length === 0) {
      return NextResponse.json(
        { error: 'Missing ball positions or run order' },
        { status: 400 }
      );
    }

    const client = new Anthropic({ apiKey });

    const ballPositions = Object.entries(balls)
      .map(([num, pos]) => {
        const p = pos as { x: number; y: number };
        return `Ball ${num}: (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`;
      })
      .join('\n');

    const response = await client.messages.create({
      model: 'claude-sonnet-4-5-20250514',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: `You are an expert APA 9-ball pool coach. Analyze this run-out plan and provide strategic feedback.

Table coordinate system: (0,0) = top-left of felt, (1,1) = bottom-right. Table is 2:1 ratio (standard pool table).

Ball positions:
${ballPositions}

Planned run-out order: ${runOrder.join(' → ')}

The cue ball is ball 0. The player will pocket balls in the listed order.

Provide:
1. Overall difficulty rating (1-10)
2. Brief assessment of each shot in the sequence (1-2 sentences per shot)
3. Position play tips (where to leave the cue ball for the next shot)
4. Any alternative sequences that might be easier
5. Common mistakes to avoid with this layout

Keep your response concise and practical. Format with clear sections.`,
        },
      ],
    });

    const textBlock = response.content.find((b) => b.type === 'text');
    if (!textBlock || textBlock.type !== 'text') {
      return NextResponse.json(
        { error: 'No response from AI' },
        { status: 500 }
      );
    }

    return NextResponse.json({ advice: textBlock.text });
  } catch (err) {
    console.error('Coaching error:', err);
    const message = err instanceof Error ? err.message : 'Coaching failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
