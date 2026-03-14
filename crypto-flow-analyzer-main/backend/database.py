import aiosqlite
import asyncio
import os
import random
import hashlib
from datetime import datetime, timedelta

DB_PATH = os.path.join(os.path.dirname(__file__), "crypto_flow.db")

# ─── Mock Wallet Data ──────────────────────────────────────────────────────────
BLACKLIST_ENTITIES = {
    "1A1zP1eP5QGefi2DMPTfTL5SLmv7Divf": ("Ransomware", "RansomHub Wallet", 95),
    "1HLoD9E4SDFFPDiYfNYnkBLQ85Y51J3Zb": ("Ransomware", "LockBit Treasury", 97),
    "1FeexV6bAHb8ybZjqQMjJrcCrHGW9sb6uF": ("Drug Marketplace", "AlphaBay Mirror", 93),
    "1DkyBEKt5S2GDtv7aQw69rGosZDiebN4FH": ("Drug Marketplace", "Hydra Market Cold", 91),
    "1LdRcdxfbSnmCYYNdeYpUnztiYzVfBEQeC": ("Mixer", "TorMixer v2", 78),
    "1GkQmKAmHtNfnD3LHhTkewJxKHVSta4m2a": ("Mixer", "ChipMixer Node", 72),
    "1Pa5CCcd7PBoBvFhFtWcf3YWQBG7eEQRPe": ("Stolen Data", "RaidForums Wallet", 88),
    "1CjPR7Z5ZSyWk6WtXvSFgkptmpoi4UM9BC": ("Stolen Data", "BreachForum Escrow", 85),
    "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh": ("Drug Marketplace", "Silk Road 3 Mirror", 92),
}

MIXER_WALLETS = {
    "1MixerXQAbNF5j7TtQY6aPNkDBFPGqQ9ry",
    "1Tumbler9vKECm6QTNkMnM7BBjezuJ5UrM",
    "1BlendXYABQszjPeNYmH49mLbqpxrBv4kUb",
    "3MixServQrj21aJK8FuZj1WZU7tWZRMU6m",
}

CLEAN_WALLETS = [
    ("1CounterpartyXXXXXXXXXXXXXXXUWLpVr", "Clean", "Binance Hot Wallet", 5),
    ("14qViLJfdGaP4EeHnDyJbEGQysnCpwk3gd", "Clean", "Coinbase Custody", 8),
    ("1NDyJtNTjmwk5xPNhjgAMu4HDHigtobu1s", "Clean", "Kraken Exchange", 12),
    ("1BpEi6DfDAUFd153wiGrvkiboLLyfyJrLh", "Clean", "Gemini Cold Store", 7),
    ("1DbMDvYVCDQgvnNXkbGmB6iGBrjVJbr6Hq", "Clean", "Bitstamp Reserve", 15),
    ("1LpS4XsrQoVJYxkJQHSwQWEh7EDNVbXd9", "Clean", "Crypto.com Wallet", 10),
    ("1NcWDDoBRXqxdDGEpAuFp11jS9rCpvPi3k", "Clean", "Ledger Vault", 6),
    ("1FzWLkAahHooV3kzTgyx6qsswXJ6sCXkSR", "Clean", "Fidelity Digital", 9),
    ("1A8JiWcwvpY7tAopUkSnGuwotR5kK8U4oF", "Clean", "BlackRock BTC Fund", 11),
    ("1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2", "Clean", "MicroStrategy Reserve", 18),
]

SUSPICIOUS_WALLETS = [
    ("1suspicious1AwDV8yK7bhHrHnZMoL3hPp", "Mixer", "Unknown Mixer", 65),
    ("1suspicious2BxEW9zL8ciIoOyN4i2QqXX", "Mixer", "P2P Exchange Node", 62),
    ("1suspicious3CyFX0aM9djJpPzO5j3RrYY", "Mixer", "Dark Pool Relay", 70),
    ("1suspicious4DzGY1bN0ekKqQaP6k4SsZZ", "Drug Marketplace", "Darknet Vendor", 75),
    ("1suspicious5EaHZ2cO1flLrRbQ7l5TtAA", "Stolen Data", "Phishing Collector", 68),
    ("1suspicious6FbI3dP2gmMsSc8m6Vu2BBB", "Mixer", "BestMixer Clone", 60),
    ("1suspicious7GcJ4eQ3hnNtUd9n7WvCCC", "Ransomware", "Unknown Ransomware", 82),
    ("1suspicious8HdK5fR4ioOuVe0o8XwDDD", "Drug Marketplace", "Pill Market Wallet", 79),
    ("1suspicious9IeL6gS5jpPvWf1p9YxEEE", "Stolen Data", "Card Shop Node", 66),
    ("1suspiciousAJfM7hT6kqQwXg2qaZyFFF", "Mixer", "CoinJoin Pool", 58),
]

