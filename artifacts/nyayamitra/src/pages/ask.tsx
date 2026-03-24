import { useState, useRef, useCallback } from "react";
import { Layout } from "@/components/layout";
import { LegalResponseCard } from "@/components/legal-response-card";
import { useAskLegal } from "@workspace/api-client-react";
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
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const LANGUAGES = [
  { code: "en", label: "English", srLang: "en-IN", nativeName: "English" },
  { code: "hi", label: "हिंदी (Hindi)", srLang: "hi-IN", nativeName: "हिंदी" },
  { code: "ta", label: "தமிழ் (Tamil)", srLang: "ta-IN", nativeName: "தமிழ்" },
  { code: "te", label: "తెలుగు (Telugu)", srLang: "te-IN", nativeName: "తెలుగు" },
  { code: "bn", label: "বাংলা (Bengali)", srLang: "bn-IN", nativeName: "বাংলা" },
];

const formSchema = z.object({
  query: z.string().min(5, "Please describe your situation in more detail (min 5 chars)."),
  language: z.enum(["en", "hi", "ta", "te", "bn"]),
  location: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

declare global {
  interface Window {
    SpeechRecognition: typeof SpeechRecognition;
    webkitSpeechRecognition: typeof SpeechRecognition;
  }
}

export default function Ask() {
  const askMutation = useAskLegal();
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceSupported] = useState(() => {
    return typeof window !== "undefined" &&
      ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);
  });
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      query: "",
      language: "en",
      location: "",
    },
  });

  const selectedLanguage = form.watch("language");
  const selectedLangObj = LANGUAGES.find((l) => l.code === selectedLanguage) ?? LANGUAGES[0];

  const onSubmit = (data: FormValues) => {
    askMutation.mutate({ data });
  };

  const startListening = useCallback(() => {
    setVoiceError(null);
    const SpeechRecognitionAPI =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setVoiceError("Voice recognition is not supported in your browser.");
      return;
    }

    const recognition = new SpeechRecognitionAPI();
    recognitionRef.current = recognition;

    recognition.lang = selectedLangObj.srLang;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let finalTranscript = "";
    const currentQuery = form.getValues("query");

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interimTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript;
        } else {
          interimTranscript += result[0].transcript;
        }
      }
      const prefix = currentQuery ? currentQuery.trim() + " " : "";
      form.setValue("query", prefix + (finalTranscript || interimTranscript), {
        shouldValidate: false,
      });
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      setIsListening(false);
      recognitionRef.current = null;
      if (event.error === "no-speech") {
        setVoiceError("No speech detected. Please try again.");
      } else if (event.error === "not-allowed") {
        setVoiceError("Microphone access denied. Please allow microphone permission.");
      } else {
        setVoiceError(`Voice error: ${event.error}`);
      }
    };

    recognition.start();
    setIsListening(true);
  }, [selectedLangObj.srLang, form]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
  }, []);

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  return (
    <Layout>
      <div className="flex-1 overflow-y-auto p-4 md:p-8 scroll-smooth">
        <div className="max-w-3xl mx-auto">

          <div className="mb-10 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-secondary/10 text-secondary mb-4 border border-secondary/20 shadow-lg shadow-secondary/10">
              <Shield className="w-8 h-8" />
            </div>
            <h1 className="text-3xl md:text-4xl font-display font-bold mb-4">
              Direct Legal Query
            </h1>
            <p className="text-muted-foreground text-lg max-w-xl mx-auto">
              Describe your situation in detail. Select your language — the AI will respond in that language.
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
                className="bg-card border border-border/50 rounded-3xl p-6 md:p-10 shadow-2xl space-y-6 relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-[80px] pointer-events-none" />

                {/* Language + Location row */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label className="text-sm font-semibold tracking-wide text-foreground/90 flex items-center gap-2">
                      <Languages className="w-4 h-4 text-primary" />
                      Response Language
                    </label>
                    <select
                      {...form.register("language")}
                      className="w-full bg-background border border-border rounded-xl px-4 py-3 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all appearance-none cursor-pointer"
                    >
                      {LANGUAGES.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.label}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-muted-foreground">
                      AI will reply in{" "}
                      <span className="text-primary font-semibold">
                        {selectedLangObj.nativeName}
                      </span>
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-semibold tracking-wide text-foreground/90 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-primary" />
                      Location (State / City)
                    </label>
                    <input
                      type="text"
                      {...form.register("location")}
                      placeholder="For jurisdiction context..."
                      className="w-full bg-background border border-border rounded-xl px-4 py-3 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all"
                    />
                  </div>
                </div>

                {/* Query + Voice row */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold tracking-wide text-foreground/90">
                      Your Situation
                    </label>
                    {voiceSupported && (
                      <button
                        type="button"
                        onClick={toggleListening}
                        title={
                          isListening
                            ? "Stop recording"
                            : `Speak in ${selectedLangObj.nativeName}`
                        }
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all border ${
                          isListening
                            ? "bg-red-500/15 border-red-500/40 text-red-400 animate-pulse"
                            : "bg-primary/10 border-primary/30 text-primary hover:bg-primary/20"
                        }`}
                      >
                        {isListening ? (
                          <>
                            <MicOff className="w-4 h-4" />
                            Stop Recording
                          </>
                        ) : (
                          <>
                            <Mic className="w-4 h-4" />
                            Speak in {selectedLangObj.nativeName}
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Listening indicator */}
                  <AnimatePresence>
                    {isListening && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="flex items-center gap-3 px-4 py-3 bg-red-500/10 border border-red-500/25 rounded-xl"
                      >
                        <div className="flex gap-1">
                          {[0, 1, 2].map((i) => (
                            <span
                              key={i}
                              className="w-1.5 h-4 bg-red-400 rounded-full animate-bounce"
                              style={{ animationDelay: `${i * 0.15}s` }}
                            />
                          ))}
                        </div>
                        <span className="text-sm text-red-400 font-medium">
                          Listening in {selectedLangObj.nativeName}… speak now
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="relative">
                    <textarea
                      {...form.register("query")}
                      placeholder={`E.g., My landlord is refusing to return my security deposit…`}
                      className="w-full bg-background border border-border rounded-xl p-4 min-h-[160px] focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all resize-y text-base leading-relaxed placeholder:text-muted-foreground/40 pr-4"
                    />
                    {isListening && (
                      <div className="absolute bottom-3 right-3">
                        <Mic className="w-5 h-5 text-red-400 animate-pulse" />
                      </div>
                    )}
                  </div>

                  {voiceError && (
                    <p className="text-sm text-red-400 flex items-center gap-1.5">
                      <MicOff className="w-3.5 h-3.5" /> {voiceError}
                    </p>
                  )}
                  {form.formState.errors.query && (
                    <p className="text-destructive text-sm mt-1">
                      {form.formState.errors.query.message}
                    </p>
                  )}
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={askMutation.isPending}
                    className="w-full flex items-center justify-center gap-3 bg-gradient-to-r from-primary to-primary/80 hover:to-primary text-black font-bold text-lg py-4 rounded-xl shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all active:scale-[0.98] disabled:opacity-60 disabled:pointer-events-none"
                  >
                    Analyze Case <Sparkles className="w-5 h-5" />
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
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Languages className="w-4 h-4 text-primary" />
                    Response in{" "}
                    <span className="text-primary font-semibold">
                      {selectedLangObj.nativeName}
                    </span>
                  </div>
                  <button
                    onClick={() => askMutation.reset()}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    ← Ask another question
                  </button>
                </div>
                <LegalResponseCard response={askMutation.data} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Layout>
  );
}
