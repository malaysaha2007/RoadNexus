import unittest
from unittest.mock import patch

from navigation import Corridor, Trip, directions


class NavigationTests(unittest.TestCase):
    def test_corridor_uses_segments_and_order(self):
        route = Corridor([[23, 79], [23, 80], [24, 80]])
        rows = [dict(latitude=lat, longitude=lon, id=i) for i, (lat, lon) in enumerate([
            (23.6, 80.0001), (23.0005, 79.7), (23.0006, 79.3),
            (23, 79.1), (23.001, 79.999), (24.001, 80)])]
        matches = route.match(rows)
        self.assertEqual([item["id"] for item in matches], [3, 1, 0])
        self.assertEqual(matches[-1]["segment"], 1)
        self.assertAlmostEqual(matches[0]["fraction"], .1)

    @patch("navigation.fetch")
    def test_steps_join_at_turn(self, fetch):
        def step(kind, path):
            return dict(maneuver=dict(type=kind), name="Road", duration=10,
                        geometry=dict(coordinates=path))
        a, b, c = [79, 23], [80, 23], [80, 24]
        steps = [step("depart", [a,b]), step("turn", [b,c]), step("arrive", [c,c])]
        fetch.return_value = dict(routes=[dict(legs=[dict(steps=steps)], duration=20, distance=210000)])
        route = directions(Trip(start=dict(latitude=23,longitude=79),end=dict(latitude=24,longitude=80)))
        self.assertEqual(route["path"], [[23,79],[23,80],[24,80]])
        self.assertEqual([s["index"] for s in route["steps"]], [0,1,2])
