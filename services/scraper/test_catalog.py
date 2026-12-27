from unittest import TestCase
from catalog import eligible


class CatalogTest(TestCase):
    def test_parts(self):
        for cat, title in [
            ("gpu", "RTX 5070 12GB GDDR7"),
            ("gpu", "Intel Arc B580 12GB GDDR6"),
            ("cpu", "AMD Ryzen7 7800X3D【8核16緒】"),
            ("ssd", "ADATA LEGEND 860 1TB/M.2 PCIe Gen4"),
            ("ram", "32GB(16GB*2) DDR5-6000"),
            ("psu", "MWE 850W (80+金牌/ATX3.1)"),
        ]:
            self.assertTrue(eligible(cat, title), title)

    def test_noise(self):
        for cat, title in [
            ("mb", "B850 主機板"),
            ("psu", "九州風神 AG500 5導管 TDP:240W"),
            ("psu", "UPS 1000VA/600W"),
            ("psu", "迎廣 Chopin Max 內附200W 金牌電源 /CPU高5.4/ITX"),
            ("cpu", "AMD Ryzen7 7800X3D【8核16緒】+B650"),
            ("gpu", "RTX 5070 顯卡支撐架"),
            ("ram", "酷！PC 32GB DDR5-6000/1TB SSD"),
            ("ssd", "QNAP 8GB M.2 NVMe"),
            ("ssd", "NVIDIA DGX Spark GB10 / 128G / Gen4 4TB SSD"),
        ]:
            self.assertFalse(eligible(cat, title), title)

    def test_coolpc_offer_price(self):
        from collectors.coolpc import parse_options
        rows = parse_options(
            '<OPTION value=1>電源 750W 原價$3190, $2,790 ◆ ★</OPTION>'
            '<OPTION value=2>贈品價值 $999</OPTION>'
        )
        self.assertEqual([(r["title"], r["price"]) for r in rows], [("電源 750W 原價$3190", 2790)])

    def test_reviewed_groups(self):
        from catalog import consolidate
        from reviewed import GROUPS
        keys = [key for pair in GROUPS for key in pair]
        self.assertEqual(len(keys), len(set(keys)))
        left, right = GROUPS[0]
        def make(key, a, b):
            return dict(id=key, cat="cpu", name=key, a=a, b=b, promo=None,
                        trend={"a": [["2026-12-26", a]] if a else [],
                               "b": [["2026-12-26", b]] if b else []})
        item, other = consolidate([make(right, 4100, None), make(left, None, 4300),
                                   make("different", 4100, None)])
        self.assertEqual((item["id"], item["a"], item["b"]), (left, 4100, 4300))
        self.assertEqual(item["aliases"], [right])
        self.assertEqual(other["id"], "different")
        item, = consolidate([make(left, 4400, None), make(right, 4190, None)])
        self.assertEqual(item["trend"]["a"], [("2026-12-26", 4190)])
        self.assertEqual(item["a"], 4190)
