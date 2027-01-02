"""Tests for tools/silhouette_check.py. Run with: python -m unittest discover -s tests -p "test_silhouette_check.py" """
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import silhouette_check as sc  # noqa: E402


def white_with_block(width, height, x0, x1, y0=0, y1=None, block=(20, 20, 20)):
    """White picture with a dark block over columns x0..x1 and rows y0..y1, both inclusive (rows to the bottom by default)."""
    img = np.full((height, width, 3), 255, np.uint8)
    img[y0:(height if y1 is None else y1 + 1), x0:x1 + 1] = block
    return img


class Overlap(unittest.TestCase):
    def test_shifted_block_overlaps_by_intersection_over_union(self):
        # Reference columns 5-14, render columns 10-19: 5 shared out of 15 in all, so IoU is 1/3.
        ref = sc.silhouette(white_with_block(30, 10, 5, 14))
        ren = sc.silhouette(white_with_block(30, 10, 10, 19))
        result = sc.overlap(ref, ren)
        self.assertEqual(result["only_reference_px"], 50)
        self.assertEqual(result["only_render_px"], 50)
        self.assertAlmostEqual(result["iou"], 1 / 3, places=3)

    def test_identical_pictures_match_fully(self):
        mask = sc.silhouette(white_with_block(30, 10, 5, 14))
        self.assertEqual(sc.overlap(mask, mask)["iou"], 1.0)


class Silhouette(unittest.TestCase):
    def test_a_block_cut_off_by_the_left_edge_is_the_silhouette(self):
        mask = sc.silhouette(white_with_block(20, 10, 0, 4))
        self.assertEqual(int(np.count_nonzero(mask)), 50)

    def test_holes_inside_the_outline_are_filled(self):
        img = white_with_block(20, 20, 2, 17)
        img[8:12, 8:12] = 255  # a hole, like a window that is the colour of the background
        self.assertEqual(int(np.count_nonzero(sc.silhouette(img))), 16 * 20)

    def test_alpha_channel_is_used_when_the_background_is_transparent(self):
        img = np.zeros((10, 20, 4), np.uint8)
        img[:, :, 3] = 0
        img[:, 0:5, :3] = 30
        img[:, 0:5, 3] = 255
        self.assertEqual(int(np.count_nonzero(sc.silhouette(img))), 50)


class Alignment(unittest.TestCase):
    def test_a_scaled_and_moved_render_aligns_to_the_reference(self):
        ref = sc.silhouette(white_with_block(60, 40, 10, 29, 10, 29))      # 20 x 20 block
        ren = sc.silhouette(white_with_block(120, 80, 60, 99, 20, 59))     # 40 x 40 block, same shape, bigger
        moved, scale = sc.align(ref, ren)
        self.assertAlmostEqual(scale, 0.5, places=3)
        self.assertGreater(sc.overlap(ref, moved)["iou"], 0.95)  # nearest-neighbour edges can differ by a pixel


class DiffPicture(unittest.TestCase):
    def test_each_kind_of_pixel_has_its_colour(self):
        ref = np.array([[255, 255, 0, 0]], np.uint8)
        ren = np.array([[255, 0, 255, 0]], np.uint8)
        out = sc.diff_picture(ref, ren)
        self.assertEqual(out[0, 0].tolist(), [150, 150, 150])  # both
        self.assertEqual(out[0, 1].tolist(), [60, 60, 220])    # reference only
        self.assertEqual(out[0, 2].tolist(), [220, 90, 40])    # render only
        self.assertEqual(out[0, 3].tolist(), [255, 255, 255])  # neither


class CropTable(unittest.TestCase):
    """The table says where each body's side view sits on its reference sheet. The sheets themselves are not in git."""

    def setUp(self):
        import check_body  # noqa: E402
        self.table = check_body.load_table()

    def test_every_wired_body_has_a_side_view_box(self):
        self.assertEqual(len(self.table), 55)  # the 55 bodies the pinned world wires (dev loader, 6f5ccebc)
        for body, entry in self.table.items():
            with self.subTest(body=body):
                x, y, w, h = entry["crop"]
                self.assertTrue(x >= 0 and y >= 0 and w > 0 and h > 0)
                self.assertTrue(entry["sheet"].endswith(".png"))
                self.assertTrue(entry["glb"])

    def test_tolerances_are_whole_numbers_when_set(self):
        for body, entry in self.table.items():
            if "tolerance" in entry:
                with self.subTest(body=body):
                    self.assertIsInstance(entry["tolerance"], int)
                    self.assertTrue(0 < entry["tolerance"] <= 64)


if __name__ == "__main__":
    unittest.main()
