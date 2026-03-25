import { Layout } from "@/components/layout";
import { Link } from "wouter";
import { useListCases } from "@workspace/api-client-react";
import { getUserId, cn } from "@/lib/utils";
import { FileText, Plus, Clock, CheckCircle, AlertTriangle, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";

export default function Cases() {
  const userId = getUserId();
  const { data: cases, isLoading } = useListCases({ userId });

  return (
    <Layout>
      <div className="flex-1 overflow-y-auto p-4 md:p-8">
        <div className="max-w-5xl mx-auto">
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
            <div>
              <h1 className="text-3xl font-display font-bold flex items-center gap-3">
                <FileText className="w-8 h-8 text-primary" /> My Cases
              </h1>
              <p className="text-muted-foreground mt-1">Track the status of your filed complaints and documents.</p>
            </div>
            
            <Link href="/new-case">
              <button className="flex items-center gap-2 bg-primary text-black px-5 py-2.5 rounded-xl font-semibold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20">
                <Plus className="w-5 h-5" /> File New Case
              </button>
            </Link>
          </div>

          {isLoading ? (
            <div className="space-y-4">
              {[1,2,3].map(i => (
                <div key={i} className="h-24 bg-card/50 border border-border/50 rounded-2xl animate-pulse" />
              ))}
            </div>
          ) : !cases || cases.length === 0 ? (
            <div className="bg-card border border-dashed border-border/80 rounded-3xl p-16 text-center">
              <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-6">
                <FileText className="w-10 h-10 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-display font-bold mb-2">No Cases Found</h3>
              <p className="text-muted-foreground mb-8 max-w-md mx-auto">You haven't filed any complaints or cases yet. Start by filing a new case to track its progress.</p>
              <Link href="/new-case">
                <button className="bg-white/10 hover:bg-white/15 text-foreground px-6 py-3 rounded-xl font-medium transition-all">
                  Get Started
                </button>
              </Link>
            </div>
          ) : (
            <div className="grid gap-4">
              {cases.map((c, idx) => (
                <motion.div 
                  key={c.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="bg-card border border-border/50 hover:border-primary/30 rounded-2xl p-5 md:p-6 transition-all group"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    
                    <div className="flex-1 space-y-3">
                      <div className="flex items-center gap-3">
                        <span className="px-3 py-1 rounded-md bg-white/5 border border-white/10 text-xs font-mono font-bold tracking-wider uppercase text-foreground/80">
                          {c.caseType}
                        </span>
                        <div className={cn(
                          "flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase",
                          c.status === 'resolved' ? "bg-secondary/10 text-secondary" :
                          c.status === 'in_progress' ? "bg-blue-500/10 text-blue-400" :
                          "bg-yellow-500/10 text-yellow-500"
                        )}>
                          {c.status === 'resolved' ? <CheckCircle className="w-3.5 h-3.5" /> : 
                           c.status === 'in_progress' ? <Clock className="w-3.5 h-3.5" /> : 
                           <AlertTriangle className="w-3.5 h-3.5" />}
                          {c.status.replace('_', ' ')}
                        </div>
                      </div>
                      
                      <div>
                        <h3 className="text-xl font-bold group-hover:text-primary transition-colors">{c.title}</h3>
                        <p className="text-muted-foreground text-sm line-clamp-2 mt-1">{c.description}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between md:flex-col md:items-end gap-4 shrink-0 md:border-l border-border/50 md:pl-6">
                      <div className="text-left md:text-right">
                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold mb-1">Filed On</p>
                        <p className="text-sm font-medium">{new Date(c.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</p>
                      </div>
                      <button className="text-primary hover:text-primary/80 flex items-center gap-1 text-sm font-semibold transition-colors">
                        Details <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </button>
                    </div>

                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
