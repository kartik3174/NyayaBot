import { ShieldAlert, CheckCircle2, Info, PhoneCall, Scale, FileText } from "lucide-react";
import { LegalAskResponse } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

export function LegalResponseCard({
  response,
  onFileComplaint,
}: {
  response: LegalAskResponse;
  onFileComplaint?: () => void;
}) {
  const isHighRisk = response.riskLevel === "HIGH";
  const isMediumRisk = response.riskLevel === "MEDIUM";

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full bg-card border border-border/50 rounded-2xl shadow-xl overflow-hidden"
    >
      {/* Risk Header */}
      <div className={cn(
        "px-6 py-4 border-b flex items-center justify-between",
        isHighRisk ? "bg-destructive/10 border-destructive/20" :
        isMediumRisk ? "bg-yellow-500/10 border-yellow-500/20" :
        "bg-secondary/10 border-secondary/20"
      )}>
        <div className="flex items-center gap-3">
          {isHighRisk ? <ShieldAlert className="text-destructive w-6 h-6" /> : 
           isMediumRisk ? <Info className="text-yellow-500 w-6 h-6" /> : 
           <CheckCircle2 className="text-secondary w-6 h-6" />}
          <h3 className="font-display font-bold text-lg">Legal Assessment</h3>
        </div>
        <div className={cn(
          "px-3 py-1 rounded-full text-xs font-bold tracking-wider",
          isHighRisk ? "bg-destructive text-white shadow-lg shadow-destructive/30" :
          isMediumRisk ? "bg-yellow-500 text-black shadow-lg shadow-yellow-500/30" :
          "bg-secondary text-white shadow-lg shadow-secondary/30"
        )}>
          {response.riskLevel} RISK
        </div>
      </div>

      <div className="p-6 md:p-8 space-y-8">
        {/* Core Answer */}
        <section>
          <h4 className="text-primary font-semibold mb-3 flex items-center gap-2">
            <Scale className="w-5 h-5" /> Guidance
          </h4>
          <div className="text-foreground/90 leading-relaxed text-lg whitespace-pre-wrap bg-white/5 p-5 rounded-xl border border-white/10">
            {response.answer}
          </div>
        </section>

        {/* Action Steps */}
        {response.legalSteps && response.legalSteps.length > 0 && (
          <section>
            <h4 className="text-foreground font-semibold mb-4 text-sm tracking-widest uppercase opacity-70">Recommended Steps</h4>
            <div className="space-y-4 relative before:absolute before:inset-0 before:ml-[15px] before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-primary/50 before:to-transparent">
              {response.legalSteps.map((step, idx) => (
                <div key={idx} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full border-4 border-card bg-primary text-card-foreground font-bold text-xs shadow-lg shadow-primary/25 z-10 shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2">
                    {idx + 1}
                  </div>
                  <div className="w-[calc(100%-3rem)] md:w-[calc(50%-2rem)] p-4 rounded-xl bg-white/5 border border-white/10 group-hover:border-primary/30 transition-colors">
                    <p className="text-sm text-foreground/80">{step}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Emergency Helplines */}
        {response.helplines && response.helplines.length > 0 && (
          <section className="bg-destructive/5 border border-destructive/20 rounded-xl p-5">
            <h4 className="text-destructive font-semibold mb-3 flex items-center gap-2">
              <PhoneCall className="w-5 h-5" /> Emergency Contacts
            </h4>
            <div className="flex flex-wrap gap-3">
              {response.helplines.map((num, i) => (
                <a key={i} href={`tel:${num}`} className="px-4 py-2 bg-destructive/10 hover:bg-destructive text-destructive hover:text-white rounded-lg font-mono font-bold transition-colors flex items-center gap-2">
                  {num}
                </a>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* File Complaint CTA */}
      {onFileComplaint && (
        <div className="px-6 pb-6 pt-2">
          <button
            onClick={onFileComplaint}
            className="w-full flex items-center justify-center gap-3 bg-gradient-to-r from-primary/90 to-secondary/90 hover:from-primary hover:to-secondary text-background font-display font-bold text-base py-4 rounded-2xl shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 transition-all active:scale-[0.98] tracking-wide"
          >
            <FileText className="w-5 h-5" />
            File Complaint Based on This Query
          </button>
        </div>
      )}

      {/* Footer Disclaimer */}
      <div className="px-6 py-4 bg-black/40 border-t border-border/50 text-xs text-muted-foreground text-center">
        {response.disclaimer}
      </div>
    </motion.div>
  );
}
