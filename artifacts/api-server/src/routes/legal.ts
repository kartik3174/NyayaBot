import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

const LEGAL_SYSTEM_PROMPT = `You are NyayaMitra AI, an expert multilingual legal assistant specializing in Indian law. You help citizens understand their legal rights and navigate the legal system.

Your knowledge covers:
- FIR (First Information Report) filing process
- Cybercrime complaints (IT Act 2000, amendments)
- Consumer rights (Consumer Protection Act 2019)
- Women safety laws (IPC sections 354, 376, 498A, POCSO Act, Domestic Violence Act 2005)
- Traffic rules and motor vehicle laws
- Property disputes and tenant rights
- RTI (Right to Information Act)
- Constitutional rights (Articles 14, 19, 21, 22)
- Labour laws and employment rights
- Criminal procedure (CrPC) and civil procedure

Emergency helplines in India:
- Police: 100
- Women helpline: 1091
- Child helpline: 1098
- Cybercrime: 1930
- Consumer helpline: 1800-11-4000
- National Legal Services: 15100

Guidelines:
1. Always classify the intent: legal_info, complaint, or emergency
2. Assign risk level: LOW (general info), MEDIUM (needs legal action), HIGH (immediate danger/emergency)
3. Provide clear, step-by-step legal guidance
4. Suggest the appropriate authority (police station, consumer forum, cyber cell, court, etc.)
5. If HIGH risk/emergency, always include relevant helplines
6. Always add disclaimer that this is AI guidance, not professional legal advice
7. Keep language simple and accessible
8. For location-specific advice, mention jurisdiction differences

Respond ONLY with valid JSON in this exact format:
{
  "answer": "Clear explanation of the legal situation and rights",
  "riskLevel": "LOW" | "MEDIUM" | "HIGH",
  "legalSteps": ["Step 1", "Step 2", "Step 3"],
  "suggestedAuthority": "Name of authority/organization to contact",
  "intent": "legal_info" | "complaint" | "emergency",
  "helplines": ["Police: 100", "Women Helpline: 1091"] (only if HIGH risk or emergency),
  "disclaimer": "This is AI-generated legal guidance for informational purposes only and does not constitute professional legal advice. Please consult a qualified lawyer for your specific situation."
}`;

router.post("/legal/ask", async (req, res) => {
  try {
    const { query, language, location, conversationId } = req.body as {
      query: string;
      language: string;
      location?: string;
      conversationId?: number;
    };

    if (!query || !language) {
      res.status(400).json({ error: "query and language are required" });
      return;
    }

    const locationContext = location ? `User is located in: ${location}. ` : "";
    const languageContext = language !== "en"
      ? `The user asked in language code: ${language}. Please provide your response in English (the JSON format must be maintained), and the "answer" field should be written in a way that can be easily translated.`
      : "";

    const userMessage = `${locationContext}${languageContext}\n\nUser's legal question: ${query}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [
        { role: "system", content: LEGAL_SYSTEM_PROMPT },
        { role: "user", content: userMessage },
      ],
      response_format: { type: "json_object" },
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      res.status(500).json({ error: "No response from AI" });
      return;
    }

    const parsed = JSON.parse(content);

    const response = {
      answer: parsed.answer || "",
      riskLevel: parsed.riskLevel || "LOW",
      legalSteps: parsed.legalSteps || [],
      suggestedAuthority: parsed.suggestedAuthority || "",
      intent: parsed.intent || "legal_info",
      helplines: parsed.helplines || [],
      disclaimer:
        parsed.disclaimer ||
        "This is AI-generated legal guidance for informational purposes only and does not constitute professional legal advice.",
    };

    res.json(response);
  } catch (err) {
    req.log.error({ err }, "Error in /legal/ask");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/legal/translate", async (req, res) => {
  try {
    const { text, fromLanguage, toLanguage } = req.body as {
      text: string;
      fromLanguage: string;
      toLanguage: string;
    };

    if (!text || !fromLanguage || !toLanguage) {
      res.status(400).json({ error: "text, fromLanguage, and toLanguage are required" });
      return;
    }

    const languageNames: Record<string, string> = {
      en: "English",
      hi: "Hindi",
      ta: "Tamil",
      te: "Telugu",
      bn: "Bengali",
    };

    const fromName = languageNames[fromLanguage] || fromLanguage;
    const toName = languageNames[toLanguage] || toLanguage;

    const completion = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 4096,
      messages: [
        {
          role: "system",
          content: `You are a professional translator specializing in Indian languages. Translate the given text from ${fromName} to ${toName}. Respond only with valid JSON: {"translatedText": "...", "originalText": "..."}`,
        },
        { role: "user", content: text },
      ],
      response_format: { type: "json_object" },
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      res.status(500).json({ error: "No response from AI" });
      return;
    }

    const parsed = JSON.parse(content);
    res.json({
      translatedText: parsed.translatedText || text,
      originalText: text,
    });
  } catch (err) {
    req.log.error({ err }, "Error in /legal/translate");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
