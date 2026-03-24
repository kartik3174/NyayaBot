import { useState } from "react";
import { Layout } from "@/components/layout";
import { LegalResponseCard } from "@/components/legal-response-card";
import { useAskLegal } from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Shield, Send, Loader2, MapPin, Languages, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const formSchema = z.object({
  query: z.string().min(10, "Please describe your situation in more detail (min 10 chars)."),
  language: z.enum(["en", "hi", "ta", "te", "bn"]),
  location: z.string().optional(),
});

export default function Ask() {
  const askMutation = useAskLegal();
  
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      query: "",
      language: "en",
      location: "",
    }
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    askMutation.mutate({ data });
  };

  return (
    <Layout>
      <div className="flex-1 overflow-y-auto p-4 md:p-8 scroll-smooth">
        <div className="max-w-3xl mx-auto">
          
          <div className="mb-10 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-secondary/10 text-secondary mb-4 border border-secondary/20 shadow-lg shadow-secondary/10">
              <Shield className="w-8 h-8" />
            </div>
            <h1 className="text-3xl md:text-4xl font-display font-bold mb-4">Direct Legal Query</h1>
            <p className="text-muted-foreground text-lg max-w-xl mx-auto">
              Describe your situation in detail. Our AI will analyze the legal intent, risk level, and provide actionable steps.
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

                <div className="space-y-2">
                  <label className="text-sm font-semibold tracking-wide text-foreground/90">Your Situation</label>
                  <textarea 
                    {...form.register("query")}
                    placeholder="E.g., My landlord is refusing to return my security deposit after I vacated the premises in Bangalore..."
                    className="w-full bg-background border border-border rounded-xl p-4 min-h-[160px] focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all resize-y text-base leading-relaxed placeholder:text-muted-foreground/40"
                  />
                  {form.formState.errors.query && (
                    <p className="text-destructive text-sm mt-1">{form.formState.errors.query.message}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-semibold tracking-wide text-foreground/90 flex items-center gap-2">
                      <Languages className="w-4 h-4 text-primary" /> Preferred Language
                    </label>
                    <select 
                      {...form.register("language")}
                      className="w-full bg-background border border-border rounded-xl px-4 py-3 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all appearance-none"
                    >
                      <option value="en">English</option>
                      <option value="hi">हिंदी (Hindi)</option>
                      <option value="ta">தமிழ் (Tamil)</option>
                      <option value="te">తెలుగు (Telugu)</option>
                      <option value="bn">বাংলা (Bengali)</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-semibold tracking-wide text-foreground/90 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-primary" /> Location (State/City)
                    </label>
                    <input 
                      type="text"
                      {...form.register("location")}
                      placeholder="For jurisdiction context..."
                      className="w-full bg-background border border-border rounded-xl px-4 py-3 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all"
                    />
                  </div>
                </div>

                <div className="pt-4">
                  <button 
                    type="submit" 
                    disabled={askMutation.isPending}
                    className="w-full flex items-center justify-center gap-3 bg-gradient-to-r from-primary to-primary/80 hover:to-primary text-black font-bold text-lg py-4 rounded-xl shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all active:scale-[0.98]"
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
                <h3 className="mt-8 text-xl font-display font-semibold text-foreground">Analyzing Legal Context</h3>
                <p className="text-muted-foreground mt-2">Checking jurisdictions and precedent...</p>
              </motion.div>
            )}

            {askMutation.data && (
              <motion.div
                key="result"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                <div className="flex justify-end mb-6">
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