def generate_wallet_address(seed: str) -> str:
    h = hashlib.sha256(seed.encode()).hexdigest()
    return "1" + h[:33]

def random_amount() -> float:
    return round(random.uniform(0.001, 12.5), 6)

def random_timestamp(days_back: int = 180) -> str:
    now = datetime.utcnow()
    delta = timedelta(
        days=random.randint(0, days_back),
        hours=random.randint(0, 23),
        minutes=random.randint(0, 59),
    )
    return (now - delta).strftime("%Y-%m-%dT%H:%M:%SZ")

def make_tx_hash(src: str, dst: str, ts: str) -> str:
    raw = f"{src}{dst}{ts}{random.random()}"
    return hashlib.sha256(raw.encode()).hexdigest()

ALL_WALLETS: list[dict] = []

def _build_wallets():
    global ALL_WALLETS
    wallets = []
    # Blacklisted
    for addr, (tag, name, score) in BLACKLIST_ENTITIES.items():
        wallets.append({"address": addr, "entity_tag": tag, "entity_name": name,
                        "risk_score": score, "risk_label": "ILLEGAL",
                        "total_received": round(random.uniform(5, 200), 6),
                        "total_sent": round(random.uniform(5, 180), 6),
                        "tx_count": random.randint(30, 500), "is_blacklisted": 1,
                        "is_mixer": 0})
    # Mixers
    for addr in MIXER_WALLETS:
        score = random.randint(60, 79)
        wallets.append({"address": addr, "entity_tag": "Mixer", "entity_name": "Anonymous Mixer",
                        "risk_score": score, "risk_label": "SUSPICIOUS",
                        "total_received": round(random.uniform(10, 100), 6),
                        "total_sent": round(random.uniform(10, 100), 6),
                        "tx_count": random.randint(50, 300), "is_blacklisted": 0,
                        "is_mixer": 1})
    # Suspicious
    for addr, tag, name, score in SUSPICIOUS_WALLETS:
        label = "ILLEGAL" if score >= 80 else "SUSPICIOUS"
        wallets.append({"address": addr, "entity_tag": tag, "entity_name": name,
                        "risk_score": score, "risk_label": label,
                        "total_received": round(random.uniform(2, 50), 6),
                        "total_sent": round(random.uniform(2, 48), 6),
                        "tx_count": random.randint(10, 200), "is_blacklisted": 0,
                        "is_mixer": 0})
    # Clean
    for addr, tag, name, score in CLEAN_WALLETS:
        wallets.append({"address": addr, "entity_tag": tag, "entity_name": name,
                        "risk_score": score, "risk_label": "LEGAL",
                        "total_received": round(random.uniform(100, 5000), 6),
                        "total_sent": round(random.uniform(100, 4900), 6),
                        "tx_count": random.randint(100, 10000), "is_blacklisted": 0,
                        "is_mixer": 0})
    # Generated wallets to reach 50+
    for i in range(20):
        addr = generate_wallet_address(f"generated_wallet_{i}")
        score = random.randint(0, 30)
        wallets.append({"address": addr, "entity_tag": "Clean", "entity_name": None,
                        "risk_score": score, "risk_label": "LEGAL",
                        "total_received": round(random.uniform(0.1, 20), 6),
                        "total_sent": round(random.uniform(0.1, 20), 6),
                        "tx_count": random.randint(1, 50), "is_blacklisted": 0,
                        "is_mixer": 0})
    ALL_WALLETS = wallets

_build_wallets()


