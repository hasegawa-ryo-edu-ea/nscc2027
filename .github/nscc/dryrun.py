import setup as s, provision
ops=[]
def fake(cmd,params=None,body=None):
 assert len(s.subprocess.list2cmdline([s.json.dumps(body,ensure_ascii=False)]))<30000
 ops.extend(body.get('requests',[]))
 return {'spreadsheetId':'mock'}
s.call=fake
s.ids={}
s.save=lambda:None
s.init('アクセス分析',s.tabs)
assert len(s.tabs)==44
assert len([x for x in ops if 'addChart' in x])==10
assert len([x for x in ops if 'addConditionalFormatRule' in x])==2
print('44 sheets, 10 charts, 2 heatmaps. No network calls.')
