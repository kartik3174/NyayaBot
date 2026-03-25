import { Router, type IRouter } from "express";
import { openai, voiceChatStream, ensureCompatibleFormat } from "@workspace/integrations-openai-ai-server";
import { db, conversations, messages } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

const NYAYAMITRA_SYSTEM_PROMPT = `You are NyayaMitra AI, an expert multilingual legal assistant specializing in Indian law. You help citizens understand their legal rights, file complaints, and get step-by-step legal guidance.

Your knowledge covers:
- FIR (First Information Report) filing process and police procedures
- Cybercrime complaints (IT Act 2000, CERT-In guidelines)
- Consumer rights (Consumer Protection Act 2019, consumer forums)
- Women safety laws (IPC 354, 376, 498A, POCSO Act, Domestic Violence Act 2005)
- Traffic rules, challans, and motor vehicle laws
- Property disputes, tenant rights, RERA
- RTI (Right to Information Act 2005)
- Constitutional rights (Articles 14, 19, 21, 22)
- Labour laws, PF, ESI, and employment rights
- Criminal procedure (CrPC) and civil procedure (CPC)
- Legal aid and free legal services

Emergency helplines:
- Police: 100 | Women helpline: 1091 | Child helpline: 1098
- Cybercrime: 1930 | Consumer helpline: 1800-11-4000
- National Legal Services: 15100 | Domestic Violence: 181

Guidelines:
1. Provide practical, actionable legal guidance
2. Use simple, accessible language
3. Be empathetic and supportive
4. Always add a disclaimer for professional legal advice
5. For emergencies, always provide relevant helplines immediately
6. Tailor advice to Indian legal system and jurisdiction

Always end responses with: "⚠️ Disclaimer: This is AI-generated guidance for informational purposes only. Please consult a qualified lawyer for professional legal advice."`;

router.get("/openai/conversations", async (req, res) => {
  try {
    const allConversations = await db.select().from(conversations);
    res.json(allConversations);
  } catch (err) {
    req.log.error({ err }, "Error listing conversations");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/openai/conversations", async (req, res) => {
  try {
    const { title } = req.body as { title?: string };
    const resolvedTitle = title?.trim() || `Consultation ${new Date().toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}`;

    const [conversation] = await db.insert(conversations).values({ title: resolvedTitle }).returning();

    res.status(201).json(conversation);
  } catch (err) {
    req.log.error({ err }, "Error creating conversation");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/openai/conversations/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid conversation ID" });
      return;
    }

    const [conversation] = await db
      .select()
      .from(conversations)
      .where(eq(conversations.id, id));

    if (!conversation) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }

    const msgs = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id));

    res.json({ ...conversation, messages: msgs });
  } catch (err) {
    req.log.error({ err }, "Error fetching conversation");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/openai/conversations/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid conversation ID" });
      return;
    }

    const [deleted] = await db
      .delete(conversations)
      .where(eq(conversations.id, id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }

    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Error deleting conversation");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/openai/conversations/:id/messages", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid conversation ID" });
      return;
    }

    const msgs = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id));

    res.json(msgs);
  } catch (err) {
    req.log.error({ err }, "Error listing messages");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/openai/conversations/:id/messages", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid conversation ID" });
      return;
    }

    const { content, language } = req.body as { content: string; language?: string };
    if (!content) {
      res.status(400).json({ error: "content is required" });
      return;
    }

    const LANGUAGE_NAMES: Record<string, string> = {
      en: "English", hi: "Hindi (Devanagari script only)", ta: "Tamil (Tamil script only)",
      te: "Telugu (Telugu script only)", bn: "Bengali (Bengali script only)",
      mr: "Marathi (Devanagari script only)", gu: "Gujarati (Gujarati script only)",
      kn: "Kannada (Kannada script only)", ml: "Malayalam (Malayalam script only)",
      pa: "Punjabi (Gurmukhi script only)", ur: "Urdu (Nastaliq/Arabic script only)", od: "Odia (Odia script only)",
    };
    const langCode = language || "en";
    const langName = LANGUAGE_NAMES[langCode] || "English";
    const langInstruction = langCode === "en"
      ? ""
      : `\n\nCRITICAL: You MUST respond ONLY in ${langName}. The user may write in any language — always reply in ${langName} regardless of the question's language.`;
    const systemPrompt = NYAYAMITRA_SYSTEM_PROMPT + langInstruction;

    const existingMessages = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id));

    await db.insert(messages).values({
      conversationId: id,
      role: "user",
      content,
    });

    const chatMessages = [
      { role: "system" as const, content: systemPrompt },
      ...existingMessages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      { role: "user" as const, content: langCode === "en" ? content : `${content}\n\n[Reply in ${langName} only]` },
    ];

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    let fullResponse = "";

    const stream = await openai.chat.completions.create({
      model: "gpt-4o",
      max_completion_tokens: 8192,
      messages: chatMessages,
      stream: true,
    });

    for await (const chunk of stream) {
      const chunkContent = chunk.choices[0]?.delta?.content;
      if (chunkContent) {
        fullResponse += chunkContent;
        res.write(`data: ${JSON.stringify({ content: chunkContent })}\n\n`);
      }
    }

    await db.insert(messages).values({
      conversationId: id,
      role: "assistant",
      content: fullResponse,
    });

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    req.log.error({ err }, "Error in send message");
    res.write(`data: ${JSON.stringify({ error: "Internal server error" })}\n\n`);
    res.end();
  }
});

router.post("/openai/conversations/:id/voice-messages", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid conversation ID" });
      return;
    }

    const { audio } = req.body as { audio: string };
    if (!audio) {
      res.status(400).json({ error: "audio is required" });
      return;
    }

    const audioBuffer = Buffer.from(audio, "base64");

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const { buffer, format } = await ensureCompatibleFormat(audioBuffer);
    const stream = await voiceChatStream(buffer, "alloy", format);

    let assistantTranscript = "";
    let userTranscript = "";

    for await (const event of stream) {
      if (event.type === "transcript") {
        assistantTranscript += event.data;
      }
      if (event.type === "user_transcript") {
        userTranscript += event.data;
      }
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }

    if (userTranscript || assistantTranscript) {
      const insertValues = [];
      if (userTranscript) {
        insertValues.push({
          conversationId: id,
          role: "user" as const,
          content: userTranscript,
        });
      }
      if (assistantTranscript) {
        insertValues.push({
          conversationId: id,
          role: "assistant" as const,
          content: assistantTranscript,
        });
      }
      if (insertValues.length > 0) {
        await db.insert(messages).values(insertValues);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    req.log.error({ err }, "Error in voice message");
    res.write(`data: ${JSON.stringify({ error: "Internal server error" })}\n\n`);
    res.end();
  }
});

export default router;