async def init_db():
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("""
            CREATE TABLE IF NOT EXISTS wallets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                address TEXT UNIQUE NOT NULL,
                entity_tag TEXT DEFAULT 'Clean',
                entity_name TEXT,
                risk_score INTEGER DEFAULT 0,
                risk_label TEXT DEFAULT 'LEGAL',
                total_received REAL DEFAULT 0.0,
                total_sent REAL DEFAULT 0.0,
                tx_count INTEGER DEFAULT 0,
                is_blacklisted INTEGER DEFAULT 0,
                is_mixer INTEGER DEFAULT 0
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS transactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tx_hash TEXT UNIQUE NOT NULL,
                from_wallet TEXT NOT NULL,
                to_wallet TEXT NOT NULL,
                amount REAL NOT NULL,
                timestamp TEXT NOT NULL,
                risk_score INTEGER DEFAULT 0,
                risk_label TEXT DEFAULT 'LEGAL',
                entity_tag TEXT DEFAULT 'Clean'
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                wallet_address TEXT NOT NULL,
                reason TEXT NOT NULL,
                reported_by TEXT DEFAULT 'Anonymous',
                created_at TEXT NOT NULL
            )
        """)
        await db.commit()

        # Seed wallets
        count = await db.execute("SELECT COUNT(*) FROM wallets")
        row = await count.fetchone()
        if row[0] == 0:
            for w in ALL_WALLETS:
                await db.execute("""
                    INSERT OR IGNORE INTO wallets
                        (address, entity_tag, entity_name, risk_score, risk_label,
                         total_received, total_sent, tx_count, is_blacklisted, is_mixer)
                    VALUES (?,?,?,?,?,?,?,?,?,?)
                """, (w["address"], w["entity_tag"], w.get("entity_name"),
                      w["risk_score"], w["risk_label"],
                      w["total_received"], w["total_sent"],
                      w["tx_count"], w["is_blacklisted"], w["is_mixer"]))
            await db.commit()

        # Seed transactions
        count2 = await db.execute("SELECT COUNT(*) FROM transactions")
        row2 = await count2.fetchone()
        if row2[0] == 0:
            addrs = [w["address"] for w in ALL_WALLETS]
            for _ in range(220):
                src = random.choice(addrs)
                dst = random.choice([a for a in addrs if a != src])
                ts = random_timestamp()
                tx_hash = make_tx_hash(src, dst, ts)
                amount = random_amount()
                # Risk of this tx = max of source and dest risk
                src_w = next((w for w in ALL_WALLETS if w["address"] == src), None)
                dst_w = next((w for w in ALL_WALLETS if w["address"] == dst), None)
                score = max(src_w["risk_score"] if src_w else 0,
                            dst_w["risk_score"] if dst_w else 0)
                label = "ILLEGAL" if score >= 80 else ("SUSPICIOUS" if score >= 40 else "LEGAL")
                tag = src_w["entity_tag"] if src_w and score > 0 else "Clean"
                await db.execute("""
                    INSERT OR IGNORE INTO transactions
                        (tx_hash, from_wallet, to_wallet, amount, timestamp, risk_score, risk_label, entity_tag)
                    VALUES (?,?,?,?,?,?,?,?)
                """, (tx_hash, src, dst, amount, ts, score, label, tag))
            await db.commit()


async def get_wallet(address: str) -> dict | None:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cur = await db.execute("SELECT * FROM wallets WHERE address=?", (address,))
        row = await cur.fetchone()
        return dict(row) if row else None


async def get_connected_transactions(address: str, depth: int = 3) -> tuple[list, list]:
    """BFS through transaction graph up to `depth` hops."""
    visited_wallets = set()
    visited_txs = set()
    queue = [address]
    nodes = []
    edges = []
    hop = 0

    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row

        while queue and hop < depth:
            next_queue = []
            for addr in queue:
                if addr in visited_wallets:
                    continue
                visited_wallets.add(addr)

                # Upsert wallet into DB if unknown
                w = await _get_or_create_wallet(db, addr)
                nodes.append(w)

                # Outgoing
                cur = await db.execute(
                    "SELECT * FROM transactions WHERE from_wallet=? LIMIT 8", (addr,))
                rows = await cur.fetchall()
                for row in rows:
                    tx = dict(row)
                    if tx["tx_hash"] not in visited_txs:
                        visited_txs.add(tx["tx_hash"])
                        edges.append(tx)
                    if tx["to_wallet"] not in visited_wallets:
                        next_queue.append(tx["to_wallet"])

                # Incoming
                cur2 = await db.execute(
                    "SELECT * FROM transactions WHERE to_wallet=? LIMIT 8", (addr,))
                rows2 = await cur2.fetchall()
                for row in rows2:
                    tx = dict(row)
                    if tx["tx_hash"] not in visited_txs:
                        visited_txs.add(tx["tx_hash"])
                        edges.append(tx)
                    if tx["from_wallet"] not in visited_wallets:
                        next_queue.append(tx["from_wallet"])

            queue = next_queue
            hop += 1

    return nodes, edges


