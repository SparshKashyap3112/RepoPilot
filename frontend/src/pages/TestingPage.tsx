import React, { useState, useEffect } from 'react';
import {
  CheckSquare,
  Play,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileCode,
  FileText,
  Copy,
  Check,
  Terminal,
  Code2,
  Layers,
  Sparkles,
} from 'lucide-react';
import { useRepository } from '../context/RepositoryContext';
import { RepositorySelector } from '../components/RepositorySelector';
import { testingService } from '../services/testingService';
import type {
  TestExecutionData,
  TestAnalysisData,
  TestGenerationData,
  DocumentationData,
} from '../types/testing';

export const TestingPage: React.FC = () => {
  const {
    selectedRepoId,
    selectedRepository,
  } = useRepository();

  const [activeTab, setActiveTab] = useState<'runner' | 'generator' | 'docs'>('runner');

  // Test Runner State
  const [isRunningTests, setIsRunningTests] = useState<boolean>(false);
  const [testExecution, setTestExecution] = useState<TestExecutionData | null>(null);
  const [testAnalysis, setTestAnalysis] = useState<TestAnalysisData | null>(null);
  const [testTargetFile, setTestTargetFile] = useState<string>('');
  const [runnerError, setRunnerError] = useState<string | null>(null);

  // Test Generator State
  const [targetGenFile, setTargetGenFile] = useState<string>('');
  const [genContextNotes, setGenContextNotes] = useState<string>('Comprehensive happy path and edge case coverage.');
  const [isGeneratingTests, setIsGeneratingTests] = useState<boolean>(false);
  const [generatedTestResult, setGeneratedTestResult] = useState<TestGenerationData | null>(null);
  const [genError, setGenError] = useState<string | null>(null);

  // Documentation State
  const [docType, setDocType] = useState<'readme' | 'api' | 'architecture'>('readme');
  const [isGeneratingDoc, setIsGeneratingDoc] = useState<boolean>(false);
  const [docResult, setDocResult] = useState<DocumentationData | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  // Strict Repository Isolation: clear test & doc outputs when switching repositories
  useEffect(() => {
    setTestExecution(null);
    setTestAnalysis(null);
    setRunnerError(null);
    setGeneratedTestResult(null);
    setGenError(null);
    setDocResult(null);
    setDocError(null);
    setTestTargetFile('');
    setTargetGenFile('');
  }, [selectedRepoId]);

  // Copy helper
  const [copied, setCopied] = useState(false);
  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Run Test Suite
  const handleRunTests = async () => {
    if (!selectedRepoId) return;

    setIsRunningTests(true);
    setRunnerError(null);
    setTestExecution(null);
    setTestAnalysis(null);

    try {
      const res = await testingService.runTests(
        selectedRepoId,
        testTargetFile.trim() || undefined
      );
      setTestExecution(res.execution);
      setTestAnalysis(res.analysis || null);
    } catch (err: any) {
      setRunnerError(err.message || 'Failed to execute test suite.');
    } finally {
      setIsRunningTests(false);
    }
  };

  // Generate Test Suite
  const handleGenerateTests = async () => {
    if (!selectedRepoId || !targetGenFile.trim()) return;

    setIsGeneratingTests(true);
    setGenError(null);
    setGeneratedTestResult(null);

    try {
      const res = await testingService.generateTests(
        selectedRepoId,
        targetGenFile.trim(),
        genContextNotes.trim()
      );
      setGeneratedTestResult(res.test_generation);
    } catch (err: any) {
      setGenError(err.message || 'Failed to generate test suite.');
    } finally {
      setIsGeneratingTests(false);
    }
  };

  // Generate Documentation
  const handleGenerateDocs = async () => {
    if (!selectedRepoId) return;

    setIsGeneratingDoc(true);
    setDocError(null);
    setDocResult(null);

    try {
      const res = await testingService.generateDocumentation(selectedRepoId, docType);
      setDocResult(res.documentation);
    } catch (err: any) {
      setDocError(err.message || 'Failed to generate documentation.');
    } finally {
      setIsGeneratingDoc(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.04] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-3xl font-black text-white font-heading tracking-wider uppercase">
              TESTING & DOCUMENTATION STUDIO
            </h1>
            <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#B7FF55]/15 text-[#B7FF55] border border-[#B7FF55]/30">
              ACTIVE
            </span>
          </div>
          <p className="text-xs text-zinc-400 font-medium tracking-wide mt-1">
            Sandboxed test execution, AI failure root-cause diagnosis, automated test generation, and architectural documentation.
          </p>
        </div>

        {/* Repository Selector Dropdown */}
        <RepositorySelector />
      </div>

      {selectedRepository && (
        <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
          <span>Target Workspace:</span>
          <span className="text-white font-semibold">{selectedRepository.name}</span>
          <span className="text-zinc-500">({selectedRepository.importSource.toUpperCase()} • {selectedRepository.fileCount} files)</span>
        </div>
      )}

      {/* Mode Navigation Tabs */}
      <div className="flex items-center gap-2.5 border-b border-white/[0.04] pb-3">
        <button
          onClick={() => setActiveTab('runner')}
          className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'runner'
              ? 'bg-[#B7FF55] text-black font-bold shadow-[0_0_12px_rgba(183,255,85,0.3)]'
              : 'bg-[#18181B] text-zinc-400 hover:text-white border border-white/5'
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          <span>Test Runner & Analysis</span>
        </button>

        <button
          onClick={() => setActiveTab('generator')}
          className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'generator'
              ? 'bg-[#B7FF55] text-black font-bold shadow-[0_0_12px_rgba(183,255,85,0.3)]'
              : 'bg-[#18181B] text-zinc-400 hover:text-white border border-white/5'
          }`}
        >
          <Code2 className="w-4 h-4" />
          <span>AI Test Generation</span>
        </button>

        <button
          onClick={() => setActiveTab('docs')}
          className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'docs'
              ? 'bg-[#B7FF55] text-black font-bold shadow-[0_0_12px_rgba(183,255,85,0.3)]'
              : 'bg-[#18181B] text-zinc-400 hover:text-white border border-white/5'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Documentation Intelligence</span>
        </button>
      </div>

      {/* Tab 1: Test Runner & Live Execution */}
      {activeTab === 'runner' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-5 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider font-mono text-slate-200">
                  Sandboxed Test Execution
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Runs repository unit tests in a secure allowlisted subprocess.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={testTargetFile}
                  onChange={(e) => setTestTargetFile(e.target.value)}
                  placeholder="Optional test file (e.g. test_app.py)"
                  className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-200 font-mono placeholder-slate-600 w-56"
                />

                <button
                  onClick={handleRunTests}
                  disabled={isRunningTests || !selectedRepoId}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-medium text-xs flex items-center gap-2 shadow-lg shadow-emerald-950/50 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isRunningTests ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Executing Tests...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      <span>Execute Test Suite</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {runnerError && (
              <div className="p-3.5 rounded-xl bg-rose-950/25 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{runnerError}</span>
              </div>
            )}
          </div>

          {/* Test Results Banner */}
          {testExecution && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className={`p-4 rounded-xl border flex items-center justify-between ${
                  testExecution.passed
                    ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-950/20 border-rose-500/40 text-rose-300'
                }`}>
                  <div>
                    <span className="text-[10px] font-mono uppercase block opacity-80">Test Suite Status</span>
                    <span className="text-xl font-bold font-mono uppercase">
                      {testExecution.passed ? 'PASSED' : 'FAILED'}
                    </span>
                  </div>
                  {testExecution.passed ? <CheckCircle2 className="w-8 h-8 opacity-70" /> : <XCircle className="w-8 h-8 opacity-70" />}
                </div>

                <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono uppercase text-slate-400 block">Total Tests</span>
                    <span className="text-xl font-bold font-mono text-slate-100">{testExecution.total_tests}</span>
                  </div>
                  <CheckSquare className="w-7 h-7 text-indigo-400 opacity-60" />
                </div>

                <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono uppercase text-emerald-400 block">Passed</span>
                    <span className="text-xl font-bold font-mono text-emerald-300">{testExecution.passed_tests}</span>
                  </div>
                  <Check className="w-7 h-7 text-emerald-400 opacity-60" />
                </div>

                <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono uppercase text-rose-400 block">Failed / Errors</span>
                    <span className="text-xl font-bold font-mono text-rose-300">{testExecution.failed_tests}</span>
                  </div>
                  <AlertTriangle className="w-7 h-7 text-rose-400 opacity-60" />
                </div>
              </div>

              {/* Automated AI Failure Analysis Card */}
              {testAnalysis && testAnalysis.has_failures && (
                <div className="rounded-2xl border border-rose-500/40 bg-rose-950/15 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-rose-300 font-semibold text-xs">
                    <Sparkles className="w-4 h-4 text-rose-400" />
                    <span>AI Test Failure Diagnosis</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {testAnalysis.analysis_summary}
                  </p>

                  <div className="space-y-2 pt-1">
                    {testAnalysis.root_causes.map((cause, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1 text-xs">
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <span className="text-indigo-400 font-semibold">{cause.test_name}</span>
                          <span className="text-slate-400">{cause.file}</span>
                        </div>
                        <p className="text-slate-300 text-[11px]">{cause.likely_cause}</p>
                        <div className="mt-1 p-2 rounded bg-slate-900 text-emerald-300 font-mono text-[11px]">
                          <strong>Remedy:</strong> {cause.suggested_fix}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Execution Console Terminal */}
              <div className="rounded-2xl border border-slate-800 bg-[#090D14] overflow-hidden shadow-xl">
                <div className="px-4 py-2.5 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between text-xs font-mono">
                  <div className="flex items-center gap-2 text-slate-300">
                    <Terminal className="w-3.5 h-3.5 text-indigo-400" />
                    <span>$ {testExecution.command}</span>
                  </div>
                  <span className="text-[10px] text-slate-500">
                    Duration: {testExecution.execution_time_seconds}s • Exit: {testExecution.exit_code}
                  </span>
                </div>
                <pre className="p-4 text-xs font-mono text-slate-300 leading-relaxed overflow-x-auto max-h-80">
                  {testExecution.stdout || testExecution.stderr || 'No terminal output.'}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: AI Test Generation */}
      {activeTab === 'generator' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-5 space-y-4 shadow-xl">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider font-mono text-slate-200">
                Automated Test Suite Generation
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Analyzes repository source files and generates structured, framework-compliant unit tests without modifying files.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Target File</label>
                <input
                  type="text"
                  value={targetGenFile}
                  onChange={(e) => setTargetGenFile(e.target.value)}
                  placeholder="e.g. app.py, auth.py, utils.ts"
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 p-2 text-xs text-slate-200 font-mono"
                />
              </div>

              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Context / Edge Cases</label>
                <input
                  type="text"
                  value={genContextNotes}
                  onChange={(e) => setGenContextNotes(e.target.value)}
                  placeholder="e.g. Test SQL injection guards and null inputs"
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 p-2 text-xs text-slate-200 font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                onClick={handleGenerateTests}
                disabled={isGeneratingTests || !selectedRepoId || !targetGenFile.trim()}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs flex items-center gap-2 shadow-lg transition-all disabled:opacity-50 cursor-pointer"
              >
                {isGeneratingTests ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generating Test Suite...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate Tests</span>
                  </>
                )}
              </button>
            </div>

            {genError && (
              <div className="p-3.5 rounded-xl bg-rose-950/25 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{genError}</span>
              </div>
            )}
          </div>

          {/* Generated Test Result */}
          {generatedTestResult && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B0F17] overflow-hidden shadow-2xl space-y-4 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                    <FileCode className="w-4 h-4 text-indigo-400" />
                    <span>{generatedTestResult.test_file_path}</span>
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">{generatedTestResult.summary}</p>
                </div>

                <button
                  onClick={() => handleCopy(generatedTestResult.test_code)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono flex items-center gap-1.5 transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>

              {/* Test Cases Table */}
              {generatedTestResult.test_cases?.length > 0 && (
                <div className="space-y-1.5">
                  <h5 className="text-[11px] font-mono text-slate-400 uppercase font-semibold">Test Cases ({generatedTestResult.test_cases.length})</h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {generatedTestResult.test_cases.map((tc, idx) => (
                      <div key={idx} className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 text-xs font-mono">
                        <span className="text-indigo-300 font-semibold">{tc.name}</span>
                        <p className="text-slate-400 text-[11px] mt-0.5">{tc.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Code Box */}
              <div className="rounded-xl border border-slate-800 bg-[#090D14] p-4 max-h-96 overflow-y-auto">
                <pre className="text-xs font-mono text-slate-200 leading-relaxed whitespace-pre overflow-x-auto">
                  {generatedTestResult.test_code}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Documentation Intelligence */}
      {activeTab === 'docs' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-5 space-y-4 shadow-xl">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider font-mono text-slate-200">
                Documentation Intelligence
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Extracts architectural structures, module relationships, and API signatures to generate living documentation.
              </p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-xs font-mono text-slate-400">Type:</span>
              {(['readme', 'api', 'architecture'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setDocType(t)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-mono uppercase transition-all ${
                    docType === t
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}

              <div className="flex-1" />

              <button
                onClick={handleGenerateDocs}
                disabled={isGeneratingDoc || !selectedRepoId}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs flex items-center gap-2 shadow-lg transition-all disabled:opacity-50 cursor-pointer"
              >
                {isGeneratingDoc ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generating Docs...</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    <span>Generate Documentation</span>
                  </>
                )}
              </button>
            </div>

            {docError && (
              <div className="p-3.5 rounded-xl bg-rose-950/25 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{docError}</span>
              </div>
            )}
          </div>

          {/* Generated Documentation Viewer */}
          {docResult && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B0F17] p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <h4 className="text-base font-semibold text-slate-100">{docResult.title}</h4>
                  <p className="text-xs text-slate-400 mt-0.5">{docResult.summary}</p>
                </div>

                <button
                  onClick={() => handleCopy(docResult.content)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono flex items-center gap-1.5 transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Markdown'}</span>
                </button>
              </div>

              {/* Mermaid Architecture Visualizer if present */}
              {docResult.mermaid_diagram && (
                <div className="p-4 rounded-xl bg-indigo-950/20 border border-indigo-500/30 space-y-2">
                  <div className="flex items-center gap-2 text-indigo-300 font-mono text-xs font-semibold">
                    <Layers className="w-4 h-4" />
                    <span>Architecture Diagram Definition (Mermaid)</span>
                  </div>
                  <pre className="p-3 rounded-lg bg-slate-950 text-indigo-200 text-xs font-mono overflow-x-auto">
                    {docResult.mermaid_diagram}
                  </pre>
                </div>
              )}

              {/* Markdown Content Preview */}
              <div className="rounded-xl border border-slate-800 bg-[#090D14] p-5 max-h-[500px] overflow-y-auto">
                <pre className="text-xs font-mono text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {docResult.content}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
