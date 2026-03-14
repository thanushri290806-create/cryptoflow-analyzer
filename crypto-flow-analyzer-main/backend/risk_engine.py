"""
Risk Scoring Engine
Scores each wallet 0-100 and assigns LEGAL / SUSPICIOUS / ILLEGAL label.
"""
from database import BLACKLIST_ENTITIES, MIXER_WALLETS


def compute_risk_score(wallet_data: dict) -> tuple[int, str, str]:
    """
    Returns (score, label, reason)
    wallet_data keys: address, entity_tag, tx_count, total_sent, total_received,
                      is_blacklisted, is_mixer
    """
    address = wallet_data.get("address", "")
    is_blacklisted = wallet_data.get("is_blacklisted", 0)
    is_mixer = wallet_data.get("is_mixer", 0)
    tx_count = wallet_data.get("tx_count", 0)
    total_sent = wallet_data.get("total_sent", 0.0)
    entity_tag = wallet_data.get("entity_tag", "Clean")

    # Rule 1: Known blacklisted address
    if is_blacklisted or address in BLACKLIST_ENTITIES:
        _, _, score = BLACKLIST_ENTITIES.get(address, ("", "", 90))
        return score, "ILLEGAL", "Known blacklisted dark web wallet"

    # Rule 2: Mixer / tumbler usage
    if is_mixer or address in MIXER_WALLETS:
        score = 72
        return score, "SUSPICIOUS", "Wallet is a cryptocurrency mixer/tumbler"

    # Rule 3: High-frequency small transactions (rapid microtx)
    if tx_count > 100 and total_sent > 0:
        avg_tx = total_sent / tx_count
        if avg_tx < 0.05:  # micro-transactions
            score = 55
            return score, "SUSPICIOUS", "High-frequency micro-transaction pattern detected"

    # Rule 4: Entity tag hints
    if entity_tag == "Ransomware":
        return 90, "ILLEGAL", "Associated with ransomware operations"
    if entity_tag == "Drug Marketplace":
        return 91, "ILLEGAL", "Associated with dark web drug marketplace"
    if entity_tag == "Stolen Data":
        return 87, "ILLEGAL", "Associated with stolen data marketplace"
    if entity_tag == "Mixer":
        return 68, "SUSPICIOUS", "Associated with cryptocurrency mixing service"

    # Rule 5: Use stored risk score if set above threshold
    stored = wallet_data.get("risk_score", 0)
    if stored >= 80:
        return stored, "ILLEGAL", "Flagged by threat intelligence database"
    if stored >= 40:
        return stored, "SUSPICIOUS", "Elevated risk indicators detected"

    # Rule 6: Normal wallet
    score = min(30, max(0, stored))
    return score, "LEGAL", "No suspicious activity detected"


def label_from_score(score: int) -> str:
    if score >= 80:
        return "ILLEGAL"
    if score >= 40:
        return "SUSPICIOUS"
    return "LEGAL"


def enrich_nodes_with_risk(nodes: list[dict]) -> list[dict]:
    """Re-score all nodes using the risk engine."""
    enriched = []
    for node in nodes:
        score, label, reason = compute_risk_score(node)
        enriched.append({**node, "risk_score": score, "risk_label": label, "risk_reason": reason})
    return enriched
