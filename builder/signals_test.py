import os
import pathlib
import tempfile
import unittest

import frozen
import signals

import drawn


class Posts(unittest.TestCase):
    def test_two_crossings_that_share_a_corner_share_the_post(self):
        posts = [[0.0, 0.0, 2], [20.0, 0.0, 1]]
        num = signals.shared(posts, [[signals.JOIN * 0.5, 0.0, 0], [60.0, 0.0, 1]])
        self.assertEqual(num, [0, 2])
        self.assertEqual(len(posts), 3)
        self.assertEqual(posts[0][2], 0)

    def test_the_posts_of_one_crossing_are_never_joined_with_each_other(self):
        posts = []
        self.assertEqual(signals.shared(posts, [[0.0, 0.0, 1], [signals.JOIN * 0.5, 0.0, 1]]), [0, 1])


class Frozen(unittest.TestCase):
    def setUp(self):
        self.home = tempfile.TemporaryDirectory()
        root = pathlib.Path(self.home.name)
        (root / "grow/cache").mkdir(parents=True)
        (root / "cache").mkdir()
        self.had = frozen.ROOT, frozen.HERE
        frozen.ROOT = frozen.HERE = root
        self.block = root / f"grow/cache/{drawn.VERSION}_3_-4.json"
        self.block.write_text("{}")

    def tearDown(self):
        frozen.ROOT, frozen.HERE = self.had
        self.home.cleanup()

    def test_a_block_that_is_written_again_during_the_run_changes_the_stamp(self):
        before = frozen.stamp([(3, -4)])
        os.utime(self.block, (1, 1))
        self.assertNotEqual(before, frozen.stamp([(3, -4)]))

    def test_a_block_built_beside_the_frozen_ones_does_not_disturb_the_run(self):
        before = frozen.stamp([(3, -4)])
        self.block.with_name(f"{drawn.VERSION}_5_5.json").write_text("{}")
        self.assertEqual(before, frozen.stamp([(3, -4)]))


if __name__ == "__main__":
    unittest.main()
