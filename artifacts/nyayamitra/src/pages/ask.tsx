import { useState, useRef, useCallback, useEffect } from "react";
import { Layout } from "@/components/layout";
import { LegalResponseCard } from "@/components/legal-response-card";
import { useAskLegal, LegalAskResponse } from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Shield,
  Sparkles,
  MapPin,
  Languages,
  Mic,
  MicOff,
  Loader2,
  LocateFixed,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";

const SCRIPT_RANGES: Record<string, RegExp> = {
  hi: /[\u0900-\u097F]/,
  mr: /[\u0900-\u097F]/,
  ta: /[\u0B80-\u0BFF]/,
  te: /[\u0C00-\u0C7F]/,
  bn: /[\u0980-\u09FF]/,
  gu: /[\u0A80-\u0AFF]/,
  kn: /[\u0C80-\u0CFF]/,
  ml: /[\u0D00-\u0D7F]/,
  pa: /[\u0A00-\u0A7F]/,
  ur: /[\u0600-\u06FF\u0750-\u077F]/,
  od: /[\u0B00-\u0B7F]/,
};

function detectScriptMismatch(query: string, langCode: string): boolean {
  if (langCode === "en") return false;
  const expected = SCRIPT_RANGES[langCode];
  if (!expected) return false;
  if (expected.test(query)) return false;
  const hasAnyNonLatin = Object.values(SCRIPT_RANGES).some((r) => r.test(query));
  return hasAnyNonLatin;
}

const LANGUAGES = [
  { code: "en", label: "English", nativeName: "English", flag: "🇬🇧" },
  { code: "hi", label: "हिंदी (Hindi)", nativeName: "हिंदी", flag: "🇮🇳" },
  { code: "ta", label: "தமிழ் (Tamil)", nativeName: "தமிழ்", flag: "🇮🇳" },
  { code: "te", label: "తెలుగు (Telugu)", nativeName: "తెలుగు", flag: "🇮🇳" },
  { code: "bn", label: "বাংলা (Bengali)", nativeName: "বাংলা", flag: "🇮🇳" },
  { code: "mr", label: "मराठी (Marathi)", nativeName: "मराठी", flag: "🇮🇳" },
  { code: "gu", label: "ગુજરાતી (Gujarati)", nativeName: "ગુજરાતી", flag: "🇮🇳" },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)", nativeName: "ಕನ್ನಡ", flag: "🇮🇳" },
  { code: "ml", label: "മലയാളം (Malayalam)", nativeName: "മലയാളം", flag: "🇮🇳" },
  { code: "pa", label: "ਪੰਜਾਬੀ (Punjabi)", nativeName: "ਪੰਜਾਬੀ", flag: "🇮🇳" },
  { code: "ur", label: "اردو (Urdu)", nativeName: "اردو", flag: "🇵🇰" },
  { code: "od", label: "ଓଡ଼ିଆ (Odia)", nativeName: "ଓଡ଼ିଆ", flag: "🇮🇳" },
];

