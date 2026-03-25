import { useState, useEffect, useRef } from "react";
import { Layout } from "@/components/layout";
import { useListOpenaiConversations, useCreateOpenaiConversation, useGetOpenaiConversation } from "@workspace/api-client-react";
import { useChatStream } from "@/hooks/use-chat-stream";
import { useAudioRecorder } from "@/hooks/use-audio-recorder";
import { Send, Mic, Square, Plus, MessageSquare, Loader2, Bot, Languages, ChevronDown, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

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
  { code: "ur", label: "اردو (Urdu)", nativeName: "اردو", flag: "🇮🇳" },
  { code: "od", label: "ଓଡ଼ିଆ (Odia)", nativeName: "ଓଡ଼ିଆ", flag: "🇮🇳" },
];

export default function Chat() {
  const { data: conversations, refetch: refetchConvos } = useListOpenaiConversations();
  const createConvo = useCreateOpenaiConversation();
  
  const [activeId, setActiveId] = useState<number | null>(null);
  const [language, setLanguage] = useState("en");
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const selectedLang = LANGUAGES.find(l => l.code === language) ?? LANGUAGES[0];

  useEffect(() => {
    if (conversations?.length && !activeId) {
      setActiveId(conversations[0].id);
    }
  }, [conversations, activeId]);

  const { data: activeConvo, isLoading: isLoadingConvo } = useGetOpenaiConversation(activeId!, { 
    query: { 
      enabled: !!activeId,
      queryKey: ["openai-conversation", activeId]
    }
  });

  const { localMessages, isStreaming, sendTextMessage, sendVoiceMessage, clearLocalMessages } = useChatStream(activeId, language);
  const { isRecording, startRecording, stopRecording } = useAudioRecorder();
  
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const langMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeConvo?.messages, localMessages, isStreaming]);

  useEffect(() => {
    clearLocalMessages();
  }, [activeId, clearLocalMessages]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleNewChat = () => {
    createConvo.mutate({ data: {} }, {
      onSuccess: (data) => {
        refetchConvos();
        setActiveId(data.id);
      }
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;
    sendTextMessage(input.trim());
    setInput("");
  };

  const handleVoiceToggle = async () => {
    if (isRecording) {
      try {
        const base64Audio = await stopRecording();
        if (base64Audio) {
          sendVoiceMessage(base64Audio);
        }
      } catch (e) {
        console.error("Recording failed", e);
      }
    } else {
      startRecording();
    }
  };

  const displayMessages = [
    ...(activeConvo?.messages || []).map(m => ({ id: m.id.toString(), role: m.role as 'user'|'assistant', content: m.content })),
    ...localMessages
  ];

  return (
    <Layout>
      <div className="flex-1 flex h-full overflow-hidden bg-background">
        
        {/* Chat Sidebar */}
        <div className="w-64 border-r border-border/50 bg-card/50 hidden lg:flex flex-col">
          <div className="p-4 border-b border-border/50">
            <button 
              onClick={handleNewChat}
              disabled={createConvo.isPending}
              className="w-full flex items-center justify-center gap-2 bg-white/5 hover:bg-primary/10 text-foreground hover:text-primary border border-border/50 hover:border-primary/30 py-3 rounded-xl transition-all font-medium"
            >
              {createConvo.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              New Chat
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {conversations?.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-8 px-3">No conversations yet. Start a new chat!</p>
            )}
            {conversations?.map(c => (
              <button
                key={c.id}
                onClick={() => setActiveId(c.id)}
                className={cn(
                  "w-full text-left px-4 py-3 rounded-xl truncate text-sm transition-all flex items-center gap-3",
                  activeId === c.id ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-white/5"
                )}
              >
                <MessageSquare className="w-4 h-4 shrink-0" />
                <span className="truncate">{c.title}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col relative h-full min-w-0">

          {/* Top Bar */}
          <div className="flex items-center justify-between px-5 py-3 border-b border-border/50 bg-card/30 backdrop-blur-sm shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center">
                <Bot className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold leading-tight">NyayaMitra Assistant</p>
                <p className="text-[11px] text-muted-foreground leading-tight">AI Legal Guidance</p>
              </div>
            </div>

            {/* Language Selector */}
            <div className="relative" ref={langMenuRef}>
              <button
                onClick={() => setLangMenuOpen(v => !v)}
                className="flex items-center gap-2 px-3 py-2 bg-white/5 hover:bg-primary/10 border border-border/50 hover:border-primary/30 rounded-xl transition-all text-sm font-medium"
              >
                <Languages className="w-4 h-4 text-primary" />
                <span>{selectedLang.flag} {selectedLang.nativeName}</span>
                <ChevronDown className={cn("w-3.5 h-3.5 text-muted-foreground transition-transform", langMenuOpen && "rotate-180")} />
              </button>

              <AnimatePresence>
                {langMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: 0.12 }}
                    className="absolute right-0 top-full mt-2 w-56 bg-card border border-border/60 rounded-2xl shadow-2xl shadow-black/40 overflow-hidden z-50"
                  >
                    <div className="p-1.5 max-h-72 overflow-y-auto">
                      {LANGUAGES.map(lang => (
                        <button
                          key={lang.code}
                          onClick={() => { setLanguage(lang.code); setLangMenuOpen(false); }}
                          className={cn(
                            "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all",
                            language === lang.code
                              ? "bg-primary/10 text-primary font-medium"
                              : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
                          )}
                        >
                          <span className="text-base">{lang.flag}</span>
                          <span>{lang.label}</span>
                          {language === lang.code && <span className="ml-auto text-primary text-xs">✓</span>}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {!activeId ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-6">
                <Bot className="w-10 h-10 text-primary" />
              </div>
              <h2 className="text-2xl font-display font-bold mb-2">NyayaMitra Assistant</h2>
              <p className="text-muted-foreground max-w-md mb-2">
                Ask legal questions, explore your rights, or get step-by-step guidance on filing complaints. Available in 12 Indian languages.
              </p>
              <p className="text-sm text-muted-foreground/60 mb-8">
                Select your language above, then start a consultation.
              </p>
              <button 
                onClick={handleNewChat}
                disabled={createConvo.isPending}
                className="px-6 py-3 bg-primary text-black font-semibold rounded-xl hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20 flex items-center gap-2"
              >
                {createConvo.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                Start a Consultation
              </button>
            </div>
          ) : (
            <>
              {/* Messages Scroll Area */}
              <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 scroll-smooth">
                {isLoadingConvo && displayMessages.length === 0 && (
                  <div className="flex justify-center items-center h-full">
                    <Loader2 className="w-8 h-8 text-primary animate-spin opacity-50" />
                  </div>
                )}
                
                {!isLoadingConvo && displayMessages.length === 0 && (
                  <div className="flex flex-col items-center justify-center h-full text-center py-12">
                    <Bot className="w-12 h-12 text-primary/30 mb-4" />
                    <p className="text-muted-foreground text-sm">
                      Ask your first legal question in <span className="text-primary font-medium">{selectedLang.nativeName}</span>
                    </p>
                  </div>
                )}
                
                <AnimatePresence initial={false}>
                  {displayMessages.map((msg, i) => (
                    <motion.div 
                      key={`${msg.id}-${i}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={cn(
                        "flex gap-4 max-w-4xl mx-auto",
                        msg.role === 'user' ? "flex-row-reverse" : "flex-row"
                      )}
                    >
                      <div className={cn(
                        "w-10 h-10 shrink-0 rounded-full flex items-center justify-center border shadow-sm text-xs font-bold",
                        msg.role === 'user' ? "bg-white/10 border-white/20" : "bg-primary/20 border-primary/30 text-primary"
                      )}>
                        {msg.role === 'user' ? "You" : <Bot className="w-5 h-5" />}
                      </div>
                      
                      <div className={cn(
                        "px-5 py-4 rounded-2xl max-w-[85%] text-[15px] leading-relaxed",
                        msg.role === 'user' 
                          ? "bg-white/10 border border-white/10 rounded-tr-sm" 
                          : "bg-card border border-border/50 shadow-lg rounded-tl-sm whitespace-pre-wrap"
                      )}>
                        {msg.content || (isStreaming && i === displayMessages.length - 1 && (
                          <span className="flex gap-1 items-center py-1">
                            <span className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                            <span className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                            <span className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                          </span>
                        ))}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
                
                <div className="h-4" />
              </div>

              {/* Input Area */}
              <div className="p-4 md:p-6 bg-background/80 backdrop-blur-xl border-t border-border/50 relative z-10">
                {/* Language reminder pill */}
                {language !== "en" && (
                  <div className="flex justify-center mb-3">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-primary/70 bg-primary/5 border border-primary/20 rounded-full px-3 py-1">
                      <Languages className="w-3 h-3" />
                      Responding in {selectedLang.nativeName} ({selectedLang.flag})
                    </span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="max-w-4xl mx-auto relative flex items-end gap-3">
                  <div className="relative flex-1 bg-card border border-border/80 focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/50 rounded-2xl overflow-hidden transition-all shadow-lg shadow-black/20">
                    <textarea 
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder={language === "en" ? "Type your legal question..." : `Type in any language — reply will be in ${selectedLang.nativeName}...`}
                      className="w-full bg-transparent p-4 min-h-[60px] max-h-[200px] resize-none focus:outline-none placeholder:text-muted-foreground/50"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSubmit(e);
                        }
                      }}
                    />
                  </div>
                  
                  <div className="flex gap-2 shrink-0 h-[60px] items-center">
                    <button
                      type="button"
                      onClick={handleVoiceToggle}
                      disabled={isStreaming}
                      className={cn(
                        "w-12 h-12 rounded-xl flex items-center justify-center transition-all shadow-md",
                        isRecording 
                          ? "bg-destructive text-white animate-pulse shadow-destructive/30" 
                          : "bg-white/5 border border-white/10 hover:bg-white/10 text-foreground"
                      )}
                    >
                      {isRecording ? <Square className="w-5 h-5 fill-current" /> : <Mic className="w-5 h-5" />}
                    </button>
                    
                    <button
                      type="submit"
                      disabled={!input.trim() || isStreaming}
                      className="w-12 h-12 bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:hover:bg-primary text-black rounded-xl flex items-center justify-center transition-all shadow-md shadow-primary/20"
                    >
                      {isStreaming ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5 ml-1" />}
                    </button>
                  </div>
                </form>
                
                <div className="text-center mt-3">
                  <span className="text-[11px] text-muted-foreground uppercase tracking-widest font-medium">
                    AI Guidance • Not Legal Advice
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}
