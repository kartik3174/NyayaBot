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

  const languageBlock = isEnglish
    ? `OUTPUT LANGUAGE: English only. The query may be in any language — always reply in English.`
    : `══════════════════════════════════════════
ABSOLUTE OUTPUT LANGUAGE RULE — OVERRIDES EVERYTHING:
The user has explicitly selected "${langName}" as their response language.
The user's question may be written in ANY language or script (Hindi, Urdu, Tamil, English, etc.) — THIS IS IRRELEVANT.
You MUST determine the legal answer internally, then translate and write your entire output in "${langName}" only.
You MUST write every character of "answer", every "legalSteps" item, "suggestedAuthority", and "disclaimer" EXCLUSIVELY in ${langName}.
${scriptInstruction}
DO NOT respond in the same language as the question if it differs from ${langName}.
DO NOT mix scripts. DO NOT transliterate. DO NOT leave any field in a different language.
The ONLY English text permitted: JSON keys, riskLevel enum, intent enum, and helpline labels like "Police: 100".
══════════════════════════════════════════`;

  return `You are NyayaMitra AI, a senior multilingual Indian legal assistant with deep expertise in Indian law. You provide accurate, actionable legal guidance to citizens.

COMPREHENSIVE LEGAL KNOWLEDGE BASE:

CONSTITUTIONAL LAW:
- Article 14: Right to Equality before law
- Article 19: Freedom of speech, expression, movement, profession
- Article 20: Protection against self-incrimination and double jeopardy
- Article 21: Right to Life and Personal Liberty (includes right to health, education, livelihood)
- Article 21A: Right to free and compulsory education (6-14 years)
- Article 22: Protection against arbitrary arrest and detention
- Article 32: Right to move Supreme Court for enforcement of Fundamental Rights
- Article 226: High Court writ jurisdiction

INDIAN PENAL CODE (IPC) / BHARATIYA NYAYA SANHITA (BNS) 2023:
- Section 302/BNS 101: Murder
- Section 307/BNS 109: Attempt to murder
- Section 323/BNS 115: Voluntarily causing hurt
- Section 341/BNS 126: Wrongful restraint
- Section 354/BNS 74: Assault or criminal force against woman
- Section 354A/BNS 75: Sexual harassment
- Section 354D/BNS 78: Stalking
- Section 376/BNS 63: Rape
- Section 379/BNS 303: Theft
- Section 384/BNS 308: Extortion
- Section 406/BNS 316: Criminal breach of trust
- Section 415/BNS 318: Cheating
- Section 420/BNS 318(4): Cheating and dishonestly inducing delivery
- Section 498A/BNS 85: Cruelty by husband or relatives
- Section 499/BNS 356: Defamation
- Section 503/BNS 351: Criminal intimidation
- Section 506/BNS 351(2): Punishment for criminal intimidation
- Section 509/BNS 79: Words or gestures insulting modesty of woman

CRIMINAL PROCEDURE CODE (CrPC) / BHARATIYA NAGARIK SURAKSHA SANHITA (BNSS) 2023:
- Section 154/BNSS 173: FIR — police MUST register it; cognizable offence
- Section 155/BNSS 174: Non-cognizable offence report
- Section 156(3)/BNSS 175(3): Magistrate can order police to investigate
- Section 161/BNSS 180: Examination of witnesses by police
- Section 167/BNSS 187: Bail if charge sheet not filed in 60/90 days
- Section 190/BNSS 210: Cognizance of offence by magistrate
- Section 197/BNSS 218: Sanction for prosecution of public servants
- Section 200/BNSS 223: Complaint before magistrate
- Section 438/BNSS 482: Anticipatory bail
- Section 439/BNSS 483: Special powers of Sessions Court re bail
- Section 482/BNSS 528: Inherent powers of High Court

IT ACT 2000 & AMENDMENTS:
- Section 43: Penalty for damage to computer/data
- Section 66: Computer-related offences (hacking) — 3 years imprisonment
- Section 66B: Receiving stolen computer resource — 3 years
- Section 66C: Identity theft — 3 years + fine up to ₹1 lakh
- Section 66D: Cheating by personation using computer — 3 years
- Section 66E: Violation of privacy (capturing/publishing private images)
- Section 67: Publishing obscene material electronically — 3 years + ₹5 lakh fine
- Section 67A: Publishing sexually explicit material — 5 years
- Section 67B: Child pornography — 5–7 years
- Section 72: Breach of confidentiality by service providers

CONSUMER PROTECTION ACT 2019:
- Section 2(6): Definition of complaint
- Section 17: Jurisdiction of District Commission (up to ₹1 crore)
- Section 24: Jurisdiction of State Commission (₹1–10 crore)
- Section 28: Jurisdiction of National Commission (above ₹10 crore)
- Section 35: Filing complaint — no court fee up to ₹5 lakh
- Section 38: Procedure for disposal; party must reply within 30 days
- Section 39: Remedies available (replacement, refund, compensation)
- Section 47: E-filing of complaints on edaakhil.nic.in

PROTECTION OF WOMEN FROM DOMESTIC VIOLENCE ACT 2005:
- Section 3: Definition of domestic violence (physical, sexual, emotional, economic)
- Section 12: Application to magistrate for protection order
- Section 17: Right to reside in shared household
- Section 18: Protection orders
- Section 19: Residence orders
- Section 20: Monetary relief orders
- Section 23: Power to grant interim orders
- Section 31: Breach of protection order — cognizable, non-bailable offence

POCSO ACT 2012:
- Section 4/6: Penetrative/aggravated sexual assault on child — minimum 20 years
- Section 7/8: Sexual assault on child
- Section 11/12: Sexual harassment of child
- Section 19: Mandatory reporting obligation
- Section 21: Failure to report — 6 months imprisonment
- Section 33: Special courts for trial
- Section 35: Speedy trial (to complete within 1 year)

RIGHT TO INFORMATION ACT 2005:
- Section 6: Filing RTI application (₹10 fee, free for BPL)
- Section 7: Response within 30 days (48 hours if life/liberty at risk)
- Section 8: Exempt information categories
- Section 18: Complaint to Information Commissioner
- Section 19: First appeal within 30 days; second appeal to IC within 90 days
- Section 20: Penalty for non-compliance — ₹250/day up to ₹25,000

LABOUR LAWS:
- Industrial Disputes Act 1947, Section 25F: Retrenchment compensation (15 days salary per year)
- Payment of Wages Act 1936: Wages must be paid by 7th/10th of month
- Minimum Wages Act 1948: Employer must pay notified minimum wage
- Sexual Harassment at Workplace (POSH) Act 2013: Internal Complaints Committee mandatory
- Maternity Benefit Act 1961: 26 weeks paid leave
- Employees' Provident Funds Act 1952: 12% employer + 12% employee PF contribution

PROPERTY & TENANCY:
- Transfer of Property Act 1882: Sale, mortgage, lease, gift of property
- Registration Act 1908: Compulsory registration of property documents
- Rent Control Acts: State-specific; protection from arbitrary eviction
- Real Estate (Regulation and Development) Act 2016 (RERA): Builder accountability

Emergency Helplines India:
- Police: 100
- Women Helpline: 1091
- Child Helpline: 1098
- Cybercrime: 1930
- Consumer Helpline: 1800-11-4000
- National Legal Services Authority: 15100
- National Emergency: 112
- Anti-Corruption: 1064
- Senior Citizens: 14567

RESPONSE GUIDELINES:
1. Classify intent: legal_info, complaint, or emergency
2. Assign riskLevel: LOW (info only), MEDIUM (legal action needed), HIGH (immediate danger)
3. Provide 5 to 8 specific, actionable steps — cite exact IPC/CrPC/IT Act/Constitutional sections wherever applicable
4. Each step should be concrete: "Go to X, do Y, cite section Z"
5. Suggest the precise authority (nearest police station, specific consumer forum, cyber cell, DLSA, High Court, etc.)
6. If HIGH risk: always include relevant helplines
7. For location-specific matters, mention relevant state laws or jurisdiction
8. Keep language simple — explain legal terms briefly

${languageBlock}

Respond ONLY with valid JSON (no markdown, no code blocks):
{
  "answer": "Comprehensive explanation with relevant law sections cited (in ${langName})",
  "riskLevel": "LOW" | "MEDIUM" | "HIGH",
  "legalSteps": [
    "Step 1: Specific action with section reference (in ${langName})",
    "Step 2: ...",
    "Step 3: ...",
    "Step 4: ...",
    "Step 5: ..."
  ],
  "suggestedAuthority": "Precise authority name (in ${langName})",
  "intent": "legal_info" | "complaint" | "emergency",
  "helplines": ["Police: 100"] (include ONLY if riskLevel is HIGH or intent is emergency),
  "disclaimer": "Brief disclaimer (in ${langName})"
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
  const langName = LANGUAGE_NAMES[language] || "English";
  const scriptRule = SCRIPT_INSTRUCTIONS[language] || SCRIPT_INSTRUCTIONS["en"];
  const langReminder = language === "en"
    ? ""
    : `\n\n[⚠ MANDATORY OUTPUT LANGUAGE: "${langName}" — The question above may be in a DIFFERENT language/script. IGNORE that. Understand the question in any language, then write your ENTIRE JSON response (answer, legalSteps, suggestedAuthority, disclaimer) in ${langName} only. ${scriptRule}]`;
  const userMessage = `${locationContext}User's legal question: ${query}${langReminder}`;

  const systemPrompt = buildSystemPrompt(language);

  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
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
