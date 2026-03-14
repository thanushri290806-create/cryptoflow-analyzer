from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import database as db
from risk_engine import enrich_nodes_with_risk, compute_risk_score 
from models import (
    AnalysisResult, WalletNode, TransactionEdge,
    DashboardStats, FlaggedTransaction, ReportRequest, ReportResponse
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await db.init_db()
    yield

app = FastAPI(
    title="Dark Web Crypto Flow Analyzer",
    description="Trace, score, and visualize cryptocurrency transaction flows",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── GET /analyze/{wallet_address} ───────────────────────────────────────────

@app.get("/analyze/{wallet_address}", response_model=AnalysisResult)
async def analyze_wallet(wallet_address: str):
    """Trace all connected transactions and return graph nodes + edges with risk scores."""
    # BFS: collect nodes and edges up to depth 3
    raw_nodes, raw_edges = await db.get_connected_transactions(wallet_address, depth=3)

    if not raw_nodes:
        # Unknown wallet — create it on the fly
        wallet = await db.get_wallet(wallet_address)
        if not wallet:
            raise HTTPException(status_code=404, detail="Wallet not found and could not be created")
        raw_nodes = [wallet]

    # Score all nodes
    enriched = enrich_nodes_with_risk(raw_nodes)

    nodes = [
        WalletNode(
            id=n["address"],
            address=n["address"],
            risk_score=n["risk_score"],
            risk_label=n["risk_label"],
            entity_tag=n.get("entity_tag", "Clean"),
            entity_name=n.get("entity_name"),
            total_received=n.get("total_received", 0.0),
            total_sent=n.get("total_sent", 0.0),
            tx_count=n.get("tx_count", 0),
        )
        for n in enriched
    ]

    edges = [
        TransactionEdge(
            id=e["tx_hash"],
            source=e["from_wallet"],
            target=e["to_wallet"],
            amount=e["amount"],
            timestamp=e["timestamp"],
            tx_hash=e["tx_hash"],
        )
        for e in raw_edges
    ]

    high_risk = any(n.risk_score > 70 for n in nodes)

    # Summary line
    illegal_nodes = [n for n in nodes if n.risk_label == "ILLEGAL"]
    summary_parts = []
    if illegal_nodes:
        names = [n.entity_name or n.entity_tag for n in illegal_nodes[:3]]
        summary_parts.append(f"⚠ ILLEGAL activity detected: {', '.join(names)}")
    suspicious_nodes = [n for n in nodes if n.risk_label == "SUSPICIOUS"]
    if suspicious_nodes:
        summary_parts.append(f"{len(suspicious_nodes)} suspicious wallet(s) in chain")
    if not summary_parts:
        summary_parts.append("No suspicious activity found in this wallet chain")

    return AnalysisResult(
        root_wallet=wallet_address,
        nodes=nodes,
        edges=edges,
        high_risk_detected=high_risk,
        summary=" | ".join(summary_parts),
    )


# ─── GET /dashboard/stats ────────────────────────────────────────────────────

@app.get("/dashboard/stats", response_model=DashboardStats)
async def dashboard_stats():
    """Return aggregate statistics for the dashboard."""
    stats = await db.get_dashboard_stats()
    return DashboardStats(**stats)


# ─── GET /transactions/flagged ────────────────────────────────────────────────

@app.get("/transactions/flagged", response_model=list[FlaggedTransaction])
async def flagged_transactions():
    """Return all transactions with risk score > 70."""
    rows = await db.get_flagged_transactions()
    return [FlaggedTransaction(**r) for r in rows]


# ─── POST /report ─────────────────────────────────────────────────────────────

@app.post("/report", response_model=ReportResponse)
async def submit_report(report: ReportRequest):
    """Save a manual report on a suspicious wallet."""
    rid = await db.save_report(
        wallet_address=report.wallet_address,
        reason=report.reason,
        reported_by=report.reported_by or "Anonymous",
    )
    return ReportResponse(
        success=True,
        report_id=rid,
        message=f"Report #{rid} submitted successfully. Wallet {report.wallet_address[:16]}... is under review.",
    )


# ─── Health check ─────────────────────────────────────────────────────────────

@app.get("/health")
async def health():
    return {"status": "ok", "service": "crypto-flow-analyzer"}
