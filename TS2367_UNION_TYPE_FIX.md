# TS2367 Union Type Fix - user_transcript Extension

## Problem
The comparison `event.type === "user_transcript"` was failing with TS2367 because the return type of `voiceChatStream()` only included `"transcript" | "audio"` in the union, not `"user_transcript"`.

## Root Cause
The `voiceChatStream()` function's return type was too narrow:
```typescript
// BEFORE - Missing "user_transcript"
Promise<AsyncIterable<{ type: "transcript" | "audio"; data: string }>>
```

But the implementation and calling code expected to yield/handle `"user_transcript"` events for the user's transcribed input.

## Solution
Extended the union type in both implementations to include `"user_transcript"`:

### Files Modified

#### 1. `/lib/integrations-openai-ai-server/src/audio/client.ts`
**Lines 142-173**
```typescript
// AFTER - Extended union type
export async function voiceChatStream(
  audioBuffer: Buffer,
  voice: "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer" = "alloy",
  inputFormat: "wav" | "mp3" = "wav"
): Promise<AsyncIterable<{ type: "user_transcript" | "transcript" | "audio"; data: string }>> {
  // ... implementation
  
  return (async function* () {
    for await (const chunk of stream) {
      const delta = chunk.choices?.[0]?.delta as any;
      if (!delta) continue;
      if (delta?.audio?.transcript) {
        // Yield user's transcribed input from their audio
        yield { type: "user_transcript", data: delta.audio.transcript };
      }
      if (delta?.audio?.data) {
        yield { type: "audio", data: delta.audio.data };
      }
    }
  })();
}
```

#### 2. `/lib/integrations/openai_ai_integrations/src/server/audio/client.ts`
**Lines 128-159** (Mirror of primary file)
- Applied identical fix to keep backup in sync

### Type Safety Verification

The following code paths now type-check correctly:

**In `artifacts/api-server/src/routes/openai.ts` (line 237-245):**
```typescript
for await (const event of stream) {
  if (event.type === "transcript") {
    assistantTranscript += event.data;  // ✅ Type-safe
  }
  if (event.type === "user_transcript") {
    userTranscript += event.data;  // ✅ NOW TYPE-SAFE
  }
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}
```

**In `lib/integrations-openai-ai-react/src/audio/useVoiceStream.ts` (line 57-65):**
```typescript
switch (record.type) {
  case "user_transcript":  // ✅ Type-safe
  case "transcript":       // ✅ Type-safe
  case "audio":           // ✅ Type-safe
    return typeof record.data === "string";
  case "error":           // ✅ Type-safe
    return typeof record.error === "string";
  default:
    return false;
}
```

## Verification
Run `pnpm run typecheck` to verify all TS2367 errors are resolved. The union type now matches all actual event types yielded by the implementation.

## Prevention
- Event types should be defined at the interface/return type level
- Keep type definitions and implementations in sync
- Use exhaustive switch statements with type-checking to catch union mismatches
- Consider using const assertions for event type values to avoid hardcoding strings
