import json
import unittest
from datetime import date, timedelta
from pathlib import Path

from pulse import sample
from pulse.formula import hiring, integrity, investability, pulse, shipping, social
from pulse.verdict import judge

TODAY = date(2026, 12, 19)
ago = lambda n: (TODAY - timedelta(days=n)).isoformat()
KB = json.loads((Path(__file__).parent.parent / "data" / "knowledge_base.json").read_text())


def startup(**kw):
    base = {"id": "x", "name": "X", "fundamentals": 80.0, "founders": [{"name": "A", "fullTime": True}],
            "percentiles": {k: 70 for k in ("team", "traction", "social", "momentum", "market", "legal", "product", "fit")},
            "penalties": [], "flags": []}
    base.update(kw)
    return base


class Formula(unittest.TestCase):
    def test_more_recent_hiring_scores_higher(self):
        few = hiring({"jobs": [{"posted": ago(10), "department": "Engineering"}]}, TODAY).score
        many = hiring({"jobs": [{"posted": ago(i * 5 + 1), "department": "Engineering"} for i in range(8)]}, TODAY).score
        self.assertLess(few, many)

    def test_stale_postings_count_less_than_fresh(self):
        fresh = hiring({"jobs": [{"posted": ago(20), "department": "Sales"}] * 3}, TODAY).score
        stale = hiring({"jobs": [{"posted": ago(200), "department": "Sales"}] * 3}, TODAY).score
        self.assertGreater(fresh, stale)

    def test_substance_beats_volume(self):
        cohort = [1.0, 2.0, 3.0]
        promo = {"posts": [{"date": ago(i * 3), "substance": 1, "engagement": 2.0} for i in range(100)]}
        real = {"posts": [{"date": ago(i * 14), "substance": 5, "engagement": 2.0} for i in range(10)]}
        self.assertGreater(social(real, TODAY, cohort).score, social(promo, TODAY, cohort).score)

    def test_contradicted_claim_lowers_integrity(self):
        ok, _ = integrity({"posts": [{"claim": {"figure": "x", "status": "supported"}}]})
        bad, _ = integrity({"posts": [{"claim": {"figure": "x", "status": "contradicted"}}]})
        self.assertGreater(ok, bad)

    def test_quiet_startup_decays(self):
        active = {"posts": [{"date": ago(5), "substance": 4, "engagement": 2}], "product": {"last_update": ago(5)}}
        quiet = {"posts": [{"date": ago(200), "substance": 4, "engagement": 2}], "product": {"last_update": ago(200)}}
        self.assertGreater(pulse(active, TODAY, [2])["pulse"], pulse(quiet, TODAY, [2])["pulse"])

    def test_no_github_uses_product_recency(self):
        self.assertTrue(shipping({"product": {"last_update": ago(1)}}, TODAY).has_data)

    def test_blend_weights_fundamentals_more(self):
        self.assertGreater(investability(100, 0), investability(0, 100))

    def test_bounds(self):
        sig = sample.generate(KB, TODAY)
        for s in KB["startups"]:
            p = pulse(sig["startups"][s["id"]], TODAY, [1, 2, 3, 4])
            self.assertTrue(0 <= p["pulse"] <= 100, s["id"])
            for c in p["components"]:
                self.assertTrue(0 <= c.score <= 100, (s["id"], c.key))


class Verdicts(unittest.TestCase):
    def strong(self):
        return {"jobs": [{"posted": ago(i * 9 + 1), "department": "Engineering"} for i in range(9)],
                "posts": [{"date": ago(i * 6), "substance": 5, "engagement": 6.0} for i in range(40)],
                "github": {"weekly_commits": [9] * 12, "releases_90d": 3}, "product": {"last_update": ago(2)},
                "news": [{"date": ago(3), "tier": 1, "kind": "funding"}], "funding": {"last_round_date": ago(30)}}

    def test_strong_startup_gets_invest(self):
        v = judge(startup(fundamentals=88), pulse(self.strong(), TODAY, [1, 2, 3]))
        self.assertEqual(v["verdict"], "invest")
        self.assertTrue(v["pros"] and v["cons"])

    def test_part_time_founder_blocks_invest(self):
        s = startup(fundamentals=95, flags=["Founders working full-time somewhere else"],
                    founders=[{"name": "A", "fullTime": True}, {"name": "B", "fullTime": False}])
        v = judge(s, pulse(self.strong(), TODAY, [1, 2, 3]))
        self.assertNotEqual(v["verdict"], "invest")
        self.assertIn("B", " ".join(v["cons"]))

    def test_struck_off_is_pass(self):
        v = judge(startup(fundamentals=95, flags=["Struck off on MCA"]), pulse(self.strong(), TODAY, [1]))
        self.assertEqual(v["verdict"], "pass")

    def test_low_coverage_holds_invest(self):
        v = judge(startup(fundamentals=99), pulse({"product": {"last_update": ago(1)}, "github": {"weekly_commits": [5] * 12, "releases_90d": 3}}, TODAY, [1]))
        self.assertNotEqual(v["verdict"], "invest")

    def test_every_kb_startup_gets_a_verdict(self):
        sig = sample.generate(KB, TODAY)
        for s in KB["startups"]:
            v = judge(s, pulse(sig["startups"][s["id"]], TODAY, [1, 2, 3, 4, 5]))
            self.assertIn(v["verdict"], ("invest", "track", "watch", "pass"))
            self.assertTrue(v["cons"], s["id"])


if __name__ == "__main__":
    unittest.main()
