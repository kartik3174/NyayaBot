import { Layout } from "@/components/layout";
import { Link } from "wouter";
import { Shield, MessageSquare, Scale, ArrowRight, Activity, Clock, CheckCircle } from "lucide-react";
import { useListCases } from "@workspace/api-client-react";
import { getUserId, cn } from "@/lib/utils";
import { motion } from "framer-motion";

export default function Home() {
  const userId = getUserId();
  const { data: cases, isLoading } = useListCases({ userId });

  const activeCases = cases?.filter(c => c.status !== 'resolved').length || 0;
  const resolvedCases = cases?.filter(c => c.status === 'resolved').length || 0;

  return (
    <Layout>
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-6 lg:p-12">
          
          {/* Hero Section */}
          <div className="relative rounded-3xl overflow-hidden mb-12 shadow-2xl shadow-black/50">
            <div className="absolute inset-0">
               <img src={`${import.meta.env.BASE_URL}images/hero-bg.png`} alt="Hero" className="w-full h-full object-cover opacity-40 mix-blend-overlay" />
               <div className="absolute inset-0 bg-gradient-to-t from-card via-card/80 to-transparent" />
               <div className="absolute inset-0 bg-gradient-to-r from-card via-transparent to-transparent" />
            </div>
            
            <div className="relative z-10 p-8 lg:p-16 flex flex-col justify-end min-h-[300px]">
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                <h2 className="text-4xl md:text-5xl font-display font-bold text-white mb-4">
                  Justice, Accessible to All.
                </h2>
                <p className="text-lg text-white/70 max-w-2xl leading-relaxed mb-8">
                  Your multilingual AI legal companion. Get instant guidance, file complaints seamlessly, and know your rights in your native language.
                </p>
                <div className="flex flex-wrap gap-4">
                  <Link href="/chat">
                    <div className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-primary to-primary/80 hover:to-primary text-black font-semibold rounded-xl shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all hover:-translate-y-0.5 cursor-pointer">
                      <MessageSquare className="w-5 h-5" />
                      Talk to AI Assistant
                    </div>
                  </Link>
                  <Link href="/ask">
                    <div className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/15 text-white backdrop-blur-md border border-white/20 font-semibold rounded-xl transition-all cursor-pointer">
                      <Shield className="w-5 h-5" />
                      Direct Legal Query
                    </div>
                  </Link>
                </div>
              </motion.div>
            </div>
          </div>

          {/* Dashboard Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
            {[
              { label: "Active Cases", value: isLoading ? "-" : activeCases, icon: Activity, color: "text-primary", bg: "bg-primary/10" },
              { label: "Resolved Cases", value: isLoading ? "-" : resolvedCases, icon: CheckCircle, color: "text-secondary", bg: "bg-secondary/10" },
              { label: "AI Consultations", value: "∞", icon: Clock, color: "text-blue-400", bg: "bg-blue-400/10" },
            ].map((stat, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.2 + i * 0.1 }}
                className="bg-card border border-border/50 rounded-2xl p-6 flex items-center gap-6 hover:border-primary/30 transition-colors"
              >
                <div className={cn("w-14 h-14 rounded-full flex items-center justify-center shrink-0", stat.bg)}>
                  <stat.icon className={cn("w-7 h-7", stat.color)} />
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-1">{stat.label}</p>
                  <p className="text-3xl font-display font-bold">{stat.value}</p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Quick Links & Recent Cases */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-display font-bold">Recent Cases</h3>
                <Link href="/cases" className="text-sm text-primary hover:underline flex items-center gap-1">
                  View All <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              
              {isLoading ? (
                <div className="h-40 bg-white/5 animate-pulse rounded-2xl border border-border/50" />
              ) : cases && cases.length > 0 ? (
                <div className="space-y-4">
                  {cases.slice(0, 3).map(c => (
                    <div key={c.id} className="bg-card border border-border/50 rounded-xl p-5 hover:bg-white/5 transition-colors group">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-semibold text-lg group-hover:text-primary transition-colors">{c.title}</h4>
                        <span className={cn(
                          "text-xs px-2.5 py-1 rounded-full font-medium border",
                          c.status === 'resolved' ? "bg-secondary/10 text-secondary border-secondary/20" :
                          c.status === 'in_progress' ? "bg-blue-500/10 text-blue-400 border-blue-500/20" :
                          "bg-yellow-500/10 text-yellow-500 border-yellow-500/20"
                        )}>
                          {c.status.replace('_', ' ').toUpperCase()}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-1">{c.description}</p>
                      <div className="mt-4 flex gap-4 text-xs text-muted-foreground font-mono">
                        <span className="uppercase tracking-wider">TYPE: {c.caseType}</span>
                        <span>|</span>
                        <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-card border border-dashed border-border p-10 rounded-2xl text-center">
                  <Scale className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-muted-foreground">No cases filed yet.</p>
                  <Link href="/new-case" className="inline-block mt-4 text-primary hover:underline font-medium">
                    File a Complaint
                  </Link>
                </div>
              )}
            </div>

            <div className="space-y-6">
              <h3 className="text-xl font-display font-bold">Quick Actions</h3>
              <div className="space-y-3">
                <Link href="/new-case">
                  <div className="bg-card border border-border/50 p-5 rounded-xl flex items-center justify-between hover:border-primary/50 hover:bg-primary/5 transition-all cursor-pointer group">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                        <Scale className="w-5 h-5" />
                      </div>
                      <span className="font-medium">File a Complaint</span>
                    </div>
                    <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                  </div>
                </Link>
                <Link href="/ask">
                  <div className="bg-card border border-border/50 p-5 rounded-xl flex items-center justify-between hover:border-secondary/50 hover:bg-secondary/5 transition-all cursor-pointer group">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center text-secondary group-hover:scale-110 transition-transform">
                        <Shield className="w-5 h-5" />
                      </div>
                      <span className="font-medium">Know Your Rights</span>
                    </div>
                    <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-secondary group-hover:translate-x-1 transition-all" />
                  </div>
                </Link>
              </div>
            </div>
          </div>

        </div>
      </div>
    </Layout>
  );
}
