import importlib.util,json,pathlib,types,unittest
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('recovery_operator',pathlib.Path(__file__).with_name('resume.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class RecoveryContracts(unittest.TestCase):
    def test_remaining_selection_is_exactly_unattempted_primary_work(self):
        d=json.loads((m.BASE/'definition.json').read_text());c=json.loads((m.ROOT/d['campaign']).read_text());o=json.loads((m.ROOT/d['originalOperations']).read_text())
        attempted={p['plan'] for g in o['configurations'] for p in g['plans']};primary={p for g in c['groups'] for p in g['baselinePlans']};remaining=[p for g in d['groups'] for p in g['plans']]
        self.assertEqual(set(remaining),primary-attempted);self.assertEqual(len(remaining),len(set(remaining)))
    def test_kernel_cursor_and_entries_are_preserved(self):
        p=types.SimpleNamespace(returncode=0,stdout=json.dumps({'MESSAGE':'ring gfx timeout'})+'\n-- cursor: fixture-cursor\n',stderr='')
        with patch.object(m.subprocess,'run',return_value=p):cursor,entries=m.kernel('old-cursor')
        self.assertEqual(cursor,'fixture-cursor');self.assertEqual(entries,[{'MESSAGE':'ring gfx timeout'}])
    def test_unavailable_kernel_watcher_blocks_execution(self):
        p=types.SimpleNamespace(returncode=1,stdout='',stderr='unavailable')
        with patch.object(m.subprocess,'run',return_value=p):
            with self.assertRaisesRegex(RuntimeError,'watcher unavailable'):m.kernel('old-cursor')
if __name__=='__main__':unittest.main()
