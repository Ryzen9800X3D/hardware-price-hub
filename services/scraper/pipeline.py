"""Shared ingestion and static publication for Compose, cron and Pages."""
import argparse
from pathlib import Path

import psycopg

from collectors import coolpc, sinya
from config import DATABASE_URL
from export_json import export
from sync_rigscope import main as sync

SQL = Path(__file__).resolve().parents[2] / "db"


def initialize(conn):
    if not conn.execute("SELECT to_regclass('public.product_listings')").fetchone()[0]:
        conn.execute((SQL / "init.sql").read_text())
    if not conn.execute("SELECT to_regnamespace('rigscope')").fetchone()[0]:
        conn.execute((SQL / "RigScope_01_Schema.sql").read_text())


def publish(conn):
    conn.execute((SQL / "classify.sql").read_text())
    sync()
    export()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("category", nargs="?", default="all")
    args = parser.parse_args()
    category = None if args.category == "all" else args.category
    with psycopg.connect(DATABASE_URL, autocommit=True) as conn:
        if not conn.execute("SELECT pg_try_advisory_lock(834521)").fetchone()[0]:
            raise RuntimeError("已有採集工作正在執行")
        initialize(conn)
        for collector in (coolpc, sinya):
            if not collector.collect(category) and category is None:
                raise RuntimeError(f"{collector.__name__} 未取得商品，停止發布")
        publish(conn)


if __name__ == "__main__":
    main()
