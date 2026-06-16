import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Paper,
  Typography,
  CircularProgress,
  Alert,
  IconButton,
  Tooltip,
  Divider,
} from '@mui/material';
import {
  Refresh as RefreshIcon,
  HelpOutline as HelpIcon,
} from '@mui/icons-material';
import { graphAPI } from '../services/api';

/**
 * Interactive SVG Transaction Relationship Graph
 * Displays nodes (wallets) and edges (transactions) with dragging and flow animation
 */
const RelationshipGraph = ({ walletAddress, onNodeClick }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [graphData, setGraphData] = useState(null);
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [hoveredNode, setHoveredNode] = useState(null);
  const [hoveredEdge, setHoveredEdge] = useState(null);
  
  // Dragging state
  const [draggedNode, setDraggedNode] = useState(null);
  const svgRef = useRef(null);

  useEffect(() => {
    fetchGraph();
  }, [walletAddress]);

  const fetchGraph = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await graphAPI.getWalletGraph(walletAddress, { depth: 2 });
      if (response.success && response.data) {
        processGraph(response.data);
      } else {
        throw new Error('No graph data found');
      }
    } catch (err) {
      console.error('Failed to load wallet graph:', err);
      setError('Could not build wallet transaction graph');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Run spring layout simulation to position nodes
   */
  const processGraph = (rawGraph) => {
    const rawNodes = rawGraph.nodes || [];
    const rawEdges = rawGraph.edges || [];
    const centerNode = rawGraph.centerNode || walletAddress.toLowerCase();

    // Canvas size
    const width = 850;
    const height = 450;
    const cx = width / 2;
    const cy = height / 2;

    // 1. Initialize nodes with positions in a circle around center
    let nodeMap = {};
    const processedNodes = rawNodes.map((node, i) => {
      const isCenter = node.address.toLowerCase() === centerNode.toLowerCase();
      
      let x, y;
      if (isCenter) {
        x = cx;
        y = cy;
      } else {
        const angle = (i * 2 * Math.PI) / (rawNodes.length - 1 || 1);
        const radius = 160 + Math.random() * 40;
        x = cx + radius * Math.cos(angle);
        y = cy + radius * Math.sin(angle);
      }

      const newNode = {
        ...node,
        x,
        y,
        isCenter,
        fx: isCenter ? cx : null, // Fix center node in place
        fy: isCenter ? cy : null,
      };
      
      nodeMap[node.address.toLowerCase()] = newNode;
      return newNode;
    });

    // 2. Perform Spring layout simulation ticks
    const springLength = 140;
    const springCoeff = 0.06;
    const repCoeff = 24000; // Repulsion force strength
    const centerAttraction = 0.015;

    for (let step = 0; step < 180; step++) {
      // Repulsion between all pairs of nodes (Coulomb's Law style)
      for (let i = 0; i < processedNodes.length; i++) {
        const n1 = processedNodes[i];
        for (let j = i + 1; j < processedNodes.length; j++) {
          const n2 = processedNodes[j];
          
          const dx = n2.x - n1.x;
          const dy = n2.y - n1.y;
          const distSq = dx * dx + dy * dy || 1;
          const dist = Math.sqrt(distSq);
          
          if (dist < 250) {
            // Repulsive force vector
            const force = repCoeff / distSq;
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            
            if (n1.fx === null) { n1.x -= fx; n1.y -= fy; }
            if (n2.fx === null) { n2.x += fx; n2.y += fy; }
          }
        }
      }

      // Attraction along edges (Spring force Hooke's Law style)
      for (const edge of rawEdges) {
        const source = processedNodes.find(n => n.address.toLowerCase() === edge.from.toLowerCase());
        const target = processedNodes.find(n => n.address.toLowerCase() === edge.to.toLowerCase());
        
        if (source && target) {
          const dx = target.x - source.x;
          const dy = target.y - source.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          
          const force = (dist - springLength) * springCoeff;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          
          if (source.fx === null) { source.x += fx; source.y += fy; }
          if (target.fx === null) { target.x -= fx; target.y -= fy; }
        }
      }

      // Gravitational pull to center
      for (const node of processedNodes) {
        if (node.isCenter) continue;
        const dx = cx - node.x;
        const dy = cy - node.y;
        node.x += dx * centerAttraction;
        node.y += dy * centerAttraction;
      }
    }

    // Bind boundary limits to prevent nodes flying out of view
    processedNodes.forEach(node => {
      node.x = Math.max(40, Math.min(width - 40, node.x));
      node.y = Math.max(40, Math.min(height - 40, node.y));
    });

    setNodes(processedNodes);
    setEdges(rawEdges);
    setGraphData(rawGraph);
  };

  /**
   * Handle dragging start
   */
  const handleMouseDown = (e, node) => {
    if (node.isCenter) return; // Don't drag the main center node
    setDraggedNode(node.address);
    e.stopPropagation();
  };

  /**
   * Handle dragging movement
   */
  const handleMouseMove = (e) => {
    if (!draggedNode || !svgRef.current) return;

    const rect = svgRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Limit nodes coordinates to view boundaries
    const boundX = Math.max(30, Math.min(820, mouseX));
    const boundY = Math.max(30, Math.min(420, mouseY));

    setNodes(prevNodes =>
      prevNodes.map(n =>
        n.address === draggedNode ? { ...n, x: boundX, y: boundY } : n
      )
    );
  };

  /**
   * Handle drag end
   */
  const handleMouseUp = () => {
    setDraggedNode(null);
  };

  const getRiskColor = (score) => {
    if (score >= 70) return '#f44336'; // critical (red)
    if (score >= 40) return '#ff9800'; // high (orange)
    if (score >= 25) return '#2196f3'; // medium (blue)
    return '#4caf50'; // low (green)
  };

  const getGlowFilter = (score, type) => {
    if (type === 'mixer' || score >= 70) return 'url(#glow-red)';
    if (type === 'exchange') return 'url(#glow-orange)';
    if (score >= 40) return 'url(#glow-orange)';
    return 'url(#glow-blue)';
  };

  const shortenAddress = (addr) => {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  return (
    <Paper sx={{ p: 3, position: 'relative', bgcolor: 'background.paper', overflow: 'hidden' }}>
      {/* Marching ants flow animations */}
      <style>{`
        @keyframes march-forward {
          to { stroke-dashoffset: -20; }
        }
        .marching-ants {
          stroke-dasharray: 6, 4;
          animation: march-forward 1s linear infinite;
        }
        .node-circle {
          transition: r 0.2s ease, stroke-width 0.2s ease;
          cursor: grab;
        }
        .node-circle:active {
          cursor: grabbing;
        }
        .node-circle:hover {
          r: 26;
          stroke-width: 3;
        }
        .edge-line {
          transition: stroke 0.2s, stroke-width 0.2s;
        }
      `}</style>

      {/* Header and Control Bar */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Box>
          <Typography variant="h6">Interactive Transaction Hops Map</Typography>
          <Typography variant="caption" color="textSecondary">
            Visualizing direct counterparty connections. Drag nodes to inspect relationships. Double-click to traverse.
          </Typography>
        </Box>
        <Box display="flex" alignItems="center" gap={1}>
          <Tooltip title="Help Details">
            <IconButton size="small">
              <HelpIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <IconButton onClick={fetchGraph} disabled={loading} size="small">
            <RefreshIcon fontSize="small" />
          </IconButton>
        </Box>
      </Box>

      <Divider sx={{ mb: 2 }} />

      {/* Main Content Area */}
      {loading ? (
        <Box display="flex" justifyContent="center" alignItems="center" height="450px">
          <CircularProgress size={50} />
        </Box>
      ) : error ? (
        <Alert severity="warning" sx={{ m: 2 }}>{error}</Alert>
      ) : nodes.length === 0 ? (
        <Alert severity="info" sx={{ m: 2 }}>No transaction graph available for this wallet.</Alert>
      ) : (
        <Box
          position="relative"
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {/* Node Tooltip Display */}
          {hoveredNode && (
            <Box
              sx={{
                position: 'absolute',
                top: 10,
                left: 10,
                bgcolor: 'rgba(25, 25, 25, 0.95)',
                p: 2,
                borderRadius: 1,
                border: '1px solid rgba(255, 255, 255, 0.12)',
                zIndex: 10,
                pointerEvents: 'none',
                minWidth: '220px',
                boxShadow: 4,
              }}
            >
              <Typography variant="subtitle2" color="primary" sx={{ wordBreak: 'break-all', fontFamily: 'monospace' }}>
                {hoveredNode.address}
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                Type: <strong>{hoveredNode.type.toUpperCase()}</strong>
              </Typography>
              <Typography variant="body2">
                Risk Score:{' '}
                <span style={{ color: getRiskColor(hoveredNode.riskScore), fontWeight: 'bold' }}>
                  {hoveredNode.riskScore}/100
                </span>
              </Typography>
              <Typography variant="body2">
                Transactions: <strong>{hoveredNode.transactionCount}</strong>
              </Typography>
              {hoveredNode.tags && hoveredNode.tags.length > 0 && (
                <Box mt={1} display="flex" flexWrap="wrap" gap={0.5}>
                  {hoveredNode.tags.map(t => (
                    <Box
                      key={t}
                      sx={{
                        px: 1,
                        py: 0.2,
                        bgcolor: 'rgba(255, 255, 255, 0.1)',
                        borderRadius: 0.5,
                        fontSize: '10px',
                      }}
                    >
                      {t}
                    </Box>
                  ))}
                </Box>
              )}
            </Box>
          )}

          {/* Edge Tooltip Display */}
          {hoveredEdge && (
            <Box
              sx={{
                position: 'absolute',
                bottom: 10,
                right: 10,
                bgcolor: 'rgba(25, 25, 25, 0.95)',
                p: 1.5,
                borderRadius: 1,
                border: '1px solid rgba(255, 255, 255, 0.12)',
                zIndex: 10,
                pointerEvents: 'none',
                minWidth: '200px',
                boxShadow: 4,
              }}
            >
              <Typography variant="caption" color="textSecondary" display="block">
                TRANSACTION STREAM
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                Type: <strong>{hoveredEdge.type.toUpperCase()}</strong>
              </Typography>
              <Typography variant="body2">
                Total Value: <strong>{hoveredEdge.value.toFixed(4)} MATIC</strong>
              </Typography>
              <Typography variant="body2">
                Tx Count: <strong>{hoveredEdge.weight}</strong>
              </Typography>
              <Typography variant="body2">
                Direction:{' '}
                <strong>
                  {shortenAddress(hoveredEdge.from)} → {shortenAddress(hoveredEdge.to)}
                </strong>
              </Typography>
            </Box>
          )}

          {/* SVG Canvas */}
          <svg
            ref={svgRef}
            width="100%"
            height="450px"
            viewBox="0 0 850 450"
            style={{
              background: 'radial-gradient(circle, #1e1e1e 0%, #121212 100%)',
              borderRadius: '8px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
            }}
          >
            {/* SVG Defs for Glow Filters and Arrowheads */}
            <defs>
              {/* Red Glow Filter */}
              <filter id="glow-red" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="6" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              
              {/* Orange Glow Filter */}
              <filter id="glow-orange" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              
              {/* Blue Glow Filter */}
              <filter id="glow-blue" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              {/* Arrow Markers for Directed Hops */}
              <marker
                id="arrow"
                viewBox="0 0 10 10"
                refX="26"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="rgba(255, 255, 255, 0.45)" />
              </marker>
            </defs>

            {/* Grid background effect */}
            <g opacity="0.05">
              <path d="M 0,50 L 850,50 M 0,100 L 850,100 M 0,150 L 850,150 M 0,200 L 850,200 M 0,250 L 850,250 M 0,300 L 850,300 M 0,350 L 850,350 M 0,400 L 850,400" stroke="#fff" strokeWidth="1" />
              <path d="M 50,0 L 50,450 M 100,0 L 100,450 M 150,0 L 150,450 M 200,0 L 200,450 M 250,0 L 250,450 M 300,0 L 300,450 M 350,0 L 350,450 M 400,0 L 400,450 M 450,0 L 450,450 M 500,0 L 500,450 M 550,0 L 550,450 M 600,0 L 600,450 M 650,0 L 650,450 M 700,0 L 700,450 M 750,0 L 750,450 M 800,0 L 800,450" stroke="#fff" strokeWidth="1" />
            </g>

            {/* RENDER EDGES */}
            <g>
              {edges.map((edge, i) => {
                const source = nodes.find(n => n.address.toLowerCase() === edge.from.toLowerCase());
                const target = nodes.find(n => n.address.toLowerCase() === edge.to.toLowerCase());

                if (!source || !target) return null;

                const isHovered = hoveredEdge && 
                                  hoveredEdge.from === edge.from && 
                                  hoveredEdge.to === edge.to;

                return (
                  <g 
                    key={`edge-${i}`}
                    onMouseEnter={() => setEdges(prev => { setHoveredEdge(edge); return prev; })}
                    onMouseLeave={() => setHoveredEdge(null)}
                  >
                    {/* Wider background line to make hover selection easier */}
                    <line
                      x1={source.x}
                      y1={source.y}
                      x2={target.x}
                      y2={target.y}
                      stroke="transparent"
                      strokeWidth="10"
                      cursor="pointer"
                    />

                    {/* Standard visual line */}
                    <line
                      className="edge-line"
                      x1={source.x}
                      y1={source.y}
                      x2={target.x}
                      y2={target.y}
                      stroke={isHovered ? '#2196f3' : 'rgba(255, 255, 255, 0.15)'}
                      strokeWidth={isHovered ? 2.5 : 1.5}
                      markerEnd="url(#arrow)"
                    />

                    {/* Animated Marching Ants Flow representation */}
                    <line
                      className="marching-ants"
                      x1={source.x}
                      y1={source.y}
                      x2={target.x}
                      y2={target.y}
                      stroke={isHovered ? '#90caf9' : 'rgba(255, 255, 255, 0.25)'}
                      strokeWidth="1.2"
                      pointerEvents="none"
                    />
                  </g>
                );
              })}
            </g>

            {/* RENDER NODES */}
            <g>
              {nodes.map((node) => {
                const nodeColor = getRiskColor(node.riskScore);
                const isHovered = hoveredNode && hoveredNode.address === node.address;

                return (
                  <g
                    key={node.address}
                    transform={`translate(${node.x}, ${node.y})`}
                    onMouseEnter={() => setNodes(prev => { setHoveredNode(node); return prev; })}
                    onMouseLeave={() => setHoveredNode(null)}
                    onMouseDown={(e) => handleMouseDown(e, node)}
                    onDoubleClick={() => onNodeClick(node.address)}
                  >
                    {/* Shadow Outer Pulse Ring for visual flare */}
                    <circle
                      r={node.isCenter ? 32 : 24}
                      fill="transparent"
                      stroke={nodeColor}
                      strokeWidth="1.5"
                      opacity={node.isCenter ? 0.3 : 0.2}
                      style={{
                        transform: isHovered ? 'scale(1.15)' : 'scale(1)',
                        transformOrigin: 'center',
                        transition: 'transform 0.3s ease-out',
                      }}
                    />

                    {/* Node Core Circle with Glow Filters applied */}
                    <circle
                      className="node-circle"
                      r={node.isCenter ? 24 : 18}
                      fill="#1a1a1a"
                      stroke={nodeColor}
                      strokeWidth={node.isCenter ? 3.5 : 2}
                      filter={getGlowFilter(node.riskScore, node.type)}
                      style={{
                        stroke: nodeColor,
                      }}
                    />

                    {/* Node Text Indicator Label */}
                    <text
                      textAnchor="middle"
                      dy=".3em"
                      fill="#ffffff"
                      fontSize={node.isCenter ? '11px' : '9px'}
                      fontWeight="bold"
                      fontFamily="monospace"
                      pointerEvents="none"
                    >
                      {node.type === 'mixer' 
                        ? 'MIX' 
                        : node.type === 'exchange' 
                          ? 'EXCH' 
                          : node.isCenter 
                            ? 'CENT' 
                            : node.riskScore >= 70 
                              ? 'RISK' 
                              : node.tags.includes('whale') 
                                ? 'WHL' 
                                : 'ADR'}
                    </text>

                    {/* Label below the circle node */}
                    <text
                      textAnchor="middle"
                      y={node.isCenter ? 38 : 30}
                      fill={node.isCenter ? '#2196f3' : '#a0a0a0'}
                      fontSize="10px"
                      fontFamily="sans-serif"
                      fontWeight={node.isCenter ? 'bold' : 'normal'}
                      pointerEvents="none"
                    >
                      {node.isCenter ? 'TARGET ENTITY' : shortenAddress(node.address)}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>

          {/* Color Code Legend */}
          <Box display="flex" justifyContent="center" gap={3} mt={2} flexWrap="wrap">
            <Box display="flex" alignItems="center" gap={0.5}>
              <Box width="10px" height="10px" bgcolor="#f44336" borderRadius="50%" />
              <Typography variant="caption" color="textSecondary">Critical / Mixer (&gt;=70)</Typography>
            </Box>
            <Box display="flex" alignItems="center" gap={0.5}>
              <Box width="10px" height="10px" bgcolor="#ff9800" borderRadius="50%" />
              <Typography variant="caption" color="textSecondary">High Risk (&gt;=40)</Typography>
            </Box>
            <Box display="flex" alignItems="center" gap={0.5}>
              <Box width="10px" height="10px" bgcolor="#2196f3" borderRadius="50%" />
              <Typography variant="caption" color="textSecondary">Medium Risk / Exchange (&gt;=25)</Typography>
            </Box>
            <Box display="flex" alignItems="center" gap={0.5}>
              <Box width="10px" height="10px" bgcolor="#4caf50" borderRadius="50%" />
              <Typography variant="caption" color="textSecondary">Low Risk (&lt;25)</Typography>
            </Box>
          </Box>
        </Box>
      )}
    </Paper>
  );
};

export default RelationshipGraph;
