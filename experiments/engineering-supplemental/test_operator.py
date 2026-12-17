import importlib.util, json, pathlib, tempfile, unittest
spec=importlib.util.spec_from_file_location('campaign_operator',pathlib.Path(__file__).with_name('operate.py'))
op=importlib.util.module_from_spec(spec);spec.loader.exec_module(op)
class OperatorContracts(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.oldout=op.OUT;self.oldroot=op.ROOT;self.oldcontrol=op.control;self.oldproperties=op.properties
        op.OUT=pathlib.Path(self.tmp.name);op.ROOT=op.OUT;op.owned={'fixture':{}};op.record={'cleanup':[]}
        op.control=lambda *args:{'exitCode':0,'stdout':'','stderr':''}
    def tearDown(self):
        op.OUT=self.oldout;op.ROOT=self.oldroot;op.control=self.oldcontrol;op.properties=self.oldproperties;op.owned={};self.tmp.cleanup()
    def test_stop_success_does_not_establish_cleanup(self):
        op.properties=lambda unit:({'exitCode':0,'stdout':'','stderr':''},{})
        with self.assertRaisesRegex(RuntimeError,'cleanup unresolved'):op.cleanup('fixture')
        self.assertIn('fixture',op.owned);self.assertFalse(op.record['cleanup'][0]['confirmed'])
    def test_affirmative_absence_clears_owned_unit(self):
        values={'LoadState':'not-found','ActiveState':'inactive','SubState':'dead','MainPID':'0','ControlGroup':'','Result':'success'}
        op.properties=lambda unit:({'exitCode':1,'stdout':'','stderr':''},values)
        op.cleanup('fixture');self.assertNotIn('fixture',op.owned);self.assertTrue(op.record['cleanup'][0]['confirmed'])
    def test_budget_fallback_never_uses_quality_or_missing_observations(self):
        directory=op.ROOT/'docs/benchmarks/runs';directory.mkdir(parents=True)
        file=directory/'test-collection-fixture.json'
        data={'plan':{'id':'fixture'},'candidates':[{'observations':[{'result':{'engineering':{'stages':[{'id':'S1','passed':False,'failure':{'message':'Incorrect solution'}}]}}}]}]}
        file.write_text(json.dumps(data));self.assertFalse(op.fallback_decision('fixture')['run'])
        data['candidates'][0]['observations'][0]['result']['engineering']['stages'][0]['failure']['message']='ADAPTER_FAILURE: input tokens plus output allocation exceed Node context'
        file.write_text(json.dumps(data));self.assertTrue(op.fallback_decision('fixture')['run'])
        self.assertFalse(op.fallback_decision('missing')['run'])
if __name__=='__main__':unittest.main()
