import unittest
from datetime import date, datetime, timedelta, timezone

from fetch_prices import clean, is_complete_bar, merge, problem, uncovered

NOW = datetime(2026, 12, 22, 23, 30, tzinfo=timezone.utc)


def series(days=420, end=NOW.date()):
    return [(end - timedelta(days=i), 100.0 + i) for i in range(days, -1, -1)]


class FetchTest(unittest.TestCase):
    def test_todays_bar_only_after_close(self):
        noon = NOW.replace(hour=12)
        self.assertFalse(is_complete_bar(NOW.date(), noon, False))
        self.assertTrue(is_complete_bar(NOW.date(), NOW, False))
        self.assertFalse(is_complete_bar(NOW.date(), NOW, True))

    def test_clean_drops_invalid_values(self):
        day = date(2026, 12, 1)
        points = [(day, float("nan")), (day, -1.0), (day, None), (day, 5.0)]
        self.assertEqual(clean(points, NOW), [(day, 5.0)])

    def test_problem_detects_stale_and_short(self):
        self.assertIsNone(problem(clean(series(), NOW), NOW))
        self.assertIsNotNone(problem(series(100), NOW))
        self.assertIsNotNone(problem(series(420, date(2026, 11, 1)), NOW))

    def test_failed_ticker_keeps_old_data(self):
        old = {"currency": "EUR", "dates": ["2026-12-18"], "close": [1.0]}
        entries, kept, missing = merge({"A": ("EUR", False)}, {}, {"A": old}, NOW)
        self.assertIs(entries["A"], old)
        self.assertIn("A", kept)
        self.assertEqual(missing, {})

    def test_failed_ticker_without_old_data_is_missing(self):
        entries, _, missing = merge({"A": ("EUR", False)}, {}, {}, NOW)
        self.assertEqual(entries, {})
        self.assertIn("A", missing)

    def test_fresh_data_replaces_old(self):
        old = {"currency": "EUR", "dates": ["2026-12-18"], "close": [103.0]}
        entries, kept, _ = merge({"A": ("EUR", False)}, {"A": series()}, {"A": old}, NOW)
        self.assertEqual(entries["A"]["dates"][-1], "2026-12-22")
        self.assertEqual(kept, {})

    def test_problem_detects_unit_error_jump(self):
        points = series()
        points[-1] = (points[-1][0], points[-1][1] * 100)
        self.assertIn("Kurssprung", problem(points, NOW))

    def test_scaled_series_is_rejected_but_split_is_accepted(self):
        fresh = clean(series(), NOW)
        old = {"currency": "EUR", "dates": [fresh[-1][0].isoformat()], "close": [fresh[-1][1]]}
        scaled = {"A": [(d, v * 100) for d, v in series()]}
        _, kept, _ = merge({"A": ("EUR", False)}, scaled, {"A": old}, NOW)
        self.assertIn("A", kept)
        split = {"A": [(d, v / 10) for d, v in series()]}
        _, kept, _ = merge({"A": ("EUR", False)}, split, {"A": old}, NOW)
        self.assertEqual(kept, {})

    def test_uncovered_finds_new_ticker_and_changed_currency(self):
        stored = {"A": {"currency": "EUR"}, "B": {"currency": "USD"}}
        wanted = {"A": ("EUR", False), "B": ("CHF", False), "C": ("EUR", False)}
        self.assertEqual(uncovered(wanted, stored), ["B", "C"])


if __name__ == "__main__":
    unittest.main()
