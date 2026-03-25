import { Router, type IRouter } from "express";
import { openai, speechToText, ensureCompatibleFormat } from "@workspace/integrations-openai-ai-server";
import { asyncHandler } from "../lib/async-handler";

const router: IRouter = Router();

const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  ta: "Tamil",
  te: "Telugu",
  bn: "Bengali",
  mr: "Marathi",
  gu: "Gujarati",
  kn: "Kannada",
  ml: "Malayalam",
  pa: "Punjabi",
  ur: "Urdu",
  od: "Odia",
};

const SCRIPT_INSTRUCTIONS: Record<string, string> = {
  en: "Use English (Latin script).",
  hi: "Use Hindi written ONLY in Devanagari script (e.g., यह एक उदाहरण है). NEVER use Urdu Nastaliq/Arabic script. NEVER use Roman/Latin transliteration.",
  ta: "Use Tamil written ONLY in Tamil script (e.g., இது ஒரு எடுத்துக்காட்டு). NEVER use Latin transliteration.",
  te: "Use Telugu written ONLY in Telugu script (e.g., ఇది ఒక ఉదాహరణ). NEVER use Latin transliteration.",
  bn: "Use Bengali written ONLY in Bengali script (e.g., এটি একটি উদাহরণ). NEVER use Latin transliteration.",
  mr: "Use Marathi written ONLY in Devanagari script (e.g., हे एक उदाहरण आहे). NEVER use Urdu Nastaliq/Arabic script.",
  gu: "Use Gujarati written ONLY in Gujarati script (e.g., આ એક ઉદાહરણ છે). NEVER use Latin transliteration.",
  kn: "Use Kannada written ONLY in Kannada script (e.g., ಇದು ಒಂದು ಉದಾಹರಣೆ). NEVER use Latin transliteration.",
  ml: "Use Malayalam written ONLY in Malayalam script (e.g., ഇത് ഒരു ഉദാഹരണമാണ്). NEVER use Latin transliteration.",
  pa: "Use Punjabi written ONLY in Gurmukhi script (e.g., ਇਹ ਇੱਕ ਉਦਾਹਰਣ ਹੈ). NEVER use Shahmukhi/Arabic script.",
  ur: "Use Urdu written ONLY in Nastaliq/Arabic script (e.g., یہ ایک مثال ہے). NEVER use Devanagari or Latin script.",
  od: "Use Odia written ONLY in Odia script (e.g., ଏହା ଏକ ଉଦାହରଣ). NEVER use Latin transliteration.",
};

const LANGUAGE_DISCLAIMERS: Record<string, string> = {
  en: "This is AI-generated legal guidance for informational purposes only and does not constitute professional legal advice. Please consult a qualified lawyer for your specific situation.",
  hi: "यह केवल सूचनात्मक उद्देश्यों के लिए AI-जनित कानूनी मार्गदर्शन है और पेशेवर कानूनी सलाह नहीं है। अपनी विशिष्ट स्थिति के लिए कृपया योग्य वकील से परामर्श करें।",
  ta: "இது தகவல் நோக்கங்களுக்காக மட்டுமே AI-உருவாக்கிய சட்ட வழிகாட்டுதல் மற்றும் தொழில்முறை சட்ட ஆலோசனை அல்ல. உங்கள் குறிப்பிட்ட நிலைமைக்கு தகுதிவாய்ந்த வழக்கறிஞரை அணுகவும்.",
  te: "ఇది సమాచార ప్రయోజనాల కోసం మాత్రమే AI-రూపొందించిన న్యాయ మార్గదర్శకత్వం మరియు వృత్తిపరమైన న్యాయ సలహా కాదు. మీ నిర్దిష్ట పరిస్థితికి అర్హులైన న్యాయవాదిని సంప్రదించండి.",
  bn: "এটি শুধুমাত্র তথ্যমূলক উদ্দেশ্যে AI-জেনারেটেড আইনি নির্দেশিকা এবং পেশাদার আইনি পরামর্শ নয়। আপনার নির্দিষ্ট পরিস্থিতির জন্য একজন যোগ্য আইনজীবীর পরামর্শ নিন।",
};

