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
    const { image, mediaType } = body;

    if (!image || !mediaType) {
      return NextResponse.json(
        { error: 'Missing image or mediaType' },
        { status: 400 }
      );
    }

    const client = new Anthropic({ apiKey });

    const response = await client.messages.create({
      model: 'claude-sonnet-4-5-20250514',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: mediaType as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif',
                data: image,
              },
            },
            {
              type: 'text',
              text: `Analyze this pool table image and identify the positions of all visible billiard balls (numbered 0-9, where 0 is the cue ball).

Return ONLY a JSON object with this exact structure:
{
  "balls": [
    { "ball": <number 0-9>, "x": <0-1 normalized>, "y": <0-1 normalized>, "confidence": <0-100> }
  ],
  "overallConfidence": <0-100>
}

Coordinate system:
- x: 0 = left edge of felt, 1 = right edge of felt
- y: 0 = top edge of felt, 1 = bottom edge of felt
- The table is oriented landscape (wider than tall, 2:1 ratio)

Important:
- Only include balls you can clearly identify
- The cue ball (0) is the white ball with no number
- Ball 9 is yellow with a stripe
- Confidence should reflect how certain you are about both identification and position
- Return ONLY the JSON, no other text`,
            },
          ],
        },
      ],
    });

    // Extract text from response
    const textBlock = response.content.find((b) => b.type === 'text');
    if (!textBlock || textBlock.type !== 'text') {
      return NextResponse.json(
        { error: 'No text response from AI' },
        { status: 500 }
      );
    }

    // Parse JSON from response (handle potential markdown code blocks)
    let jsonStr = textBlock.text.trim();
    if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
    }

    const parsed = JSON.parse(jsonStr);

    // Validate and transform
    const result = {
      balls: (parsed.balls || []).map((b: { ball: number; x: number; y: number; confidence: number }) => ({
        ball: Math.max(0, Math.min(9, Math.round(b.ball))),
        position: {
          x: Math.max(0, Math.min(1, b.x)),
          y: Math.max(0, Math.min(1, b.y)),
        },
        confidence: Math.max(0, Math.min(100, Math.round(b.confidence))),
      })),
      overallConfidence: Math.max(0, Math.min(100, Math.round(parsed.overallConfidence || 50))),
    };

    return NextResponse.json(result);
  } catch (err) {
    console.error('Analyze table error:', err);
    const message = err instanceof Error ? err.message : 'Analysis failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