const formSchema = z.object({
  query: z.string().min(5, "Please describe your situation in more detail (min 5 chars)."),
  language: z.enum(["en", "hi", "ta", "te", "bn", "mr", "gu", "kn", "ml", "pa", "ur", "od"] as const),
  location: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

function inferCaseType(response: LegalAskResponse): string {
  const text = `${response.suggestedAuthority ?? ""} ${response.intent ?? ""}`.toLowerCase();
  if (text.includes("cyber")) return "cybercrime";
  if (text.includes("consumer")) return "consumer";
  if (text.includes("domestic")) return "domestic_violence";
  if (text.includes("traffic") || text.includes("motor")) return "traffic";
  if (text.includes("property") || text.includes("tenant") || text.includes("rent")) return "property";
  if (response.intent === "complaint" || response.intent === "emergency") return "fir";
  return "other";
}

export default function Ask() {
  const askMutation = useAskLegal();
  const [, navigate] = useLocation();
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [submittedData, setSubmittedData] = useState<{ query: string; location: string } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      query: "",
      language: "en",
      location: "",
    },
    mode: "onBlur",
  });

  const selectedLanguage = form.watch("language");
  const queryValue = form.watch("query");
  const selectedLangObj = LANGUAGES.find((l) => l.code === selectedLanguage) ?? LANGUAGES[0];
  const hasScriptMismatch = queryValue.length > 5 && detectScriptMismatch(queryValue, selectedLanguage);

  const detectLocation = useCallback(async () => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser.");
      return;
    }
    setLocationLoading(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
            { headers: { "Accept-Language": "en" } }
          );
          const data = await resp.json() as {
            address?: {
              state?: string;
              city?: string;
              town?: string;
              county?: string;
              village?: string;
            };
          };
          const addr = data.address ?? {};
          const city = addr.city ?? addr.town ?? addr.village ?? addr.county ?? "";
          const state = addr.state ?? "";
          const location = city && state ? `${city}, ${state}` : state || city;
          if (location) {
            form.setValue("location", location, { shouldValidate: false });
          } else {
            setLocationError("Could not determine your location name. Please enter manually.");
          }
        } catch {
          setLocationError("Failed to get location details. Please enter manually.");
        } finally {
          setLocationLoading(false);
        }
      },
      (err) => {
        setLocationLoading(false);
        if (err.code === 1) {
          setLocationError("Location access denied. Please enter your state/city manually.");
        } else {
          setLocationError("Unable to get your location. Please enter manually.");
        }
      },
      { timeout: 10000 }
    );
  }, [form]);

  useEffect(() => {
    detectLocation();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = (data: FormValues) => {
    setSubmittedData({ query: data.query, location: data.location ?? "" });
    askMutation.mutate({ data });
  };

  const handleFileComplaint = useCallback(() => {
    if (!askMutation.data || !submittedData) return;
    const response = askMutation.data;
    const title = submittedData.query.length > 80
      ? submittedData.query.slice(0, 77) + "…"
      : submittedData.query;
    const stepsText = response.legalSteps?.length
      ? `\n\nRecommended Steps:\n${response.legalSteps.map((s, i) => `${i + 1}. ${s}`).join("\n")}`
      : "";
    const authorityText = response.suggestedAuthority
      ? `\n\nSuggested Authority: ${response.suggestedAuthority}`
      : "";
    const description = `Original Query:\n${submittedData.query}\n\nAI Legal Assessment:\n${response.answer}${stepsText}${authorityText}`;
    const prefill = {
      title,
      description,
      caseType: inferCaseType(response),
      riskLevel: response.riskLevel ?? "LOW",
      location: submittedData.location,
    };
    sessionStorage.setItem("nyayamitra_complaint_prefill", JSON.stringify(prefill));
    navigate("/new-case");
  }, [askMutation.data, submittedData, navigate]);

  const startRecording = useCallback(async () => {
    setVoiceError(null);
    chunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Pick best supported MIME type
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg", "audio/mp4"]
        .find((m) => MediaRecorder.isTypeSupported(m)) ?? "";

      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        // Stop all mic tracks
        stream.getTracks().forEach((t) => t.stop());

        const blob = new Blob(chunksRef.current, { type: mimeType || "audio/webm" });
        if (blob.size < 100) {
          setIsTranscribing(false);
          setVoiceError("No audio captured. Please try again.");
          return;
        }

        setIsTranscribing(true);
        try {
          // Convert blob → base64
          const arrayBuffer = await blob.arrayBuffer();
          const uint8 = new Uint8Array(arrayBuffer);
          let binary = "";
          for (let i = 0; i < uint8.byteLength; i++) binary += String.fromCharCode(uint8[i]);
          const base64 = btoa(binary);

          console.log("[v0] Sending audio for transcription, size:", base64.length);

          const resp = await fetch("/api/legal/transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ audio: base64, language: selectedLanguage }),
          });

          console.log("[v0] Transcription response status:", resp.status);

          if (!resp.ok) {
            const errorData = await resp.json() as { error?: string };
            throw new Error(errorData.error || `Server error ${resp.status}`);
          }
          
          const data = await resp.json() as { text?: string };
          const { text } = data;

          if (text && text.trim()) {
            const existing = form.getValues("query").trim();
            form.setValue("query", existing ? `${existing} ${text.trim()}` : text.trim(), {
              shouldValidate: false,
            });
            setVoiceError(null);
          } else {
            setVoiceError("Could not understand audio. Please try again.");
          }
        } catch (err) {
          console.error("[v0] Transcription error:", err);
          const msg = err instanceof Error ? err.message : "Unknown error";
          setVoiceError(msg || "Transcription failed. Please try again or type your query.");
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      setIsListening(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      if (msg.includes("Permission") || msg.includes("denied") || msg.includes("NotAllowed")) {
        setVoiceError("Microphone access denied. Please allow microphone permission and try again.");
      } else {
        setVoiceError("Could not access microphone. Please check your browser settings.");
      }
    }
  }, [selectedLanguage, form]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
  }, []);

  const toggleListening = () => {
    if (isListening) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  return (
    <Layout>
      <div className="flex-1 overflow-y-auto p-4 md:p-8 scroll-smooth">
        <div className="max-w-4xl mx-auto">

          <div className="mb-12 text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-primary/20 to-secondary/20 text-primary mb-6 border border-primary/30 shadow-2xl shadow-primary/20">
              <Shield className="w-10 h-10" />
            </div>
            <h1 className="text-4xl md:text-5xl font-display font-bold mb-3 bg-gradient-to-r from-primary via-secondary to-primary bg-clip-text text-transparent">
              Direct Legal Query
            </h1>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto leading-relaxed">
              Describe your legal situation in detail. Choose your preferred language, and our AI will provide guidance in that language with jurisdiction-specific insights.
            </p>
          </div>

          <AnimatePresence mode="wait">
            {!askMutation.data && !askMutation.isPending && (
              <motion.form
                key="form"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onSubmit={form.handleSubmit(onSubmit)}
                className="bg-card border border-primary/20 rounded-3xl p-8 md:p-12 shadow-2xl shadow-primary/10 space-y-8 relative overflow-hidden backdrop-blur-sm"
              >
                <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 rounded-full blur-[100px] pointer-events-none" />
                <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-secondary/5 rounded-full blur-[80px] pointer-events-none" />

                {/* Language + Location */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
                  <div className="space-y-3">
                    <label className="text-sm font-semibold tracking-wider text-foreground flex items-center gap-2 uppercase">
                      <Languages className="w-4 h-4 text-primary" />
                      Response Language
                    </label>
                    <div className="relative">
                      <select
                        {...form.register("language")}
                        className="w-full bg-background/60 border-2 border-primary/30 rounded-2xl px-5 py-4 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 transition-all appearance-none cursor-pointer font-medium text-foreground hover:border-primary/50"
                      >
                        {LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.label}
                          </option>
                        ))}
                      </select>
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-primary pointer-events-none">▼</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      AI will respond in <span className="text-primary font-semibold">{selectedLangObj.nativeName}</span> {selectedLangObj.flag}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <label className="text-sm font-semibold tracking-wider text-foreground flex items-center gap-2 uppercase">
                      <MapPin className="w-4 h-4 text-secondary" />
                      Location (State / City)
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        {...form.register("location")}
                        placeholder={locationLoading ? "Detecting location…" : "e.g., Mumbai, Maharashtra"}
                        disabled={locationLoading}
                        className="w-full bg-background/60 border-2 border-secondary/30 rounded-2xl px-5 py-4 pr-14 focus:outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/30 transition-all font-medium placeholder:text-muted-foreground/40 hover:border-secondary/50 disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={detectLocation}
                        disabled={locationLoading}
                        title="Auto-detect my location"
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-xl text-secondary hover:bg-secondary/15 transition-all disabled:opacity-50"
                      >
                        {locationLoading ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <LocateFixed className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                    {locationError ? (
                      <p className="text-xs text-amber-400 leading-relaxed">{locationError}</p>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        {locationLoading ? "Detecting your location…" : "Auto-detected · edit if needed · used for jurisdiction-specific guidance"}
                      </p>
                    )}
                  </div>
                </div>

                {/* Textarea + Voice */}
                <div className="space-y-4 relative z-10">
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <label className="text-sm font-semibold tracking-wider text-foreground uppercase">
                      Describe Your Situation
                    </label>

                    <button
                      type="button"
                      onClick={toggleListening}
                      disabled={isTranscribing}
                      title={isListening ? "Stop recording" : `Record in ${selectedLangObj.nativeName}`}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all border-2 disabled:opacity-50 tracking-wider uppercase ${
                        isListening
                          ? "bg-red-500/20 border-red-400 text-red-400 shadow-lg shadow-red-500/20"
                          : isTranscribing
                          ? "bg-yellow-500/20 border-yellow-400 text-yellow-400 shadow-lg shadow-yellow-500/20"
                          : "bg-primary/15 border-primary/50 text-primary hover:bg-primary/25 hover:border-primary shadow-lg shadow-primary/10"
                      }`}
                    >
                      {isTranscribing ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Transcribing
                        </>
                      ) : isListening ? (
                        <>
                          <MicOff className="w-4 h-4" />
                          Stop
                        </>
                      ) : (
                        <>
                          <Mic className="w-4 h-4" />
                          Speak
                        </>
                      )}
                    </button>
                  </div>

                  {/* Listening indicator */}
                  <AnimatePresence>
                    {isListening && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="flex items-center gap-4 px-5 py-4 bg-red-500/15 border-2 border-red-500/40 rounded-2xl backdrop-blur-sm"
                      >
                        <div className="flex gap-1.5">
                          {[0, 1, 2].map((i) => (
                            <span
                              key={i}
                              className="w-2 h-5 bg-gradient-to-t from-red-400 to-red-300 rounded-full animate-bounce"
                              style={{ animationDelay: `${i * 0.15}s` }}
                            />
                          ))}
                        </div>
                        <span className="text-sm text-red-400 font-semibold">
                          Recording in {selectedLangObj.nativeName}… Click Stop when done
                        </span>
                      </motion.div>
                    )}
                    {isTranscribing && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="flex items-center gap-3 px-5 py-4 bg-yellow-500/15 border-2 border-yellow-500/40 rounded-2xl backdrop-blur-sm"
                      >
                        <Loader2 className="w-4 h-4 text-yellow-400 animate-spin shrink-0" />
                        <span className="text-sm text-yellow-400 font-semibold">
                          Converting speech to text…
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="relative group">
                    <textarea
                      {...form.register("query")}
                      placeholder="E.g., My landlord is refusing to return my security deposit after I moved out. What are my legal options?"
                      className="w-full bg-background/60 border-2 border-primary/20 rounded-2xl p-5 min-h-[180px] focus:outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/20 transition-all resize-y text-base leading-relaxed placeholder:text-muted-foreground/50 hover:border-primary/40 font-medium"
                    />
                    {isListening && (
                      <div className="absolute bottom-5 right-5">
                        <Mic className="w-5 h-5 text-red-400 animate-pulse" />
                      </div>
                    )}
                  </div>

                  {voiceError && (
                    <motion.p 
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="text-sm text-red-400 flex items-center gap-2 bg-red-500/10 px-4 py-3 rounded-lg border border-red-500/20"
                    >
                      <MicOff className="w-4 h-4 shrink-0" /> {voiceError}
                    </motion.p>
                  )}

                  <AnimatePresence>
                    {hasScriptMismatch && (
                      <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/30 px-4 py-3 rounded-lg text-sm text-amber-400"
                      >
                        <Languages className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>
                          Your question appears to be written in a different script. The AI will still understand it and respond in <strong>{selectedLangObj.nativeName}</strong> as selected.
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  {form.formState.errors.query && (
                    <motion.p 
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="text-destructive text-sm font-medium flex items-center gap-2 bg-destructive/10 px-4 py-3 rounded-lg border border-destructive/20"
                    >
                      {form.formState.errors.query.message}
                    </motion.p>
                  )}
                </div>

                <div className="pt-6 relative z-10">
                  <button
                    type="submit"
                    disabled={askMutation.isPending || isTranscribing}
                    className="w-full flex items-center justify-center gap-3 bg-gradient-to-r from-primary via-secondary to-primary text-background font-display font-bold text-lg py-5 rounded-2xl shadow-xl shadow-primary/30 hover:shadow-2xl hover:shadow-primary/50 transition-all active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none tracking-wider uppercase"
                  >
                    <Sparkles className="w-5 h-5" />
                    Analyze & Get Guidance
                  </button>
                </div>
              </motion.form>
            )}

            {askMutation.isPending && (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center py-20"
              >
                <div className="relative">
                  <div className="w-24 h-24 border-4 border-primary/20 rounded-full animate-spin border-t-primary" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Shield className="w-8 h-8 text-primary animate-pulse" />
                  </div>
                </div>
                <h3 className="mt-8 text-xl font-display font-semibold text-foreground">
                  Analyzing Legal Context
                </h3>
                <p className="text-muted-foreground mt-2">
                  Preparing response in {selectedLangObj.nativeName}…
                </p>
              </motion.div>
            )}

            {askMutation.data && (
              <motion.div
                key="result"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
                  <div className="flex items-center gap-3 px-5 py-3 bg-secondary/10 border-2 border-secondary/30 rounded-2xl backdrop-blur-sm">
                    <Languages className="w-5 h-5 text-secondary" />
                    <span className="text-sm font-semibold text-foreground">
                      Response in <span className="text-secondary">{selectedLangObj.nativeName}</span> {selectedLangObj.flag}
                    </span>
                  </div>
                  <button
                    onClick={() => askMutation.reset()}
                    className="px-6 py-3 text-sm font-bold text-primary hover:text-secondary transition-colors uppercase tracking-wider bg-primary/10 hover:bg-primary/20 border border-primary/30 rounded-xl"
                  >
                    ← Ask Another Question
                  </button>
                </div>
                <LegalResponseCard response={askMutation.data} onFileComplaint={handleFileComplaint} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Layout>
  );
}
