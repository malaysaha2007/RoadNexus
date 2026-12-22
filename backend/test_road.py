import unittest
from road import Observation, Presence, nearby


class RoadTests(unittest.TestCase):
    def setUp(self):
        self.here = Observation(latitude=0, longitude=0, broadcast=True)

    def test_radius_and_ranking(self):
        rows = [dict(latitude=0, longitude=x, title="Accident") for x in (.04, .06, .001)]
        result = nearby(self.here, rows)
        self.assertEqual([r["meters"] for r in result["alerts"]], [111, 4448])
        self.assertEqual(result["alerts"][0]["bearing"], 90)
        self.assertLess(result["score"], nearby(self.here, rows[:1])["score"])
        self.assertIsNone(nearby(self.here, [])["score"])

    def test_presence(self):
        p = Presence()
        other = Observation(latitude=.01, longitude=0, broadcast=True)
        self.assertEqual(p.update("a", self.here, 0), [])
        self.assertEqual(p.update("b", other, 1), [dict(sector=4, band=2)])
        self.assertEqual(p.update("a", self.here, 2), [dict(sector=0, band=2)])
        self.assertEqual(p.update("b", other, 32), [])
        p.update("b", other.model_copy(update={"broadcast":False}), 33)
        self.assertEqual(p.update("a", self.here, 34), [])
        self.assertEqual(p.update("c", other.model_copy(update={"latitude":1}), 35), [])
