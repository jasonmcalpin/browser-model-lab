import importlib.util,json,pathlib,unittest
spec=importlib.util.spec_from_file_location('native_operator',pathlib.Path(__file__).with_name('operate.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class NativeLaunchContracts(unittest.TestCase):
    def test_every_card_launches_declared_budget_context_and_reasoning_controls(self):
        campaign=json.loads((m.BASE/'campaign.json').read_text())
        for group in campaign['groups']:
            profile=json.loads((m.ROOT/group['profile']).read_text());args=m.argv(group,profile)
            self.assertEqual(args[args.index('-c')+1],str(group['context']))
            self.assertEqual(args[args.index('--alias')+1],profile['model'])
            self.assertEqual(args[args.index('--reasoning')+1],'off')
            self.assertEqual(json.loads(args[args.index('--chat-template-kwargs')+1]),{'enable_thinking':False})
            self.assertIn('--no-context-shift',args);self.assertEqual(profile['capacity']['maxOutputTokens'],8192)
    def test_reasoning_mode_cannot_change_silently(self):
        campaign=json.loads((m.BASE/'campaign.json').read_text());g=campaign['groups'][0];p=json.loads((m.ROOT/g['profile']).read_text());p['inference']['thinking']=True
        with self.assertRaisesRegex(RuntimeError,'reasoning disabled'):m.argv(g,p)
if __name__=='__main__':unittest.main()
