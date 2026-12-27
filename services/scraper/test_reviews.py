from pathlib import Path
import json
import tempfile
import unittest

from refresh_reviews import refresh, parse_cpu


def table(title, head, row):
    def tr(items):
        return "<tr>" + "".join(f"<td>{v}</td>" for v in items) + "</tr>"
    return f"<h2>{title} Benchmarks Rankings</h2><table>{tr(head)}{tr(row)}</table>"


STAMP = '<time datetime="2026-12-10T00:00:00Z"></time>'
CPU = STAMP + table("Gaming CPU", ["CPU", "Price", "1080p"], ["Ryzen 7 9800X3D ($400)", "-", "100%"])
for title in ("Single-Threaded", "Multi-Threaded"):
    CPU += table(title+" CPU", ["CPU", "Score"], ["Ryzen 7 9800X3D", "100%"])
CPU += table("Integrated GPU Gaming CPU", ["CPU", "1280x720", "1920x1080"], ["Ryzen 7 8700G", "100%", "100%"])
GPU = STAMP + "".join(table(mode+" GPU", ["GPU", "MSRP", "1080p Ultra", "1440p Ultra", "4K Ultra"],
                            ["GeForce RTX 5090", "-", "100% (150)", "100% (120)", "100% (80)"])
                       for mode in ("Rasterization", "Ray Tracing"))


class ReviewsTest(unittest.TestCase):
    def test_refresh(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "reviews.json"
            path.write_text(json.dumps({"dates": {"gpu": "2026-12-01", "cpu": "2026-12-01"},
                                        "cpu": {}, "gpu": {"RTX 5090 32GB": {}}}))
            def fetch(url):
                return GPU if "gpu-" in url else CPU
            self.assertTrue(refresh(path, fetch))
            good = path.read_bytes()
            data = json.loads(good)
            self.assertEqual(data["gpu"]["RTX 5090 32GB"]["rt"][1], 120)
            self.assertEqual(len(data["cpu"]["Ryzen 7 9800X3D"]), 3)
            self.assertFalse(refresh(path, fetch))
            for bad in ("", GPU.replace("2026-12-10", "2026-11-10"),
                        GPU.replace("100% (120)", "10% (120)"), GPU.replace("4K Ultra", "4K Medium")):
                with self.assertRaises(ValueError):
                    refresh(path, lambda url: bad if "gpu-" in url else CPU)
                self.assertEqual(path.read_bytes(), good)

    def test_merge_and_power_profiles(self):
        source = {"gaming": [["CPU", "", "1080p"], ["Ryzen 7 7900X3D", "", "77.1%"]],
                  "single": [[], ["Ryzen 9 7900X3D", "83%"], ["Ryzen 9 9700X / 105W TDP", "90.6% / 90.5%"]]}
        data = parse_cpu(source)
        self.assertEqual(data["Ryzen 9 7900X3D"], {"gaming": 77.1, "single": 83})
        self.assertEqual(data["Ryzen 7 9700X (105W)"]["single"], 90.5)
