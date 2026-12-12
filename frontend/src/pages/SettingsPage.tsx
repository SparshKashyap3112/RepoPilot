import React from 'react';
import { Globe, Shield, Cpu, Database, Sparkles } from 'lucide-react';
import { API_BASE_URL } from '../services/api';

export const SettingsPage: React.FC = () => {
  return (
    <div className="space-y-6 max-w-5xl pb-12">
      <div className="border-b border-white/[0.04] pb-5">
        <div className="flex items-center gap-2.5">
          <h1 className="text-3xl font-black text-white font-heading tracking-wider uppercase">
            SYSTEM SETTINGS & RUNTIME
          </h1>
          <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#B7FF55]/15 text-[#B7FF55] border border-[#B7FF55]/30">
            HEALTHY
          </span>
        </div>
        <p className="text-xs text-zinc-400 font-medium tracking-wide mt-1">
          Active environment runtime properties, LLM endpoints, and communication bindings.
        </p>
      </div>

      <div className="rounded-[26px] border border-white/[0.06] bg-[#18181B] divide-y divide-white/[0.04] overflow-hidden">
        {/* Backend REST API */}
        <div className="p-6 flex items-start gap-4">
          <div className="w-10 h-10 rounded-2xl bg-[#131315] border border-white/5 flex items-center justify-center text-[#B7FF55] shrink-0 mt-0.5">
            <Globe className="w-5 h-5" />
          </div>
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-heading font-bold text-white">Backend REST API Endpoint</h3>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#B7FF55]/10 text-[#B7FF55] border border-[#B7FF55]/20">
                PORT 5000
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Primary Node.js / Express 5 API gateway handling proxying, repository storage, and safety validations.
            </p>
            <div className="pt-1">
              <span className="font-mono text-xs px-3 py-1 rounded-full bg-[#131315] border border-white/5 text-[#B7FF55]">
                {API_BASE_URL || (typeof window !== 'undefined' ? `${window.location.origin} (Same-Origin)` : 'Same-Origin')}
              </span>
            </div>
          </div>
        </div>

        {/* Python AI Service */}
        <div className="p-6 flex items-start gap-4">
          <div className="w-10 h-10 rounded-2xl bg-[#131315] border border-white/5 flex items-center justify-center text-[#FF9F1C] shrink-0 mt-0.5">
            <Cpu className="w-5 h-5" />
          </div>
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-heading font-bold text-white">FastAPI AI Microservice</h3>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#B7FF55]/10 text-[#B7FF55] border border-[#B7FF55]/20">
                PORT 8000
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Python FastAPI engine running MultiAgentOrchestrator, ChromaDB vector retrieval, AST diffing, and patch generators.
            </p>
            <div className="pt-1">
              <span className="font-mono text-xs px-3 py-1 rounded-full bg-[#131315] border border-white/5 text-[#FF9F1C]">
                http://127.0.0.1:8000
              </span>
            </div>
          </div>
        </div>

        {/* Local Embeddings & ChromaDB */}
        <div className="p-6 flex items-start gap-4">
          <div className="w-10 h-10 rounded-2xl bg-[#131315] border border-white/5 flex items-center justify-center text-white shrink-0 mt-0.5">
            <Database className="w-5 h-5" />
          </div>
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-heading font-bold text-white">ChromaDB Vector Store</h3>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/10 text-white border border-white/15">
                LOCAL PERSISTENT
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Embeddings computed with local <code className="text-[#B7FF55]">sentence-transformers/all-MiniLM-L6-v2</code> without paid API dependencies.
            </p>
          </div>
        </div>

        {/* LLM Engine */}
        <div className="p-6 flex items-start gap-4">
          <div className="w-10 h-10 rounded-2xl bg-[#131315] border border-white/5 flex items-center justify-center text-[#B7FF55] shrink-0 mt-0.5">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-heading font-bold text-white">Inference Engine (Groq)</h3>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#B7FF55]/10 text-[#B7FF55] border border-[#B7FF55]/20">
                ACTIVE
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Primary model: <code className="text-[#B7FF55]">openai/gpt-oss-20b</code> via Groq high-speed inference engine with automated heuristic fallbacks.
            </p>
          </div>
        </div>

        {/* Security & Access */}
        <div className="p-6 flex items-start gap-4">
          <div className="w-10 h-10 rounded-2xl bg-[#131315] border border-white/5 flex items-center justify-center text-zinc-300 shrink-0 mt-0.5">
            <Shield className="w-5 h-5" />
          </div>
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-heading font-bold text-white">Security Safeguards</h3>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#B7FF55]/10 text-[#B7FF55] border border-[#B7FF55]/20">
                ENFORCED
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Path traversal rejection, sandboxed allowlisted execution (<code className="text-zinc-300">shell=False</code>), mandatory human approval on patches, and atomic backup rollbacks.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
