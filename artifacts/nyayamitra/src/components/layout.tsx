import { ReactNode, useState } from "react";
import { Link, useLocation } from "wouter";
import { Scale, MessageSquare, FileText, LayoutDashboard, Shield, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/chat", label: "AI Assistant", icon: MessageSquare },
    { href: "/ask", label: "Direct Query", icon: Shield },
    { href: "/cases", label: "My Cases", icon: FileText },
    { href: "/new-case", label: "File Complaint", icon: Scale },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex overflow-hidden">
      {/* Sidebar - Desktop */}
      <aside className="hidden md:flex flex-col w-72 bg-card border-r border-border/50 z-10 relative">
        {/* Glow effect behind sidebar */}
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none opacity-50" />
        
        <div className="p-8 flex items-center gap-4 border-b border-border/50 relative z-10">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary p-[1px] shadow-lg shadow-primary/20">
            <div className="w-full h-full bg-card rounded-[11px] flex items-center justify-center overflow-hidden relative">
               <img src={`${import.meta.env.BASE_URL}images/logo.png`} alt="Logo" className="w-8 h-8 object-cover mix-blend-screen" />
            </div>
          </div>
          <div>
            <h1 className="font-display font-bold text-xl tracking-wider bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary">NyayaMitra</h1>
            <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest">Legal Intelligence</p>
          </div>
        </div>

        <nav className="flex-1 p-6 space-y-2 relative z-10">
          {navItems.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href} className="block">
                <div className={cn(
                  "flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all duration-300 group relative",
                  isActive 
                    ? "bg-primary/10 text-primary shadow-sm" 
                    : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
                )}>
                  {isActive && (
                    <motion.div 
                      layoutId="sidebar-active" 
                      className="absolute inset-0 border border-primary/30 rounded-xl bg-primary/5" 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.3 }}
                    />
                  )}
                  <item.icon className={cn("w-5 h-5 relative z-10 transition-colors", isActive ? "text-primary" : "group-hover:text-secondary")} />
                  <span className="font-medium relative z-10">{item.label}</span>
                </div>
              </Link>
            );
          })}
        </nav>
        
        <div className="p-6 border-t border-border/50 relative z-10">
          <div className="bg-secondary/10 border border-secondary/20 rounded-xl p-4 flex items-start gap-3">
            <Shield className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              NyayaMitra provides AI guidance. For binding legal representation, consult a qualified advocate.
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-card/80 backdrop-blur-xl border-b border-border/50 z-50 flex items-center justify-between px-4">
        <div className="flex items-center gap-3">
           <img src={`${import.meta.env.BASE_URL}images/logo.png`} alt="Logo" className="w-8 h-8 object-cover rounded-lg" />
           <h1 className="font-display font-bold text-lg bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary">NyayaMitra</h1>
        </div>
        <button onClick={() => setMobileMenuOpen(true)} className="p-2 text-foreground">
          <Menu className="w-6 h-6" />
        </button>
      </div>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0, x: '100%' }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: '100%' }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed inset-0 bg-card z-[60] flex flex-col md:hidden"
          >
            <div className="h-16 flex items-center justify-end px-4 border-b border-border/50">
              <button onClick={() => setMobileMenuOpen(false)} className="p-2 text-foreground">
                <X className="w-6 h-6" />
              </button>
            </div>
            <nav className="p-6 flex flex-col gap-4">
              {navItems.map((item) => (
                <Link key={item.href} href={item.href}>
                  <div 
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-4 p-4 rounded-xl text-lg",
                      location === item.href ? "bg-primary/10 text-primary border border-primary/20" : "text-muted-foreground"
                    )}
                  >
                    <item.icon className="w-6 h-6" />
                    {item.label}
                  </div>
                </Link>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative pt-16 md:pt-0">
        <div className="absolute top-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-primary/5 blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-20%] left-[-10%] w-[40%] h-[40%] rounded-full bg-secondary/5 blur-[100px] pointer-events-none" />
        {children}
      </main>
    </div>
  );
}
