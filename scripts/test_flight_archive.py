import json
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch
import build_flight_archive as arch


class ArchiveRollover(unittest.TestCase):
    def test_preserves_real_iso_year_history(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(arch, 'FLIGHTS', Path(temp)):
            def source(key, fid):
                (arch.FLIGHTS / (key + '.json')).write_text(json.dumps([{'pilot_id': 'p', 'flights': [{'_id': fid}]}]))
            source('2026-W51', 'old')
            source('2026-W52', 'dec')
            source('2026-W53', 'newyear')
            source('2027-W01', 'jan')
            arch.rebuild(datetime(2026, 12, 31, tzinfo=timezone.utc))
            arch.rebuild(datetime(2027, 1, 4, tzinfo=timezone.utc))
            arch.rebuild(datetime(2027, 1, 11, tzinfo=timezone.utc))
            arch.rebuild(datetime(2027, 1, 18, tzinfo=timezone.utc))
            out = json.loads((arch.FLIGHTS / 'archive.json').read_text())
            self.assertEqual(out['throughWeekKey'], '2027-W01')
            self.assertEqual({f['id'] for f in out['flights']}, {'old', 'dec', 'newyear', 'jan'})
            original = (arch.FLIGHTS / 'archive.json').read_bytes()
            (arch.FLIGHTS / '2026-W51.json').unlink()
            with self.assertRaises(ValueError):
                arch.rebuild(datetime(2027, 1, 25, tzinfo=timezone.utc))
            self.assertEqual(original, (arch.FLIGHTS / 'archive.json').read_bytes())


if __name__ == '__main__':
    unittest.main()
