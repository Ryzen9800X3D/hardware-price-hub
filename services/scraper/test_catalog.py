from unittest import TestCase
from catalog import eligible


class CatalogTest(TestCase):
    def test_parts(self):
        for cat, title in [
            ("gpu", "RTX 5070 12GB GDDR7"),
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
