from pydantic import BaseModel
from typing import Optional, List


class WalletNode(BaseModel):
    id: str
    address: str
    risk_score: int
    risk_label: str  # LEGAL / SUSPICIOUS / ILLEGAL
    entity_tag: str  # Ransomware | Drug Marketplace | Stolen Data | Mixer | Clean
    entity_name: Optional[str] = None
    total_received: float
    total_sent: float
    tx_count: int


class TransactionEdge(BaseModel):
    id: str
    source: str
    target: str
    amount: float
    timestamp: str
    tx_hash: str


class AnalysisResult(BaseModel):
    root_wallet: str
    nodes: List[WalletNode]
    edges: List[TransactionEdge]
    high_risk_detected: bool
    summary: str


class DashboardStats(BaseModel):
    total_transactions: int
    total_wallets: int
    legal_count: int
    suspicious_count: int
    illegal_count: int
    legal_pct: float
    suspicious_pct: float
    illegal_pct: float
    volume_over_time: List[dict]
    recent_flagged: List[dict]


class FlaggedTransaction(BaseModel):
    tx_hash: str
    from_wallet: str
    to_wallet: str
    amount: float
    timestamp: str
    risk_score: int
    risk_label: str
    entity_tag: str


class ReportRequest(BaseModel):
    wallet_address: str
    reason: str
    reported_by: Optional[str] = "Anonymous"


class ReportResponse(BaseModel):
    success: bool
    report_id: int
    message: str
