/* ================================================
   Dark Web Crypto Flow Analyzer — Main React App
   Uses: React 18, D3.js v7, Recharts (via CDN + Babel Standalone)
   ================================================ */

'use strict';

const { useState, useEffect, useRef, useCallback } = React;
const { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid,
        Tooltip, Legend, ResponsiveContainer } = Recharts;

const API_BASE = 'http://localhost:8000';

// ─── Sample wallets for quick-select ──────────────────────────────────────────

const SAMPLE_WALLETS = [
  { address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7Divf',       label: 'RansomHub Wallet' },
  { address: '1FeexV6bAHb8ybZjqQMjJrcCrHGW9sb6uF',     label: 'AlphaBay Mirror' },
  { address: '1LdRcdxfbSnmCYYNdeYpUnztiYzVfBEQeC',     label: 'TorMixer v2' },
  { address: '1Pa5CCcd7PBoBvFhFtWcf3YWQBG7eEQRPe',     label: 'RaidForums Wallet' },
  { address: '14qViLJfdGaP4EeHnDyJbEGQysnCpwk3gd',     label: 'Coinbase Custody' },
  { address: '1NDyJtNTjmwk5xPNhjgAMu4HDHigtobu1s',     label: 'Kraken Exchange' },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const getRiskColor = (label) => {
  if (label === 'ILLEGAL')    return '#ff3333';
  if (label === 'SUSPICIOUS') return '#ffaa00';
  return '#00ff41';
};

const getEntityBadgeClass = (tag) => {
  if (!tag) return 'badge-clean';
  const map = {
    'Ransomware': 'badge-ransomware',
    'Drug Marketplace': 'badge-drug',
    'Stolen Data': 'badge-stolen',
    'Mixer': 'badge-mixer',
    'Clean': 'badge-clean',
  };
  return map[tag] || 'badge-clean';
};

const shortAddr = (addr) => addr ? `${addr.slice(0, 8)}…${addr.slice(-4)}` : '—';
const shortHash = (hash) => hash ? `${hash.slice(0, 10)}…${hash.slice(-6)}` : '—';

const RiskBadge = ({ label }) => (
  <span className={`badge badge-${label}`}>{label}</span>
);

const EntityBadge = ({ tag }) => (
  <span className={`badge ${getEntityBadgeClass(tag)}`}>{tag || 'Clean'}</span>
);

const ScoreBar = ({ score }) => {
  const color = score >= 80 ? '#ff3333' : score >= 40 ? '#ffaa00' : '#00ff41';
  return (
    <div className="score-bar-wrap">
      <div className="score-bar-track">
        <div className="score-bar-fill" style={{ width: `${score}%`, background: color }} />
      </div>
      <span style={{ color, fontSize: 12, minWidth: 28 }}>{score}</span>
    </div>
  );
};

// ─── AlertBanner ─────────────────────────────────────────────────────────────

const AlertBanner = ({ nodes }) => {
  const illegal = nodes.filter(n => n.risk_label === 'ILLEGAL');
  const high    = nodes.filter(n => n.risk_score > 70);
  if (high.length === 0) return null;

  const entityNames = [...new Set(
    illegal.map(n => n.entity_name || n.entity_tag).filter(Boolean)
  )].slice(0, 3).join(', ');

  return (
    <div className="alert-banner">
      <div className="alert-icon">🚨</div>
      <div className="alert-text">
        <div className="alert-title">HIGH RISK: DARK WEB ACTIVITY DETECTED</div>
        <div className="alert-subtitle">
          {high.length} wallet(s) score above 70 in this chain.
          {entityNames ? ` Entities: ${entityNames}` : ''}
        </div>
      </div>
    </div>
  );
};

// ─── Sidebar ──────────────────────────────────────────────────────────────────

const NAV_ITEMS = [
  { id: 'analyzer',  icon: '🔍', label: 'Wallet Analyzer' },
  { id: 'dashboard', icon: '📊', label: 'Dashboard' },
  { id: 'flagged',   icon: '⚠️',  label: 'Flagged Transactions' },
  { id: 'reports',   icon: '📝', label: 'Submit Report' },
];

const Sidebar = ({ page, setPage }) => (
  <div className="sidebar">
    <div className="sidebar-logo">
      <div className="logo-icon">🕸️</div>
      <div className="logo-title">CryptoFlow<br/>Analyzer</div>
      <div className="logo-sub">Dark Web Intelligence</div>
    </div>

    <nav className="sidebar-nav">
      <div className="nav-label">Navigation</div>
      {NAV_ITEMS.map(item => (
        <div
          key={item.id}
          className={`nav-item${page === item.id ? ' active' : ''}`}
          onClick={() => setPage(item.id)}
        >
          <span className="nav-icon">{item.icon}</span>
          <span>{item.label}</span>
        </div>
      ))}
    </nav>

    <div className="sidebar-footer">
      <span className="status-dot" />
      System Online
      <br />
      <span style={{ fontSize: 9, opacity: 0.5 }}>API: {API_BASE}</span>
    </div>
  </div>
);

// ─── TransactionGraph (D3) ────────────────────────────────────────────────────

const TransactionGraph = ({ nodes, edges, onNodeClick }) => {
  const svgRef      = useRef(null);
  const tooltipRef  = useRef(null);
  const simRef      = useRef(null);

  useEffect(() => {
    if (!nodes || nodes.length === 0 || !svgRef.current) return;

    const svgEl  = svgRef.current;
    const width  = svgEl.clientWidth  || 800;
    const height = svgEl.clientHeight || 520;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    // ── Arrow markers for each risk color ────────
    const defs = svg.append('defs');
    const markerData = [
      { id: 'arrow-ILLEGAL',    color: '#ff3333' },
      { id: 'arrow-SUSPICIOUS', color: '#ffaa00' },
      { id: 'arrow-LEGAL',      color: '#00ff41' },
    ];
    markerData.forEach(({ id, color }) => {
      defs.append('marker')
        .attr('id', id)
        .attr('viewBox', '0 -5 10 10')
        .attr('refX', 28)
        .attr('refY', 0)
        .attr('markerWidth', 6)
        .attr('markerHeight', 6)
        .attr('orient', 'auto')
        .append('path')
        .attr('d', 'M0,-5L10,0L0,5')
        .attr('fill', color)
        .attr('opacity', 0.7);
    });

    // ── Radial gradient bg ────────────────────────
    const radial = defs.append('radialGradient').attr('id', 'bg-grad')
      .attr('cx', '50%').attr('cy', '50%').attr('r', '60%');
    radial.append('stop').attr('offset', '0%').attr('stop-color', '#0a0f1a');
    radial.append('stop').attr('offset', '100%').attr('stop-color', '#03050a');

    svg.append('rect').attr('width', width).attr('height', height)
       .attr('fill', 'url(#bg-grad)');

    // Grid dots
    const dotSpacing = 40;
    for (let x = 0; x <= width; x += dotSpacing) {
      for (let y = 0; y <= height; y += dotSpacing) {
        svg.append('circle')
          .attr('cx', x).attr('cy', y)
          .attr('r', 1)
          .attr('fill', 'rgba(30,58,95,0.4)');
      }
    }

    const g = svg.append('g');

    // ── Zoom ─────────────────────────────────────
    const zoom = d3.zoom().scaleExtent([0.2, 4])
      .on('zoom', (event) => g.attr('transform', event.transform));
    svg.call(zoom);
    svg.on('dblclick.zoom', null);

    // ── Build node map for lookup ─────────────────
    const nodeMap = {};
    nodes.forEach(n => { nodeMap[n.id] = n; });

    // Build valid link data — only edges where both endpoints exist
    const linkData = edges
      .filter(e => nodeMap[e.source] && nodeMap[e.target])
      .map(e => ({ ...e, source: e.source, target: e.target }));

    // Clone nodes to avoid mutating props
    const nodeData = nodes.map(n => ({ ...n }));

    // ── Force simulation ──────────────────────────
    const simulation = d3.forceSimulation(nodeData)
      .force('link',      d3.forceLink(linkData).id(d => d.id).distance(120).strength(0.5))
      .force('charge',    d3.forceManyBody().strength(-350))
      .force('center',    d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide(38));

    simRef.current = simulation;

    // ── Links ─────────────────────────────────────
    const link = g.append('g').attr('class', 'links')
      .selectAll('line')
      .data(linkData)
      .enter().append('line')
      .attr('stroke', d => {
        const srcNode = nodeMap[typeof d.source === 'object' ? d.source.id : d.source];
        const dstNode = nodeMap[typeof d.target === 'object' ? d.target.id : d.target];
        const maxScore = Math.max(
          srcNode ? srcNode.risk_score : 0,
          dstNode ? dstNode.risk_score : 0
        );
        return maxScore >= 80 ? 'rgba(255,51,51,0.5)'
             : maxScore >= 40 ? 'rgba(255,170,0,0.4)'
             : 'rgba(0,255,65,0.2)';
      })
      .attr('stroke-width', 1.5)
      .attr('marker-end', d => {
        const srcNode = nodeMap[typeof d.source === 'object' ? d.source.id : d.source];
        if (!srcNode) return 'url(#arrow-LEGAL)';
        return `url(#arrow-${srcNode.risk_label || 'LEGAL'})`;
      });

    // ── Nodes ─────────────────────────────────────
    const tooltip = d3.select(tooltipRef.current);

    const node = g.append('g').attr('class', 'nodes')
      .selectAll('g')
      .data(nodeData)
      .enter().append('g')
      .style('cursor', 'pointer')
      .call(
        d3.drag()
          .on('start', (event, d) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x; d.fy = d.y;
          })
          .on('drag', (event, d) => { d.fx = event.x; d.fy = event.y; })
          .on('end', (event, d) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null; d.fy = null;
          })
      );

    // Outer glow ring
    node.append('circle')
      .attr('r', 24)
      .attr('fill', 'none')
      .attr('stroke', d => getRiskColor(d.risk_label))
      .attr('stroke-width', 1)
      .attr('opacity', 0.35);

    // Node body
    node.append('circle')
      .attr('r', 18)
      .attr('fill', d => `${getRiskColor(d.risk_label)}18`)
      .attr('stroke', d => getRiskColor(d.risk_label))
      .attr('stroke-width', 2);

    // Risk score text inside node
    node.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '0.35em')
      .attr('fill', d => getRiskColor(d.risk_label))
      .style('font-size', '10px')
      .style('font-family', "'Share Tech Mono', monospace")
      .style('pointer-events', 'none')
      .text(d => d.risk_score);

    // Address label below node
    node.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', 34)
      .attr('fill', '#8899aa')
      .style('font-size', '9px')
      .style('font-family', "'Share Tech Mono', monospace")
      .style('pointer-events', 'none')
      .text(d => shortAddr(d.address));

    // Hover tooltip
    node
      .on('mouseover', (event, d) => {
        tooltip.style('display', 'block')
          .html(`
            <div class="d3-tooltip-addr">${d.address}</div>
            <div class="d3-tooltip-row"><span>Risk Score</span><span style="color:${getRiskColor(d.risk_label)}">${d.risk_score} · ${d.risk_label}</span></div>
            <div class="d3-tooltip-row"><span>Entity</span><span>${d.entity_name || d.entity_tag || 'Unknown'}</span></div>
            <div class="d3-tooltip-row"><span>Category</span><span>${d.entity_tag || 'Clean'}</span></div>
            <div class="d3-tooltip-row"><span>Tx Count</span><span>${d.tx_count}</span></div>
            <div class="d3-tooltip-row"><span>Received</span><span>₿ ${(d.total_received||0).toFixed(4)}</span></div>
          `);
      })
      .on('mousemove', (event) => {
        tooltip
          .style('left', (event.clientX + 14) + 'px')
          .style('top',  (event.clientY - 10) + 'px');
      })
      .on('mouseleave', () => tooltip.style('display', 'none'))
      .on('click', (event, d) => {
        event.stopPropagation();
        if (onNodeClick) onNodeClick(d);
      });

    // ── Tick ─────────────────────────────────────
    simulation.on('tick', () => {
      link
        .attr('x1', d => d.source.x)
        .attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x)
        .attr('y2', d => d.target.y);
      node.attr('transform', d => `translate(${d.x},${d.y})`);
    });

    return () => { simulation.stop(); };
  }, [nodes, edges]);

  return (
    <div className="graph-container">
      <svg ref={svgRef} className="graph-svg" />
      <div ref={tooltipRef} className="d3-tooltip" style={{ display: 'none' }} />
      <div className="graph-hint">🖱️ Drag nodes · Scroll to zoom · Click node for details</div>
      <div className="legend">
        {[['LEGAL','#00ff41'],['SUSPICIOUS','#ffaa00'],['ILLEGAL','#ff3333']].map(([l,c]) => (
          <div key={l} className="legend-item">
            <div className="legend-dot" style={{ background: c, boxShadow: `0 0 4px ${c}` }} />
            <span>{l}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── NodeDetailPanel ──────────────────────────────────────────────────────────

const NodeDetailPanel = ({ node, onClose }) => {
  if (!node) return null;
  const color = getRiskColor(node.risk_label);
  return (
    <div className="node-detail">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontFamily: 'var(--text-heading)', fontSize: 15, fontWeight: 700, letterSpacing: 1 }}>
            WALLET DETAILS
          </span>
          <RiskBadge label={node.risk_label} />
          <EntityBadge tag={node.entity_tag} />
        </div>
        <button className="btn btn-secondary" onClick={onClose} style={{ padding: '4px 10px' }}>✕</button>
      </div>
      <div className="node-detail-addr">{node.address}</div>
      <div className="node-detail-grid">
        <div className="node-detail-item">
          <div className="node-detail-key">Risk Score</div>
          <div className="node-detail-val" style={{ color }}>{node.risk_score} / 100</div>
        </div>
        <div className="node-detail-item">
          <div className="node-detail-key">Entity Name</div>
          <div className="node-detail-val" style={{ fontSize: 14 }}>{node.entity_name || '—'}</div>
        </div>
        <div className="node-detail-item">
          <div className="node-detail-key">Transactions</div>
          <div className="node-detail-val" style={{ color: 'var(--blue)' }}>{node.tx_count}</div>
        </div>
        <div className="node-detail-item">
          <div className="node-detail-key">Total Received</div>
          <div className="node-detail-val" style={{ color: 'var(--green)', fontSize: 14 }}>₿ {(node.total_received||0).toFixed(6)}</div>
        </div>
        <div className="node-detail-item">
          <div className="node-detail-key">Total Sent</div>
          <div className="node-detail-val" style={{ color: 'var(--red)', fontSize: 14 }}>₿ {(node.total_sent||0).toFixed(6)}</div>
        </div>
      </div>
    </div>
  );
};

// ─── WalletAnalyzerPage ───────────────────────────────────────────────────────

const WalletAnalyzerPage = () => {
  const [address,     setAddress]     = useState('');
  const [result,      setResult]      = useState(null);
  const [loading,     setLoading]     = useState(false);
  const [error,       setError]       = useState('');
  const [selectedNode,setSelectedNode]= useState(null);

  const analyze = async (addr) => {
    const target = (addr || address).trim();
    if (!target) return;
    setLoading(true);
    setError('');
    setResult(null);
    setSelectedNode(null);
    try {
      const res  = await fetch(`${API_BASE}/analyze/${encodeURIComponent(target)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      const data = await res.json();
      setResult(data);
      setAddress(target);
    } catch (e) {
      setError(`Failed to connect to API: ${e.message}. Make sure the backend is running on ${API_BASE}`);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => { if (e.key === 'Enter') analyze(); };

  return (
    <div>
      <div className="page-header">
        <div className="page-title"><span className="page-title-icon">🔍</span> Wallet Analyzer</div>
        <div className="page-subtitle">Trace transaction chains and score wallet risk in real time</div>
      </div>

      {/* Input card */}
      <div className="wallet-input-card">
        <div className="card-title">🪙 Enter Wallet Address</div>
        <div className="wallet-input-row">
          <input
            id="wallet-address-input"
            className="wallet-input"
            placeholder="Enter BTC wallet address (e.g. 1A1zP1eP5Q…)"
            value={address}
            onChange={e => setAddress(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <button
            id="analyze-btn"
            className="btn btn-primary"
            onClick={() => analyze()}
            disabled={loading || !address.trim()}
          >
            {loading ? 'ANALYZING…' : '⚡ ANALYZE'}
          </button>
        </div>
        <div className="preset-wallets">
          <span className="preset-label">Quick Load → </span>
          {SAMPLE_WALLETS.map(w => (
            <button
              key={w.address}
              className="btn btn-secondary"
              onClick={() => { setAddress(w.address); analyze(w.address); }}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="error-msg">⚠️ {error}</div>
      )}

      {/* Loading */}
      {loading && (
        <div className="loading-wrap">
          <div className="loading-ring" />
          <div className="loading-text">Tracing blockchain…</div>
        </div>
      )}

      {/* Results */}
      {result && !loading && (
        <>
          <AlertBanner nodes={result.nodes} />

          {/* Summary bar */}
          <div className="card section-gap" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 10, color: 'var(--text-secondary)', letterSpacing: 2, textTransform: 'uppercase' }}>Root Wallet</div>
                <div style={{ color: 'var(--green)', fontSize: 12, marginTop: 3 }}>{result.root_wallet}</div>
              </div>
              <div>
                <div style={{ fontSize: 10, color: 'var(--text-secondary)', letterSpacing: 2, textTransform: 'uppercase' }}>Wallets Found</div>
                <div style={{ color: 'var(--blue)', fontFamily: 'var(--text-heading)', fontSize: 22, fontWeight: 700, marginTop: 2 }}>{result.nodes.length}</div>
              </div>
              <div>
                <div style={{ fontSize: 10, color: 'var(--text-secondary)', letterSpacing: 2, textTransform: 'uppercase' }}>Transactions</div>
                <div style={{ color: 'var(--blue)', fontFamily: 'var(--text-heading)', fontSize: 22, fontWeight: 700, marginTop: 2 }}>{result.edges.length}</div>
              </div>
              <div>
                <div style={{ fontSize: 10, color: 'var(--text-secondary)', letterSpacing: 2, textTransform: 'uppercase' }}>Illegal</div>
                <div style={{ color: 'var(--red)', fontFamily: 'var(--text-heading)', fontSize: 22, fontWeight: 700, marginTop: 2 }}>
                  {result.nodes.filter(n => n.risk_label === 'ILLEGAL').length}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 10, color: 'var(--text-secondary)', letterSpacing: 2, textTransform: 'uppercase' }}>Summary</div>
                <div style={{ color: 'var(--text-primary)', fontSize: 12, marginTop: 3, maxWidth: 400 }}>{result.summary}</div>
              </div>
            </div>
          </div>

          {/* D3 Graph */}
          <div className="section-gap">
            <div className="card-title" style={{ marginBottom: 10 }}>🕸️ Transaction Flow Graph</div>
            <TransactionGraph
              nodes={result.nodes}
              edges={result.edges}
              onNodeClick={setSelectedNode}
            />
          </div>

          {/* Node detail */}
          <NodeDetailPanel node={selectedNode} onClose={() => setSelectedNode(null)} />

          {/* Wallet table */}
          <div className="card" style={{ marginTop: 20 }}>
            <div className="card-title">📋 Wallet Summary</div>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Address</th>
                    <th>Risk Score</th>
                    <th>Label</th>
                    <th>Category</th>
                    <th>Entity</th>
                    <th>Tx Count</th>
                  </tr>
                </thead>
                <tbody>
                  {result.nodes.sort((a,b) => b.risk_score - a.risk_score).map(n => (
                    <tr key={n.id} onClick={() => setSelectedNode(n)} style={{ cursor: 'pointer' }}>
                      <td className="addr-cell" title={n.address}>{shortAddr(n.address)}</td>
                      <td><ScoreBar score={n.risk_score} /></td>
                      <td><RiskBadge label={n.risk_label} /></td>
                      <td><EntityBadge tag={n.entity_tag} /></td>
                      <td style={{ fontSize: 12 }}>{n.entity_name || '—'}</td>
                      <td style={{ color: 'var(--blue)' }}>{n.tx_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {!result && !loading && !error && (
        <div className="empty-state">
          <div className="empty-icon">🔎</div>
          <div className="empty-text">Enter a wallet address to begin analysis</div>
          <div className="empty-sub">Use the quick-load buttons above to try sample wallets</div>
        </div>
      )}
    </div>
  );
};

// ─── DashboardPage ────────────────────────────────────────────────────────────

const PIE_COLORS  = { LEGAL: '#00ff41', SUSPICIOUS: '#ffaa00', ILLEGAL: '#ff3333' };
const CHART_STYLE = { background: 'transparent', fontSize: 11, fill: '#6b8099', fontFamily: "'Share Tech Mono', monospace" };

const DashboardPage = () => {
  const [stats,   setStats]   = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/dashboard/stats`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setStats(await res.json());
      } catch (e) {
        setError(`Cannot load dashboard: ${e.message}`);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return (
    <div className="loading-wrap">
      <div className="loading-ring" />
      <div className="loading-text">Loading dashboard…</div>
    </div>
  );

  if (error) return <div className="error-msg">⚠️ {error}</div>;
  if (!stats) return null;

  const pieData = [
    { name: 'LEGAL',      value: stats.legal_count,      pct: stats.legal_pct },
    { name: 'SUSPICIOUS', value: stats.suspicious_count, pct: stats.suspicious_pct },
    { name: 'ILLEGAL',    value: stats.illegal_count,    pct: stats.illegal_pct },
  ];

  const CustomPieLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, name, pct }) => {
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);
    if (pct < 5) return null;
    return (
      <text x={x} y={y} fill="#fff" textAnchor="middle" dominantBaseline="central"
            fontSize={10} fontFamily="'Share Tech Mono', monospace">
        {pct}%
      </text>
    );
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title"><span className="page-title-icon">📊</span> Transaction Dashboard</div>
        <div className="page-subtitle">Aggregate risk analytics across all analyzed chains</div>
      </div>

      {/* Stat cards */}
      <div className="stats-grid">
        <div className="stat-card blue">
          <div className="stat-label">Total Transactions</div>
          <div className="stat-value">{stats.total_transactions.toLocaleString()}</div>
          <div className="stat-detail">Across all chains</div>
        </div>
        <div className="stat-card green">
          <div className="stat-label">Legal</div>
          <div className="stat-value">{stats.legal_count.toLocaleString()}</div>
          <div className="stat-detail">{stats.legal_pct}% of total</div>
        </div>
        <div className="stat-card yellow">
          <div className="stat-label">Suspicious</div>
          <div className="stat-value">{stats.suspicious_count.toLocaleString()}</div>
          <div className="stat-detail">{stats.suspicious_pct}% of total</div>
        </div>
        <div className="stat-card red">
          <div className="stat-label">Illegal / Dark Web</div>
          <div className="stat-value">{stats.illegal_count.toLocaleString()}</div>
          <div className="stat-detail">{stats.illegal_pct}% of total</div>
        </div>
      </div>

      {/* Charts */}
      <div className="charts-grid">
        {/* Pie */}
        <div className="card">
          <div className="card-title">⬤ Risk Breakdown</div>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={3}
                dataKey="value"
                labelLine={false}
                label={CustomPieLabel}
              >
                {pieData.map(entry => (
                  <Cell key={entry.name} fill={PIE_COLORS[entry.name]}
                        strokeWidth={0} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ background: '#0f1724', border: '1px solid #1a2438', color: '#c9d8f0', fontFamily: "'Share Tech Mono'" }}
                formatter={(v, name) => [`${v} txns`, name]}
              />
              <Legend
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: 11, fontFamily: "'Share Tech Mono', monospace", color: '#6b8099' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Bar */}
        <div className="card">
          <div className="card-title">📈 Volume Over Time</div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={stats.volume_over_time} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1a2438" />
              <XAxis dataKey="month" tick={CHART_STYLE} />
              <YAxis tick={CHART_STYLE} />
              <Tooltip
                contentStyle={{ background: '#0f1724', border: '1px solid #1a2438', color: '#c9d8f0', fontFamily: "'Share Tech Mono'" }}
                labelStyle={{ color: '#00ff41' }}
              />
              <Legend
                wrapperStyle={{ fontSize: 11, fontFamily: "'Share Tech Mono', monospace", color: '#6b8099' }}
              />
              <Bar dataKey="tx_count" name="Transactions" fill="#00bfff" radius={[3,3,0,0]} />
              <Bar dataKey="volume" name="Volume (₿)" fill="#7c3aed" radius={[3,3,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent flagged */}
      <div className="card">
        <div className="card-title">🚩 Recent Flagged Transactions</div>
        {stats.recent_flagged.length === 0 ? (
          <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>No flagged transactions.</div>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tx Hash</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Amount</th>
                  <th>Risk Score</th>
                  <th>Label</th>
                  <th>Category</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {stats.recent_flagged.map((tx, i) => (
                  <tr key={i}>
                    <td className="hash-cell" title={tx.tx_hash}>{shortHash(tx.tx_hash)}</td>
                    <td className="addr-cell" title={tx.from_wallet}>{shortAddr(tx.from_wallet)}</td>
                    <td className="addr-cell" title={tx.to_wallet}>{shortAddr(tx.to_wallet)}</td>
                    <td style={{ color: 'var(--green)' }}>₿ {(tx.amount||0).toFixed(4)}</td>
                    <td><ScoreBar score={tx.risk_score} /></td>
                    <td><RiskBadge label={tx.risk_label} /></td>
                    <td><EntityBadge tag={tx.entity_tag} /></td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: 11 }}>{tx.timestamp ? tx.timestamp.slice(0,16).replace('T',' ') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── FlaggedTransactionsPage ──────────────────────────────────────────────────

const FlaggedTransactionsPage = () => {
  const [txns,    setTxns]    = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [filter,  setFilter]  = useState('ALL');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/transactions/flagged`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setTxns(await res.json());
      } catch (e) {
        setError(`Cannot load flagged transactions: ${e.message}`);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div className="loading-wrap"><div className="loading-ring"/><div className="loading-text">Loading flagged transactions…</div></div>;
  if (error)   return <div className="error-msg">⚠️ {error}</div>;

  const filtered = filter === 'ALL' ? txns : txns.filter(t => t.risk_label === filter);
  const counts   = { ALL: txns.length, ILLEGAL: txns.filter(t=>t.risk_label==='ILLEGAL').length, SUSPICIOUS: txns.filter(t=>t.risk_label==='SUSPICIOUS').length };

  return (
    <div>
      <div className="page-header">
        <div className="page-title"><span className="page-title-icon">⚠️</span> Flagged Transactions</div>
        <div className="page-subtitle">All transactions with risk score above 70</div>
      </div>

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {['ALL','ILLEGAL','SUSPICIOUS'].map(f => (
          <button
            key={f}
            id={`filter-${f.toLowerCase()}`}
            className={`btn btn-secondary`}
            onClick={() => setFilter(f)}
            style={filter === f ? { borderColor: getRiskColor(f === 'ALL' ? 'LEGAL' : f), color: getRiskColor(f === 'ALL' ? 'LEGAL' : f) } : {}}
          >
            {f} ({counts[f]})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">✅</div>
          <div className="empty-text">No flagged transactions found</div>
        </div>
      ) : (
        <div className="card">
          <div className="card-title">🚨 {filtered.length} Flagged Transactions</div>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Tx Hash</th>
                  <th>From Wallet</th>
                  <th>To Wallet</th>
                  <th>Amount</th>
                  <th>Risk Score</th>
                  <th>Label</th>
                  <th>Category</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((tx, i) => (
                  <tr key={i}>
                    <td style={{ color: 'var(--text-secondary)', fontSize: 11 }}>{i+1}</td>
                    <td className="hash-cell" title={tx.tx_hash}>{shortHash(tx.tx_hash)}</td>
                    <td className="addr-cell" title={tx.from_wallet}>{shortAddr(tx.from_wallet)}</td>
                    <td className="addr-cell" title={tx.to_wallet}>{shortAddr(tx.to_wallet)}</td>
                    <td style={{ color: 'var(--green)' }}>₿ {(tx.amount||0).toFixed(6)}</td>
                    <td><ScoreBar score={tx.risk_score} /></td>
                    <td><RiskBadge label={tx.risk_label} /></td>
                    <td><EntityBadge tag={tx.entity_tag} /></td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: 11 }}>{tx.timestamp ? tx.timestamp.slice(0,16).replace('T',' ') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── ReportsPage ──────────────────────────────────────────────────────────────

const ReportsPage = () => {
  const [form,     setForm]     = useState({ wallet_address: '', reason: '', reported_by: '' });
  const [loading,  setLoading]  = useState(false);
  const [success,  setSuccess]  = useState(null);
  const [error,    setError]    = useState('');

  const handleChange = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.wallet_address.trim() || !form.reason.trim()) {
      setError('Wallet address and reason are required.');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess(null);
    try {
      const res = await fetch(`${API_BASE}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wallet_address: form.wallet_address.trim(),
          reason: form.reason.trim(),
          reported_by: form.reported_by.trim() || 'Anonymous',
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setSuccess(data);
      setForm({ wallet_address: '', reason: '', reported_by: '' });
    } catch (e) {
      setError(`Submission failed: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title"><span className="page-title-icon">📝</span> Submit Report</div>
        <div className="page-subtitle">Manually flag a suspicious wallet for investigation</div>
      </div>

      <div style={{ maxWidth: 600 }}>
        <div className="card">
          <div className="card-title">🚩 New Suspicious Wallet Report</div>
          {error && <div className="error-msg" style={{ marginBottom: 16 }}>⚠️ {error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Wallet Address *</label>
              <input
                id="report-wallet"
                className="form-input"
                placeholder="Enter BTC wallet address…"
                value={form.wallet_address}
                onChange={handleChange('wallet_address')}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Reason / Description *</label>
              <textarea
                id="report-reason"
                className="form-textarea"
                placeholder="Describe why this wallet is suspicious (e.g. involved in ransomware payment, mixer activity detected…)"
                value={form.reason}
                onChange={handleChange('reason')}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Reported By (optional)</label>
              <input
                id="report-reporter"
                className="form-input"
                placeholder="Anonymous"
                value={form.reported_by}
                onChange={handleChange('reported_by')}
              />
            </div>
            <button id="submit-report-btn" className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? 'SUBMITTING…' : '🚩 SUBMIT REPORT'}
            </button>
          </form>

          {success && (
            <div className="success-msg">
              ✅ {success.message}
            </div>
          )}
        </div>

        {/* Info box */}
        <div className="card" style={{ marginTop: 20 }}>
          <div className="card-title">ℹ️ Guidelines</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
            <div>• Reports are logged and reviewed by the intelligence team</div>
            <div>• Provide as much context as possible to support the investigation</div>
            <div>• Known threat categories: Ransomware, Drug Marketplace, Stolen Data, Mixer</div>
            <div>• False reports will be discarded after review</div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── App Root ─────────────────────────────────────────────────────────────────

const App = () => {
  const [page, setPage] = useState('analyzer');

  const renderPage = () => {
    switch (page) {
      case 'analyzer':  return <WalletAnalyzerPage />;
      case 'dashboard': return <DashboardPage />;
      case 'flagged':   return <FlaggedTransactionsPage />;
      case 'reports':   return <ReportsPage />;
      default:          return <WalletAnalyzerPage />;
    }
  };

  return (
    <div className="app-layout">
      <Sidebar page={page} setPage={setPage} />
      <main className="main-content">
        {renderPage()}
      </main>
    </div>
  );
};

// ─── Mount ────────────────────────────────────────────────────────────────────

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