async def _get_or_create_wallet(db, address: str) -> dict:
    cur = await db.execute("SELECT * FROM wallets WHERE address=?", (address,))
    row = await cur.fetchone()
    if row:
        return dict(row)
    # Create with a default low risk score
    score = random.randint(0, 25)
    w = {"address": address, "entity_tag": "Clean", "entity_name": None,
         "risk_score": score, "risk_label": "LEGAL",
         "total_received": round(random.uniform(0.1, 5), 6),
         "total_sent": round(random.uniform(0.1, 5), 6),
         "tx_count": random.randint(1, 20),
         "is_blacklisted": 0, "is_mixer": 0}
    await db.execute("""
        INSERT OR IGNORE INTO wallets
            (address, entity_tag, entity_name, risk_score, risk_label,
             total_received, total_sent, tx_count, is_blacklisted, is_mixer)
        VALUES (?,?,?,?,?,?,?,?,?,?)
    """, (w["address"], w["entity_tag"], w.get("entity_name"),
          w["risk_score"], w["risk_label"],
          w["total_received"], w["total_sent"],
          w["tx_count"], w["is_blacklisted"], w["is_mixer"]))
    await db.commit()
    return w


async def get_dashboard_stats() -> dict:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row

        total_tx = (await (await db.execute("SELECT COUNT(*) FROM transactions")).fetchone())[0]
        total_w = (await (await db.execute("SELECT COUNT(*) FROM wallets")).fetchone())[0]
        legal = (await (await db.execute(
            "SELECT COUNT(*) FROM transactions WHERE risk_label='LEGAL'")).fetchone())[0]
        sus = (await (await db.execute(
            "SELECT COUNT(*) FROM transactions WHERE risk_label='SUSPICIOUS'")).fetchone())[0]
        ill = (await (await db.execute(
            "SELECT COUNT(*) FROM transactions WHERE risk_label='ILLEGAL'")).fetchone())[0]

        # Volume over time (last 12 months, group by month)
        volume_rows = await (await db.execute("""
            SELECT substr(timestamp, 1, 7) as month, COUNT(*) as tx_count, SUM(amount) as volume
            FROM transactions
            GROUP BY month ORDER BY month ASC LIMIT 12
        """)).fetchall()
        volume = [{"month": r["month"], "tx_count": r["tx_count"],
                   "volume": round(r["volume"], 4)} for r in volume_rows]

        # Recent flagged
        flagged_rows = await (await db.execute("""
            SELECT tx_hash, from_wallet, to_wallet, amount, timestamp, risk_score, risk_label, entity_tag
            FROM transactions WHERE risk_score > 70
            ORDER BY timestamp DESC LIMIT 10
        """)).fetchall()
        flagged = [dict(r) for r in flagged_rows]

        total = total_tx or 1
        return {
            "total_transactions": total_tx,
            "total_wallets": total_w,
            "legal_count": legal,
            "suspicious_count": sus,
            "illegal_count": ill,
            "legal_pct": round(legal / total * 100, 1),
            "suspicious_pct": round(sus / total * 100, 1),
            "illegal_pct": round(ill / total * 100, 1),
            "volume_over_time": volume,
            "recent_flagged": flagged,
        }


async def get_flagged_transactions() -> list[dict]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        rows = await (await db.execute("""
            SELECT tx_hash, from_wallet, to_wallet, amount, timestamp,
                   risk_score, risk_label, entity_tag
            FROM transactions WHERE risk_score > 70
            ORDER BY risk_score DESC
        """)).fetchall()
        return [dict(r) for r in rows]


async def save_report(wallet_address: str, reason: str, reported_by: str) -> int:
    async with aiosqlite.connect(DB_PATH) as db:
        ts = datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")
        cur = await db.execute(
            "INSERT INTO reports (wallet_address, reason, reported_by, created_at) VALUES (?,?,?,?)",
            (wallet_address, reason, reported_by, ts))
        await db.commit()
        return cur.lastrowid
