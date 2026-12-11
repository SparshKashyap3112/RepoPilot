import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import cytoscape from 'cytoscape';
import {
  RefreshCw,
  Search,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  AlertTriangle,
  Layers,
  ArrowRight,
  FileCode,
  X,
  Target,
  Sparkles,
  Zap,
  Network,
} from 'lucide-react';
import { useRepository } from '../context/RepositoryContext';
import { RepositorySelector } from '../components/RepositorySelector';
import { graphService } from '../services/graphService';
import type {
  GraphDataResponse,
  GraphNode,
  TracePathResult,
  ImpactResult,
} from '../types/graph';

export const GraphExplorerPage: React.FC = () => {
  const { selectedRepoId, selectedRepository } = useRepository();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [graphData, setGraphData] = useState<GraphDataResponse | null>(null);

  // Filters & display options
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCommunities, setSelectedCommunities] = useState<string[]>([]);
  const [selectedExtensions, setSelectedExtensions] = useState<string[]>([]);
  const [includeExternal, setIncludeExternal] = useState(false);
  const [activeLayout, setActiveLayout] = useState<'cose' | 'circle' | 'concentric' | 'breadthfirst' | 'grid'>('cose');

  // Selected node & impact
  const [_selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedNodeData, setSelectedNodeData] = useState<GraphNode | null>(null);
  const [impactData, setImpactData] = useState<ImpactResult | null>(null);
  const [loadingImpact, setLoadingImpact] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<'details' | 'deps' | 'dependents' | 'impact'>('details');

  // Dependency tracing state
  const [traceSourceId, setTraceSourceId] = useState<string>('');
  const [traceTargetId, setTraceTargetId] = useState<string>('');
  const [traceResult, setTraceResult] = useState<TracePathResult | null>(null);
  const [isTracing, setIsTracing] = useState(false);

  // Cytoscape ref & container
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);

  // Fetch graph data
  const loadGraph = useCallback(async (repoId: string, withExternal: boolean) => {
    setLoading(true);
    setError(null);
    setGraphData(null);
    setSelectedNodeId(null);
    setSelectedNodeData(null);
    setImpactData(null);
    setTraceResult(null);
    setTraceSourceId('');
    setTraceTargetId('');
    setSelectedCommunities([]);
    setSelectedExtensions([]);
    setSearchTerm('');

    try {
      const data = await graphService.getGraphData(repoId, withExternal, 500);
      setGraphData(data);
    } catch (err) {
      console.error('Failed to load dependency graph:', err);
      setError(err instanceof Error ? err.message : 'Could not generate codebase graph.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedRepoId) {
      loadGraph(selectedRepoId, includeExternal);
    } else {
      setGraphData(null);
      setSelectedNodeData(null);
      setImpactData(null);
      setTraceResult(null);
      setError(null);
    }
  }, [selectedRepoId, includeExternal, loadGraph]);

  // Available file extensions
  const availableExtensions = useMemo(() => {
    if (!graphData) return [];
    const exts = new Set<string>();
    graphData.nodes.forEach(n => {
      if (n.extension && n.type !== 'package') exts.add(n.extension);
    });
    return Array.from(exts).sort();
  }, [graphData]);

  // Communities list
  const communitiesList = useMemo(() => {
    if (!graphData) return [];
    return Object.values(graphData.communities);
  }, [graphData]);

  // Initialize or re-populate Cytoscape
  useEffect(() => {
    if (!containerRef.current || !graphData) return;

    // Destroy existing instance
    if (cyRef.current) {
      cyRef.current.destroy();
      cyRef.current = null;
    }

    try {
      const cy = cytoscape({
        container: containerRef.current,
        elements: graphData.elements,
        style: [
          {
            selector: 'node',
            style: {
              'background-color': 'data(color)',
              'border-color': 'data(border_color)',
              'border-width': 2,
              'width': 'data(size)',
              'height': 'data(size)',
              'label': 'data(label)',
              'color': '#F1F5F9',
              'font-size': 11,
              'font-weight': 600,
              'font-family': 'JetBrains Mono, monospace, system-ui',
              'text-valign': 'bottom',
              'text-margin-y': 7,
              'text-outline-color': '#09090B',
              'text-outline-width': 2,
              'text-outline-opacity': 0.9,
              'transition-property': 'background-color, border-color, border-width, opacity',
              'transition-duration': 250,
            },
          },
          {
            selector: 'node[type = "package"]',
            style: {
              'shape': 'round-rectangle',
              'background-color': '#334155',
              'border-color': '#64748B',
              'border-width': 1.5,
              'width': 26,
              'height': 20,
              'font-size': 9,
              'color': '#94A3B8',
            },
          },
          {
            selector: 'node[?is_circular]',
            style: {
              'border-color': '#FF9F1C',
              'border-width': 3,
            },
          },
          {
            selector: 'edge',
            style: {
              'width': 1.5,
              'curve-style': 'bezier',
              'target-arrow-shape': 'triangle',
              'line-color': 'rgba(148, 163, 184, 0.25)',
              'target-arrow-color': 'rgba(148, 163, 184, 0.45)',
              'arrow-scale': 0.8,
              'transition-property': 'line-color, target-arrow-color, width, opacity',
              'transition-duration': 250,
            },
          },
          {
            selector: 'edge[?is_circular]',
            style: {
              'line-color': '#FF9F1C',
              'target-arrow-color': '#FF9F1C',
              'line-style': 'dashed',
              'width': 2.5,
              'arrow-scale': 1.1,
            },
          },
          {
            selector: '.hidden',
            style: {
              'display': 'none',
            },
          },
          {
            selector: '.dimmed',
            style: {
              'opacity': 0.12,
            },
          },
          {
            selector: '.focused',
            style: {
              'opacity': 1,
            },
          },
          {
            selector: '.highlighted-node',
            style: {
              'border-color': '#B7FF55',
              'border-width': 4,
              'z-index': 999,
            },
          },
          {
            selector: '.highlighted-edge',
            style: {
              'line-color': '#B7FF55',
              'target-arrow-color': '#B7FF55',
              'width': 3.5,
              'arrow-scale': 1.3,
              'z-index': 998,
            },
          },
          {
            selector: ':selected',
            style: {
              'border-color': '#B7FF55',
              'border-width': 4,
            },
          },
        ] as any,
        layout: {
          name: activeLayout,
          animate: true,
          animationDuration: 600,
          fit: true,
          padding: 60,
          ...(activeLayout === 'cose'
            ? {
                nodeRepulsion: () => 6500,
                idealEdgeLength: () => 110,
                edgeElasticity: () => 100,
                gravity: 0.22,
                numIter: 1000,
              }
            : {}),
        },
        minZoom: 0.15,
        maxZoom: 4.5,
        wheelSensitivity: 0.25,
      });

      // Events: tap node
      cy.on('tap', 'node', (evt) => {
        const node = evt.target;
        const id = node.id();
        setSelectedNodeId(id);
        const nodeMeta = graphData.nodes.find((n) => n.id === id) || null;
        setSelectedNodeData(nodeMeta);

        // Fetch impact
        if (selectedRepository && nodeMeta && nodeMeta.type !== 'package') {
          setLoadingImpact(true);
          graphService
            .calculateImpact(selectedRepository.id, id)
            .then(setImpactData)
            .catch(console.error)
            .finally(() => setLoadingImpact(false));
        }
      });

      // Events: tap background
      cy.on('tap', (evt) => {
        if (evt.target === cy) {
          setSelectedNodeId(null);
          setSelectedNodeData(null);
          setImpactData(null);
          cy.elements().removeClass('dimmed focused');
        }
      });

      // Events: hover node
      cy.on('mouseover', 'node', (evt) => {
        const node = evt.target;
        const neighborhood = node.neighborhood().add(node);
        cy.elements().addClass('dimmed');
        neighborhood.removeClass('dimmed').addClass('focused');
      });

      cy.on('mouseout', 'node', () => {
        cy.elements().removeClass('dimmed focused');
      });

      cyRef.current = cy;
    } catch (err) {
      console.error('Error mounting Cytoscape:', err);
    }

    return () => {
      if (cyRef.current) {
        cyRef.current.destroy();
        cyRef.current = null;
      }
    };
  }, [graphData, activeLayout, selectedRepository]);

  // Apply filters on node visibility
  useEffect(() => {
    if (!cyRef.current || !graphData) return;
    const cy = cyRef.current;

    cy.batch(() => {
      cy.nodes().forEach((node) => {
        const data = node.data();
        const matchesCommunity =
          selectedCommunities.length === 0 || selectedCommunities.includes(data.community);
        const matchesExtension =
          selectedExtensions.length === 0 || selectedExtensions.includes(data.extension);
        const matchesSearch =
          !searchTerm.trim() ||
          data.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          data.path?.toLowerCase().includes(searchTerm.toLowerCase());

        if (matchesCommunity && matchesExtension && matchesSearch) {
          node.removeClass('hidden');
        } else {
          node.addClass('hidden');
        }
      });
    });
  }, [selectedCommunities, selectedExtensions, searchTerm, graphData]);

  // Layout runner
  const handleLayoutChange = (layoutName: 'cose' | 'circle' | 'concentric' | 'breadthfirst' | 'grid') => {
    setActiveLayout(layoutName);
    if (!cyRef.current) return;
    const layout = cyRef.current.layout({
      name: layoutName,
      animate: true,
      animationDuration: 500,
      fit: true,
      padding: 50,
      ...(layoutName === 'cose'
        ? {
            nodeRepulsion: () => 6500,
            idealEdgeLength: () => 110,
            gravity: 0.22,
          }
        : {}),
    });
    layout.run();
  };

  // Jump/Pan to a specific node
  const jumpToNode = (nodeId: string) => {
    if (!cyRef.current) return;
    const node = cyRef.current.getElementById(nodeId);
    if (node && node.length > 0) {
      node.removeClass('hidden');
      cyRef.current.animate({
        center: { eles: node },
        zoom: 1.8,
        duration: 400,
      });
      setSelectedNodeId(nodeId);
      const meta = graphData?.nodes.find((n) => n.id === nodeId) || null;
      setSelectedNodeData(meta);

      if (selectedRepository && meta && meta.type !== 'package') {
        setLoadingImpact(true);
        graphService
          .calculateImpact(selectedRepository.id, nodeId)
          .then(setImpactData)
          .catch(console.error)
          .finally(() => setLoadingImpact(false));
      }
    }
  };

  // Run Dependency Trace
  const handleTracePath = async () => {
    if (!selectedRepository || !traceSourceId || !traceTargetId) return;
    setIsTracing(true);
    try {
      const res = await graphService.tracePath(selectedRepository.id, traceSourceId, traceTargetId);
      setTraceResult(res);

      if (cyRef.current && res.found) {
        const cy = cyRef.current;
        cy.elements().removeClass('highlighted-node highlighted-edge');

        res.path_nodes.forEach((id) => {
          cy.getElementById(id).addClass('highlighted-node');
        });
        res.path_edges.forEach((edgeId) => {
          cy.getElementById(edgeId).addClass('highlighted-edge');
        });

        const pathEles = cy.collection();
        res.path_nodes.forEach((id) => pathEles.merge(cy.getElementById(id)));
        cy.animate({
          fit: { eles: pathEles, padding: 80 },
          duration: 500,
        });
      }
    } catch (err) {
      console.error('Trace failed:', err);
    } finally {
      setIsTracing(false);
    }
  };

  const handleClearTrace = () => {
    setTraceResult(null);
    setTraceSourceId('');
    setTraceTargetId('');
    if (cyRef.current) {
      cyRef.current.elements().removeClass('highlighted-node highlighted-edge');
      cyRef.current.fit(undefined, 50);
    }
  };

  // Export PNG screenshot
  const handleExportPNG = () => {
    if (!cyRef.current) return;
    const png64 = cyRef.current.png({
      output: 'blob',
      bg: '#09090B',
      full: true,
      scale: 2,
    });
    const url = URL.createObjectURL(png64);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selectedRepository?.name || 'repopilot'}-dependency-network.png`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Filter toggle helpers
  const toggleCommunity = (commName: string) => {
    setSelectedCommunities((prev) =>
      prev.includes(commName) ? prev.filter((c) => c !== commName) : [...prev, commName]
    );
  };

  const toggleExtension = (ext: string) => {
    setSelectedExtensions((prev) =>
      prev.includes(ext) ? prev.filter((e) => e !== ext) : [...prev, ext]
    );
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] bg-[#050505] text-zinc-100 overflow-hidden">
      {/* 1. TOP HEADER BAR */}
      <header className="h-14 border-b border-white/5 bg-[#080808] px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#B7FF55]/10 border border-[#B7FF55]/20 flex items-center justify-center text-[#B7FF55]">
            <Network className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-wide flex items-center gap-2">
              Codebase Dependency Graph Explorer
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#B7FF55]/15 text-[#B7FF55] font-mono font-medium">
                LIVE TOPOLOGY
              </span>
            </h1>
          </div>
        </div>

        {/* Repository selector & global metrics */}
        <div className="flex items-center gap-3">
          <RepositorySelector compact />

          {/* Quick Metrics Badges */}
          {graphData && (
            <div className="hidden lg:flex items-center gap-2 bg-[#12131A] border border-white/5 rounded-xl px-3 py-1">
              <span className="text-xs text-zinc-400">
                Nodes: <strong className="text-white font-mono">{graphData.summary.total_nodes}</strong>
              </span>
              <span className="text-zinc-600">•</span>
              <span className="text-xs text-zinc-400">
                Edges: <strong className="text-white font-mono">{graphData.summary.total_edges}</strong>
              </span>
              <span className="text-zinc-600">•</span>
              <span className="text-xs text-zinc-400">
                Communities: <strong className="text-[#B7FF55] font-mono">{graphData.summary.communities_count}</strong>
              </span>
              {graphData.summary.circular_dependencies_count > 0 && (
                <>
                  <span className="text-zinc-600">•</span>
                  <span className="text-xs text-[#FF9F1C] flex items-center gap-1 font-semibold">
                    <AlertTriangle className="w-3 h-3" />
                    {graphData.summary.circular_dependencies_count} Cycles
                  </span>
                </>
              )}
            </div>
          )}

          {/* Refresh action */}
          <button
            onClick={() => selectedRepository && loadGraph(selectedRepository.id, includeExternal)}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#12131A] hover:bg-zinc-800 border border-white/10 text-xs font-medium text-zinc-200 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#B7FF55]' : ''}`} />
            <span>Reload</span>
          </button>
        </div>
      </header>

      {/* 2. MAIN 3-PANE WORKSPACE */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* LEFT CONTROLS & FILTER DRAWER */}
        <aside className="w-72 lg:w-80 border-r border-white/5 bg-[#09090B] flex flex-col shrink-0 overflow-y-auto">
          {/* Search Box */}
          <div className="p-3 border-b border-white/5">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search files or modules..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-[#141725] text-xs text-zinc-200 pl-9 pr-8 py-2 rounded-xl border border-white/10 focus:outline-none focus:border-[#B7FF55]/60 placeholder:text-zinc-500 transition"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="p-3 space-y-4">
            {/* Architectural Subsystems / Communities */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#B7FF55]" />
                  Subsystems ({communitiesList.length})
                </span>
                {selectedCommunities.length > 0 && (
                  <button
                    onClick={() => setSelectedCommunities([])}
                    className="text-[10px] text-[#B7FF55] hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                {communitiesList.map((comm) => {
                  const isSelected = selectedCommunities.includes(comm.name);
                  return (
                    <button
                      key={comm.id}
                      onClick={() => toggleCommunity(comm.name)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition text-left ${
                        isSelected
                          ? 'bg-zinc-800 border border-white/20 text-white'
                          : 'hover:bg-zinc-900/80 text-zinc-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: comm.color }}
                        />
                        <span className="truncate">{comm.name}</span>
                      </div>
                      <span className="text-[10px] font-mono text-zinc-500 ml-2 shrink-0">
                        {comm.file_count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* File Extensions Filter */}
            {availableExtensions.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                    <FileCode className="w-3.5 h-3.5 text-[#22D3EE]" />
                    File Types
                  </span>
                  {selectedExtensions.length > 0 && (
                    <button
                      onClick={() => setSelectedExtensions([])}
                      className="text-[10px] text-[#22D3EE] hover:underline"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {availableExtensions.map((ext) => {
                    const isSelected = selectedExtensions.includes(ext);
                    return (
                      <button
                        key={ext}
                        onClick={() => toggleExtension(ext)}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-mono border transition ${
                          isSelected
                            ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-[#22D3EE]'
                            : 'bg-zinc-900 border-white/5 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {ext}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* External packages toggle */}
            <div className="pt-2 border-t border-white/5">
              <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                <span>Include External Libraries</span>
                <input
                  type="checkbox"
                  checked={includeExternal}
                  onChange={(e) => setIncludeExternal(e.target.checked)}
                  className="rounded bg-zinc-800 border-zinc-700 text-[#B7FF55] focus:ring-0 cursor-pointer"
                />
              </label>
            </div>

            {/* DEPENDENCY PATH TRACER TOOL */}
            <div className="pt-3 border-t border-white/5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                <Target className="w-3.5 h-3.5 text-[#B7FF55]" />
                Trace Dependency Path
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] text-zinc-400 uppercase font-mono">Source Node</label>
                <select
                  aria-label="Trace Source Node"
                  value={traceSourceId}
                  onChange={(e) => setTraceSourceId(e.target.value)}
                  className="w-full bg-[#141725] text-xs text-zinc-200 border border-white/10 rounded-lg p-1.5 focus:outline-none focus:border-[#B7FF55]/50"
                >
                  <option value="">Select source file...</option>
                  {graphData?.nodes
                    .filter((n) => n.type !== 'package')
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.path}
                      </option>
                    ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] text-zinc-400 uppercase font-mono">Target Node</label>
                <select
                  aria-label="Trace Target Node"
                  value={traceTargetId}
                  onChange={(e) => setTraceTargetId(e.target.value)}
                  className="w-full bg-[#141725] text-xs text-zinc-200 border border-white/10 rounded-lg p-1.5 focus:outline-none focus:border-[#B7FF55]/50"
                >
                  <option value="">Select target file...</option>
                  {graphData?.nodes
                    .filter((n) => n.type !== 'package')
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.path}
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleTracePath}
                  disabled={!traceSourceId || !traceTargetId || isTracing}
                  className="flex-1 py-1.5 rounded-lg bg-[#B7FF55] hover:bg-[#A8F044] text-black font-semibold text-xs transition disabled:opacity-40 flex items-center justify-center gap-1"
                >
                  <Zap className="w-3.5 h-3.5" />
                  {isTracing ? 'Tracing...' : 'Trace Path'}
                </button>
                {traceResult && (
                  <button
                    onClick={handleClearTrace}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-300"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Trace Result summary */}
              {traceResult && (
                <div
                  className={`p-2.5 rounded-xl border text-xs ${
                    traceResult.found
                      ? 'bg-[#B7FF55]/10 border-[#B7FF55]/30 text-zinc-200'
                      : 'bg-red-500/10 border-red-500/30 text-red-300'
                  }`}
                >
                  {traceResult.found ? (
                    <div>
                      <div className="font-semibold text-[#B7FF55] flex items-center gap-1.5 mb-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        Dependency Chain Found ({traceResult.hops} Hops)
                      </div>
                      <div className="space-y-1 font-mono text-[11px]">
                        {traceResult.path_nodes.map((p, idx) => (
                          <div
                            key={idx}
                            onClick={() => jumpToNode(p)}
                            className="cursor-pointer hover:text-[#B7FF55] flex items-center gap-1 truncate"
                          >
                            <span className="text-zinc-500">{idx + 1}.</span>
                            <span className="truncate">{p}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div>{traceResult.message || 'No dependency path found between these files.'}</div>
                  )}
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* CENTER INTERACTIVE GRAPH CANVAS */}
        <main className="flex-1 relative bg-[#09090B] flex flex-col overflow-hidden">
          {/* FLOATING TOP-RIGHT CANVAS TOOLBAR */}
          <div className="absolute top-4 right-4 z-20 flex items-center gap-2 bg-[#141725]/90 backdrop-blur-md border border-white/10 rounded-2xl p-1.5 shadow-2xl">
            {/* Layout selector */}
            <div className="flex items-center gap-1 px-1">
              {(['cose', 'circle', 'concentric', 'breadthfirst', 'grid'] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => handleLayoutChange(l)}
                  className={`px-2 py-1 rounded-lg text-xs capitalize transition ${
                    activeLayout === l
                      ? 'bg-[#B7FF55] text-black font-semibold'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                  }`}
                >
                  {l === 'cose' ? 'Force' : l === 'breadthfirst' ? 'Tree' : l}
                </button>
              ))}
            </div>

            <div className="w-[1px] h-5 bg-white/10" />

            {/* Zoom & Fit controls */}
            <button
              onClick={() => cyRef.current?.zoom(cyRef.current.zoom() * 1.25)}
              className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => cyRef.current?.zoom(cyRef.current.zoom() * 0.8)}
              className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={() => cyRef.current?.fit(undefined, 50)}
              className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition"
              title="Fit to Screen"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleExportPNG}
              className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition"
              title="Export High-Res PNG"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>

          {/* Canvas container */}
          <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

          {/* Loading overlay */}
          {loading && (
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center z-30">
              <RefreshCw className="w-8 h-8 text-[#B7FF55] animate-spin mb-3" />
              <div className="text-sm font-medium text-zinc-200">Analyzing repository dependencies...</div>
              <div className="text-xs text-zinc-500 mt-1">Extracting AST import graphs and community clusters</div>
            </div>
          )}

          {/* Error overlay */}
          {error && (
            <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-30 p-6 text-center">
              <AlertTriangle className="w-10 h-10 text-red-500 mb-3" />
              <div className="text-sm font-semibold text-white mb-1">Graph Generation Error</div>
              <div className="text-xs text-zinc-400 max-w-md">{error}</div>
              <button
                onClick={() => selectedRepository && loadGraph(selectedRepository.id, includeExternal)}
                className="mt-4 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white"
              >
                Try Again
              </button>
            </div>
          )}
        </main>

        {/* RIGHT INSPECTOR & IMPACT PANEL */}
        <aside className="w-80 lg:w-96 border-l border-white/5 bg-[#09090B] flex flex-col shrink-0 overflow-y-auto">
          {selectedNodeData ? (
            <div className="p-4 space-y-4">
              {/* Header */}
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: selectedNodeData.color }}
                    />
                    <h2 className="text-sm font-bold text-white font-mono truncate max-w-[200px]">
                      {selectedNodeData.name}
                    </h2>
                  </div>
                  <div className="text-[11px] text-zinc-400 font-mono break-all">
                    {selectedNodeData.path}
                  </div>
                </div>
                <button
                  onClick={() => {
                    setSelectedNodeId(null);
                    setSelectedNodeData(null);
                    setImpactData(null);
                  }}
                  className="text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Badges */}
              <div className="flex flex-wrap gap-1.5">
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                  style={{
                    backgroundColor: `${selectedNodeData.color}20`,
                    color: selectedNodeData.color,
                  }}
                >
                  {selectedNodeData.community}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-zinc-800 text-zinc-300">
                  {selectedNodeData.lines} LOC
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-zinc-800 text-zinc-300">
                  {(selectedNodeData.size_bytes / 1024).toFixed(1)} KB
                </span>
                {selectedNodeData.is_circular && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FF9F1C]/20 text-[#FF9F1C] border border-[#FF9F1C]/40 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Circular Loop
                  </span>
                )}
              </div>

              {/* Degrees Stats Cards */}
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-[#141725] p-3 rounded-xl border border-white/5">
                  <div className="text-[10px] text-zinc-400 uppercase font-semibold">Incoming (Dependents)</div>
                  <div className="text-xl font-bold text-white font-mono mt-1">
                    {selectedNodeData.in_degree}
                  </div>
                  <div className="text-[10px] text-zinc-500">Files import this</div>
                </div>
                <div className="bg-[#141725] p-3 rounded-xl border border-white/5">
                  <div className="text-[10px] text-zinc-400 uppercase font-semibold">Outgoing (Dependencies)</div>
                  <div className="text-xl font-bold text-white font-mono mt-1">
                    {selectedNodeData.out_degree}
                  </div>
                  <div className="text-[10px] text-zinc-500">Imports made</div>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-white/10 text-xs">
                {(['details', 'deps', 'dependents', 'impact'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setInspectorTab(tab)}
                    className={`flex-1 pb-2 font-medium capitalize transition text-center border-b-2 ${
                      inspectorTab === tab
                        ? 'border-[#B7FF55] text-[#B7FF55]'
                        : 'border-transparent text-zinc-400 hover:text-white'
                    }`}
                  >
                    {tab === 'deps' ? 'Imports' : tab === 'dependents' ? 'Dependents' : tab}
                  </button>
                ))}
              </div>

              {/* Tab 1: Details */}
              {inspectorTab === 'details' && (
                <div className="space-y-3 text-xs">
                  <div className="p-3 bg-[#141725] rounded-xl border border-white/5 space-y-2">
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Total Degree:</span>
                      <strong className="text-white font-mono">{selectedNodeData.total_degree}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Subsystem:</span>
                      <span className="text-zinc-200">{selectedNodeData.community}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-400">File Type:</span>
                      <span className="font-mono text-zinc-200">{selectedNodeData.extension}</span>
                    </div>
                  </div>

                  {selectedNodeData.external_dependencies.length > 0 && (
                    <div>
                      <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                        External Packages ({selectedNodeData.external_dependencies.length})
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {selectedNodeData.external_dependencies.map((pkg) => (
                          <span
                            key={pkg}
                            className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono text-[11px]"
                          >
                            {pkg}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Outgoing Dependencies */}
              {inspectorTab === 'deps' && (
                <div className="space-y-2">
                  <div className="text-[11px] text-zinc-400">
                    Files imported by <code className="text-[#B7FF55]">{selectedNodeData.name}</code>:
                  </div>
                  {selectedNodeData.internal_dependencies.length === 0 ? (
                    <div className="p-3 text-center text-zinc-500 text-xs bg-[#141725] rounded-xl">
                      No internal codebase dependencies.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                      {selectedNodeData.internal_dependencies.map((dep) => (
                        <div
                          key={dep}
                          onClick={() => jumpToNode(dep)}
                          className="p-2 rounded-lg bg-[#141725] hover:bg-zinc-800 border border-white/5 cursor-pointer flex items-center justify-between text-xs transition"
                        >
                          <span className="font-mono text-zinc-300 truncate">{dep}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-zinc-500 shrink-0 ml-2" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: Incoming Dependents */}
              {inspectorTab === 'dependents' && (
                <div className="space-y-2">
                  <div className="text-[11px] text-zinc-400">
                    Files that depend on <code className="text-[#B7FF55]">{selectedNodeData.name}</code>:
                  </div>
                  {impactData?.direct_dependents.length === 0 ? (
                    <div className="p-3 text-center text-zinc-500 text-xs bg-[#141725] rounded-xl">
                      No internal files depend on this file.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                      {impactData?.direct_dependents.map((dep) => (
                        <div
                          key={dep}
                          onClick={() => jumpToNode(dep)}
                          className="p-2 rounded-lg bg-[#141725] hover:bg-zinc-800 border border-white/5 cursor-pointer flex items-center justify-between text-xs transition"
                        >
                          <span className="font-mono text-zinc-300 truncate">{dep}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-zinc-500 shrink-0 ml-2" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 4: Downstream Impact / Blast Radius */}
              {inspectorTab === 'impact' && (
                <div className="space-y-3">
                  {loadingImpact ? (
                    <div className="p-6 text-center text-zinc-400 flex flex-col items-center">
                      <RefreshCw className="w-5 h-5 text-[#B7FF55] animate-spin mb-2" />
                      <span>Computing blast radius...</span>
                    </div>
                  ) : impactData ? (
                    <div className="space-y-3">
                      {/* Blast Radius Gauge */}
                      <div className="p-3 rounded-xl bg-[#141725] border border-white/5 space-y-2">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-zinc-400">Repository Blast Radius:</span>
                          <strong className="text-lg font-bold font-mono text-[#B7FF55]">
                            {impactData.blast_radius_percent}%
                          </strong>
                        </div>
                        <div className="w-full bg-zinc-800 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-[#B7FF55] h-full rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, impactData.blast_radius_percent)}%` }}
                          />
                        </div>
                        <div className="text-[10px] text-zinc-500">
                          {impactData.total_affected_count} total files affected if this file breaks.
                        </div>
                      </div>

                      {/* Direct vs Indirect */}
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2.5 bg-[#141725] rounded-xl border border-white/5">
                          <div className="text-[10px] text-zinc-400">Directly Affected</div>
                          <div className="text-base font-bold font-mono text-white mt-0.5">
                            {impactData.direct_dependents_count}
                          </div>
                        </div>
                        <div className="p-2.5 bg-[#141725] rounded-xl border border-white/5">
                          <div className="text-[10px] text-zinc-400">Indirect Cascades</div>
                          <div className="text-base font-bold font-mono text-white mt-0.5">
                            {impactData.indirect_dependents_count}
                          </div>
                        </div>
                      </div>

                      {/* Cascading affected list */}
                      {impactData.indirect_dependents.length > 0 && (
                        <div>
                          <div className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                            Cascading Impact Chain
                          </div>
                          <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                            {impactData.indirect_dependents.map((file) => (
                              <div
                                key={file}
                                onClick={() => jumpToNode(file)}
                                className="p-1.5 rounded bg-zinc-900/80 hover:bg-zinc-800 text-[11px] font-mono text-zinc-300 truncate cursor-pointer"
                              >
                                {file}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          ) : (
            /* DEFAULT ARCHITECTURE OVERVIEW (WHEN NO NODE SELECTED) */
            <div className="p-4 space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                  Architectural Insights
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Click any node on the canvas to inspect its direct imports, dependents, and cascading blast radius.
                </p>
              </div>

              {/* Circular Dependencies Alert Box */}
              {graphData && graphData.analytics.circular_count > 0 && (
                <div className="p-3 rounded-xl bg-[#FF9F1C]/10 border border-[#FF9F1C]/30 text-zinc-200 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-xs text-[#FF9F1C]">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{graphData.analytics.circular_count} Circular Dependency Detected</span>
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Cycles introduce tight coupling and make code difficult to refactor.
                  </div>
                  <div className="space-y-1.5 pt-1">
                    {graphData.analytics.circular_dependencies.map((cycle, idx) => (
                      <div
                        key={idx}
                        className="p-2 rounded bg-zinc-900/90 font-mono text-[10px] text-[#FF9F1C] border border-[#FF9F1C]/20"
                      >
                        {cycle.join(' ➔ ')}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* High-Coupling Hubs */}
              {graphData && graphData.analytics.top_coupled_modules.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                    Top Coupled Modules (Hubs)
                  </div>
                  <div className="space-y-1.5">
                    {graphData.analytics.top_coupled_modules.slice(0, 6).map((mod) => (
                      <div
                        key={mod.id}
                        onClick={() => jumpToNode(mod.id)}
                        className="p-2 rounded-xl bg-[#141725] hover:bg-zinc-800 border border-white/5 cursor-pointer flex items-center justify-between text-xs transition"
                      >
                        <div className="truncate mr-2">
                          <div className="font-mono text-zinc-200 truncate">{mod.name}</div>
                          <div className="text-[10px] text-zinc-500 truncate">{mod.community}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-[#B7FF55]">
                            {mod.total_degree} links
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Isolated Files */}
              {graphData && graphData.analytics.isolated_count > 0 && (
                <div>
                  <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                    Isolated Files ({graphData.analytics.isolated_count})
                  </div>
                  <div className="space-y-1">
                    {graphData.analytics.isolated_nodes.slice(0, 5).map((iso) => (
                      <div
                        key={iso.id}
                        onClick={() => jumpToNode(iso.id)}
                        className="p-2 rounded-lg bg-zinc-900/60 hover:bg-zinc-800 text-xs font-mono text-zinc-400 truncate cursor-pointer transition"
                      >
                        {iso.path}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