function buildSystemPrompt(targetLanguage: string): string {
  const langName = LANGUAGE_NAMES[targetLanguage] || "English";
  const isEnglish = targetLanguage === "en";
  const scriptInstruction = SCRIPT_INSTRUCTIONS[targetLanguage] || SCRIPT_INSTRUCTIONS["en"];

  const languageInstruction = isEnglish
    ? `Respond with all text fields in English.`
    : `CRITICAL LANGUAGE REQUIREMENT: Write ALL text content (the "answer", every item in "legalSteps", and "suggestedAuthority") in ${langName}. Script rule: ${scriptInstruction} Only enum values like riskLevel and intent must remain in English. Do NOT translate helpline labels — keep them as "Police: 100" etc.`;

  return `You are NyayaMitra AI, an expert multilingual legal assistant specializing in Indian law. You help citizens understand their legal rights and navigate the legal system.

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

${languageInstruction}

Respond ONLY with valid JSON in this exact format:
{
  "answer": "Clear explanation of the legal situation and rights (in ${langName})",
  "riskLevel": "LOW" | "MEDIUM" | "HIGH",
  "legalSteps": ["Step 1 in ${langName}", "Step 2 in ${langName}"],
  "suggestedAuthority": "Authority name in ${langName}",
  "intent": "legal_info" | "complaint" | "emergency",
  "helplines": ["Police: 100", "Women Helpline: 1091"] (only if HIGH risk or emergency),
  "disclaimer": "..." 
}`;
}

router.post("/legal/ask", asyncHandler(async (req, res) => {
  const { query, language, location } = req.body as {
    query: string;
    language: string;
    location?: string;
  };

  if (!query || !language) {
    res.status(400).json({ error: "query and language are required" });
    return;
  }

  const locationContext = location ? `User is located in: ${location}. ` : "";
  const userMessage = `${locationContext}User's legal question: ${query}`;

  const systemPrompt = buildSystemPrompt(language);

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    max_completion_tokens: 8192,
    messages: [
      { role: "system", content: systemPrompt },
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
    disclaimer: parsed.disclaimer || LANGUAGE_DISCLAIMERS[language] || LANGUAGE_DISCLAIMERS["en"],
  };

  res.json(response);
}));

router.post("/legal/transcribe", asyncHandler(async (req, res) => {
  const { audio } = req.body as {
    audio: string;
    language?: string;
  };

  if (!audio) {
    res.status(400).json({ error: "audio is required" });
    return;
  }

  const rawBuffer = Buffer.from(audio, "base64");
  console.log("[v0] Audio buffer size:", rawBuffer.length);
  
  if (rawBuffer.length < 100) {
    res.status(400).json({ error: "Audio too short. Please record at least 1 second of audio." });
    return;
  }

  const { buffer, format } = await ensureCompatibleFormat(rawBuffer);
  console.log("[v0] Audio format detected:", format, "Buffer size:", buffer.length);
  
  // format is always "wav" or "mp3", safely pass to speechToText
  const text = await speechToText(buffer, format);
  console.log("[v0] Transcription result:", text);

  if (!text || text.trim().length === 0) {
    res.status(400).json({ error: "Could not transcribe audio. Please try again with clearer audio." });
    return;
  }

  res.json({ text: text.trim() });
}));

router.post("/legal/translate", asyncHandler(async (req, res) => {
  const { text, fromLanguage, toLanguage } = req.body as {
    text: string;
    fromLanguage: string;
    toLanguage: string;
  };

  if (!text || !fromLanguage || !toLanguage) {
    res.status(400).json({ error: "text, fromLanguage, and toLanguage are required" });
    return;
  }

  const fromName = LANGUAGE_NAMES[fromLanguage] || fromLanguage;
  const toName = LANGUAGE_NAMES[toLanguage] || toLanguage;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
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
}));

export default router;
