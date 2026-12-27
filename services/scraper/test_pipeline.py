"""Integration smoke test. Requires an empty, disposable PostgreSQL database."""
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, main
from unittest.mock import patch

import psycopg

from db import insert_price_snapshot, upsert_listing
import cpu_reviews
from tom_scores import PREFIX, SNAPSHOT, scores
from pipeline import DATABASE_URL, initialize, publish


class PipelineTest(TestCase):
    def test_two_merchants(self):
        with psycopg.connect(DATABASE_URL, autocommit=True) as conn, TemporaryDirectory() as folder:
            self.assertTrue(conn.info.dbname.endswith("_test"), "Use a disposable *_test database")
            self.assertIsNone(conn.execute("SELECT to_regclass('product_listings')").fetchone()[0])
            initialize(conn)
            initialize(conn)
            conn.execute("UPDATE categories SET id = 500 WHERE slug = 'gpu/nvidia'")
            for merchant, price in (("coolpc", 20000), ("sinya", 19000)):
                listing = upsert_listing(merchant, "華碩 RTX 5070 12G", "sku", "")
                insert_price_snapshot(listing, price)
            for merchant, title in [
                ("coolpc", "｛AMD R7 9800X3D｝代理盒裝【8核/16緒】4.7G~任搭價~"),
                ("sinya", "【任搭】AMD Ryzen7 9800X3D【8核16緒】(4.7GHz/120W)"),
                ("sinya", "【任搭】AMD Ryzen7 9800X3D【8核16緒】+X870"),
            ]:
                listing = upsert_listing(merchant, title, title, "")
                insert_price_snapshot(listing, 14950, "bundle")
            snapshot = json.loads(SNAPSHOT.read_text())
            count = sum(1 for cat in ("cpu","gpu") for row in snapshot[cat].values() for _ in scores(cat,row))
            extras = json.loads(cpu_reviews.FILE.read_text())
            count += sum(len(extras[k]["scores"]) for k in cpu_reviews.SUITES)
            target = Path(folder) / "products.json"
            with patch.dict(os.environ, EXPORT_OUT=str(target)):
                for _ in range(2):
                    publish(conn)
                    self.assertEqual(conn.execute("SELECT count(*) FROM benchmark_scores").fetchone()[0], count)
                    self.assertEqual(conn.execute("SELECT count(*) FROM rigscope.benchmark_suites").fetchone()[0], 13)
                    for suite, expected in [("gaming", snapshot["cpu"]["Ryzen 7 9800X3D"]["gaming"]),
                                            ("raster_1440", snapshot["gpu"]["RTX 5070 12GB"]["raster"][1]),
                                            ("rt_1440", snapshot["gpu"]["RTX 5070 12GB"]["rt"][1])]:
                        values = conn.execute("SELECT DISTINCT raw_value FROM rigscope.benchmark_results WHERE suite_id=%s", (PREFIX+suite,)).fetchall()
                        self.assertEqual([float(r[0]) for r in values], [expected])
                    self.assertEqual(conn.execute("""SELECT count(*) FROM benchmark_scores b
                        JOIN canonical_products p ON p.id=b.canonical_product_id
                        WHERE p.canonical_name='Ryzen 7 7700' AND b.metric_key LIKE '%20230109'""").fetchone()[0],2)
                    cpu, product = json.loads(target.read_text())["products"]
                    self.assertIn("9800X3D", cpu["name"])
                    self.assertEqual(cpu["bundle"], {"a": 14950, "b": 14950})
                    self.assertEqual((cpu["a"], cpu["b"]), (None, None))
                    self.assertEqual(cpu["trend"], {"a": [], "b": []})
                    self.assertEqual((product["cat"], product["sub"]), ("gpu", "nvidia"))
                    self.assertEqual((product["a"], product["b"]), (20000, 19000))
                    self.assertEqual(product["trend"]["b"][0][1], 19000)


if __name__ == "__main__":
    main()
