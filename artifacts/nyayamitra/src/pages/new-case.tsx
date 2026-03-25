import { Layout } from "@/components/layout";
import { useCreateCase } from "@workspace/api-client-react";
import { getUserId } from "@/lib/utils";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Scale, Loader2, ArrowLeft, Sparkles } from "lucide-react";
import { Link } from "wouter";
import { motion } from "framer-motion";

const formSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters"),
  description: z.string().min(20, "Please provide more details"),
  caseType: z.enum(["fir", "cybercrime", "consumer", "domestic_violence", "traffic", "property", "other"]),
  riskLevel: z.enum(["LOW", "MEDIUM", "HIGH"]),
  location: z.string().optional(),
});

function loadPrefill() {
  try {
    const raw = sessionStorage.getItem("nyayamitra_complaint_prefill");
    if (!raw) return null;
    sessionStorage.removeItem("nyayamitra_complaint_prefill");
    return JSON.parse(raw) as {
      title: string;
      description: string;
      caseType: string;
      riskLevel: string;
      location: string;
    };
  } catch {
    return null;
  }
}

export default function NewCase() {
  const [, setLocation] = useLocation();
  const createMutation = useCreateCase();
  const prefill = loadPrefill();
  const isAutoFilled = !!prefill;
  
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: prefill?.title ?? "",
      description: prefill?.description ?? "",
      caseType: (prefill?.caseType as z.infer<typeof formSchema>["caseType"]) ?? "other",
      riskLevel: (prefill?.riskLevel as z.infer<typeof formSchema>["riskLevel"]) ?? "LOW",
      location: prefill?.location ?? "",
    }
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    createMutation.mutate({ 
      data: {
        ...data,
        userId: getUserId(),
      }
    }, {
      onSuccess: () => {
        setLocation("/cases");
      }
    });
  };

  return (
    <Layout>
      <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-background relative">
        <div className="max-w-2xl mx-auto relative z-10">
          
          <Link href="/cases" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors mb-6">
            <ArrowLeft className="w-4 h-4" /> Back to Cases
          </Link>

          <div className="mb-8">
            <h1 className="text-3xl font-display font-bold flex items-center gap-3">
              <Scale className="w-8 h-8 text-primary" /> File a Complaint
            </h1>
            <p className="text-muted-foreground mt-2">Submit details to log a new case in your dashboard.</p>
          </div>

          {isAutoFilled && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 flex items-start gap-3 px-5 py-4 bg-primary/10 border border-primary/30 rounded-2xl"
            >
              <Sparkles className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-primary">Auto-filled from your Direct Query</p>
                <p className="text-xs text-muted-foreground mt-0.5">All fields have been pre-populated based on your question and the AI response. Review and edit before submitting.</p>
              </div>
            </motion.div>
          )}

          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-card border border-border/50 p-6 md:p-8 rounded-3xl shadow-xl"
          >
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              
              <div className="space-y-2">
                <label className="text-sm font-semibold tracking-wide text-foreground/90">Case Title</label>
                <input 
                  {...form.register("title")}
                  placeholder="Brief summary of the issue..."
                  className="w-full bg-background border border-border rounded-xl px-4 py-3 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all"
                />
                {form.formState.errors.title && <p className="text-destructive text-sm">{form.formState.errors.title.message}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold tracking-wide text-foreground/90">Case Type</label>
                  <select 
                    {...form.register("caseType")}
                    className="w-full bg-background border border-border rounded-xl px-4 py-3 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all appearance-none"
                  >
                    <option value="other">Other</option>
                    <option value="fir">FIR / Police Complaint</option>
                    <option value="cybercrime">Cybercrime</option>
                    <option value="consumer">Consumer Court</option>
                    <option value="domestic_violence">Domestic Violence</option>
                    <option value="traffic">Traffic Violation</option>
                    <option value="property">Property Dispute</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold tracking-wide text-foreground/90">Perceived Risk Level</label>
                  <select 
                    {...form.register("riskLevel")}
                    className="w-full bg-background border border-border rounded-xl px-4 py-3 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all appearance-none"
                  >
                    <option value="LOW">Low (Information/Civil)</option>
                    <option value="MEDIUM">Medium (Urgent Civil/Minor Criminal)</option>
                    <option value="HIGH">High (Emergency/Severe Criminal)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold tracking-wide text-foreground/90">Detailed Description</label>
                <textarea 
                  {...form.register("description")}
                  placeholder="Provide all relevant details, dates, and involved parties..."
                  className="w-full bg-background border border-border rounded-xl p-4 min-h-[150px] focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all resize-y text-sm"
                />
                {form.formState.errors.description && <p className="text-destructive text-sm">{form.formState.errors.description.message}</p>}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold tracking-wide text-foreground/90">Location / Jurisdiction (Optional)</label>
                <input 
                  {...form.register("location")}
                  placeholder="City, State"
                  className="w-full bg-background border border-border rounded-xl px-4 py-3 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all"
                />
              </div>

              <div className="pt-4 border-t border-border/50 flex justify-end">
                <button 
                  type="submit" 
                  disabled={createMutation.isPending}
                  className="bg-primary hover:bg-primary/90 text-black font-bold px-8 py-3 rounded-xl transition-all shadow-lg shadow-primary/20 flex items-center gap-2"
                >
                  {createMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                  Submit Case
                </button>
              </div>

            </form>
          </motion.div>

        </div>
      </div>
    </Layout>
  );
}
