"""Provision private books with the authenticated gws executable. No IDs in git."""
import json,subprocess,os,pathlib,sys
base=pathlib.Path.home()/'.config/gws'
state=base/'nscc.json'
ids=json.loads(state.read_text()) if state.exists() else {}
def save():
 state.write_text(json.dumps(ids))
def call(command,params=None,body=None):
 args=[str(pathlib.Path(os.environ['APPDATA'])/'npm/node_modules/@googleworkspace/cli/bin/gws.exe'),*command.split()]
 if params: args+=['--params',json.dumps(params)]
 if body: args+=['--json',json.dumps(body,ensure_ascii=False,separators=(',',':'))]
 p=subprocess.run(args,capture_output=True,encoding='utf8')
 if p.returncode: raise RuntimeError((p.stderr+p.stdout)[:450])
 return json.loads(p.stdout)
tabs={
'概要':'全国生徒会大会 2027|30日PV|前日PV|30日利用者|30日クリック延べ人数|速報更新日時（日本時間）',
'直近30分':'時刻|表示回数|利用者数',
'閲覧中':'ページタイトル|30分間の利用者数|表示回数',
'日別':'日付|表示回数|利用者数|セッション|クリック人数',
'時間帯':'日付|曜日|時間|表示回数|利用者数',
'ページ':'日付|ページ|端末|表示回数|利用者数|合計エンゲージメント秒',
'地域':'日付|都道府県|地方|表示回数|利用者数|セッション',
'流入':'日付|参照元|メディア|キャンペーン|セッション|利用者数',
'行動':'日付|イベント|ページ|端末|詳細|回数',
'ファネル':'日付|概要|企画|募集|ボタン表示|クリック人数',
'協賛':'日付|企業ID|描画|視認|クリック|視認比CTR',
'検索語':'日付|検索語|表示回数|クリック|CTR|平均順位',
'検索ページ':'日付|ページ|表示回数|クリック|CTR|平均順位',
'広報URL':'発行日時|媒体|掲載名|ID|リンク先|URL|流入セッション',
'申込集計':'日付|都道府県|キャンペーンID|申込数（未接続）',
'運用':'更新時刻|処理|結果',
'ヒートマップ':'クリック分布|端末|種別|ページ（空欄は全体）',
'地域比較':'都道府県|地方|今年PV|昨年PV|今年申込|判定',
'検索比較':'検索語|今月表示|前月表示|増減|今月クリック|判定',
'分別履歴':'時刻|表示回数|利用者数|急増判定',
'投稿比較':'投稿日時（手入力）|媒体|前30分PV|後30分PV|差分',
'曜日別':'曜日|0時|'+'|'.join(str(i)+'時' for i in range(1,24)),
'地方別':'地方|表示回数|申込数',
'推移':'日付|表示回数|利用者数|セッション|クリック人数'}
tabs.update({
'訪問品質':'日付|新規・再訪|利用者|セッション|エンゲージ訪問|PV|合計滞在秒',
'広報成果':'日付|媒体|施策|ページ|PV|セッション|関心訪問|新規ユーザー',
'環境':'日付|OS|ブラウザ|端末|PV|利用者',
'技術品質':'日付|指標|ページ|端末|区分|件数',
'熟読':'日付|項目|ページ|表示|3秒以上|10秒以上|30秒以上|60秒以上',
'記事':'日付|記事ID|表示|リンク操作|10秒以上',
'回遊':'日付|出発|到着|回数',
'協賛視認':'日付|企業|1秒以上|3秒以上|10秒以上',
'運用推移':'日付|PV|7日移動平均|エラー件数|異常判定|翌日参考値',
'検索詳細':'日付|検索語|端末|ページ|表示|クリック|CTR|順位|順位帯|分類',
'SEO機会':'検索語|表示|クリック|CTR|加重平均順位|ページ数|判定',
'品質推移':'日付|LCP良好率|INP良好率|CLS良好率|エラー件数',
'投稿効果':'投稿日時|媒体|5分増減|15分増減|30分増減|60分増減|24時間増減',
'急増履歴':'日時|PV|人数|判定',
'地域広報':'日付|地域|媒体|セッション|募集ページPV',
'コンテンツ':'ページ|PV|滞在秒|募集への遷移|エラー|10秒到達',
'全国推移':'日付|観測都道府県|全国到達率|最多地域のPV比率',
'検索推移':'日付|指名表示|一般表示|検索語数|クリック|新出語数',
'関心推移':'日付|概要|企画|募集|応募クリック|アクセス情報10秒',
'計測監視':'日付|取得時刻|状態|稼働秒|確保セル数'})
def book(key,t):
 if key not in ids:
  sheets=[]
  for i,(name,h) in enumerate(t.items()):
   sheets.append({'properties':{'title':name,'sheetId':i,'gridProperties':{'frozenRowCount':1,'rowCount':120,'columnCount':max(12 if name in ('概要','ヒートマップ','運用') else 4,len(h.split('|')))}}})
  ids[key]=call('sheets spreadsheets create',body={'properties':{'title':'NSCC2027 ｜ '+key,'locale':'ja_JP','timeZone':'Asia/Tokyo'},'sheets':sheets})['spreadsheetId']
  save()
 return {'spreadsheetId':ids[key]}
def put(p,rows,mode='RAW'):
 call('sheets spreadsheets values batchUpdate',p,{'valueInputOption':mode,'data':[{'range':k,'values':v} for k,v in rows.items()]})
def chart(tab,title,x,y,n=2,kind='LINE',start=1):
 i=list(tabs).index(tab)
 def src(j):return {'sourceRange':{'sources':[{'sheetId':i,'startRowIndex':0,'endRowIndex':31,'startColumnIndex':j,'endColumnIndex':j+1}]}}
 spec={'chartType':kind,'headerCount':1,'legendPosition':'BOTTOM_LEGEND','domains':[{'domain':src(0)}],'series':[{'series':src(j+start),'targetAxis':'LEFT_AXIS'} for j in range(n)]}
 return {'addChart':{'chart':{'spec':{'title':title,'basicChart':spec},'position':{'overlayPosition':{'anchorCell':{'sheetId':0,'rowIndex':y,'columnIndex':x},'widthPixels':515,'heightPixels':285}}}}}
def init(key,t):
 p=book(key,t)
 if ids.get(key+'ready'):
  if ids.get('schema')!=len(t):raise RuntimeError('既存ブックの構成が異なります。新規ブックへ移行してください')
  return
 put(p,{k+'!A1':[v.split('|')] for k,v in t.items()})
 ops=[]
 for i in range(len(t)):
  ops.extend([{'repeatCell':{'range':{'sheetId':i,'endRowIndex':1},'cell':{'userEnteredFormat':{'backgroundColor':{'red':0.04,'green':0.22,'blue':0.35},'textFormat':{'bold':True,'foregroundColor':{'red':1,'green':1,'blue':1}},'verticalAlignment':'MIDDLE'}},'fields':'userEnteredFormat'}},{'updateDimensionProperties':{'range':{'sheetId':i,'dimension':'COLUMNS','startIndex':0,'endIndex':min(7,max(4,len(list(t.values())[i].split('|'))))},'properties':{'pixelSize':180},'fields':'pixelSize'}}])
 if t==tabs:
  ops.extend([chart('直近30分','直近30分 ｜ 分ごとの推移',0,6),chart('推移','日別 ｜ PVと利用者数',3,6),chart('地方別','地方別 ｜ 今年のPV',0,21,1,'COLUMN'),chart('推移','参加申込 ｜ 日別のボタンクリック人数',3,21,1,'COLUMN',4)])
  for j,(name,title,n) in enumerate([('運用推移','PVと7日移動平均',2),('品質推移','表示・応答・安定性の良好率',3),('全国推移','アクセスがあった都道府県数',1),('検索推移','検索表示｜指名と一般',2),('関心推移','関心の推移｜段階別人数',4),('コンテンツ','累計PVランキング',1)]):
   ops.append(chart(name,title,(j%2)*3,36+15*(j//2),n,'COLUMN' if j==5 else 'LINE'))
  ops.append({'addConditionalFormatRule':{'index':0,'rule':{'ranges':[{'sheetId':16,'startRowIndex':4,'endRowIndex':24,'startColumnIndex':1,'endColumnIndex':11}],'gradientRule':{'minpoint':{'type':'MIN','color':{'red':1,'green':1,'blue':1}},'maxpoint':{'type':'MAX','color':{'red':1,'green':0.3,'blue':0.1}}}}}})
  for idx,cols in [(10,[5]),(11,[4]),(12,[4]),(33,[6]),(34,[3]),(35,[1,2,3]),(40,[2,3])]:
   for c in cols:
    ops.append({'repeatCell':{'range':{'sheetId':idx,'startRowIndex':1,'startColumnIndex':c,'endColumnIndex':c+1},'cell':{'userEnteredFormat':{'numberFormat':{'type':'PERCENT','pattern':'0.00%'}}},'fields':'userEnteredFormat.numberFormat'}})
  ops.append({'addConditionalFormatRule':{'index':0,'rule':{'ranges':[{'sheetId':21,'startRowIndex':1,'endRowIndex':8,'startColumnIndex':1,'endColumnIndex':25}],'gradientRule':{'minpoint':{'type':'MIN','color':{'red':1,'green':1,'blue':1}},'maxpoint':{'type':'MAX','color':{'red':0.1,'green':0.7,'blue':0.8}}}}}})
 for i in range(0,len(ops),18):call('sheets spreadsheets batchUpdate',p,{'requests':ops[i:i+18]})
 if t==tabs:
  put(p,{'概要!A2':[['30分利用者 ↓','=SUM(推移!B2:B31)','=IFERROR(INDEX(運用!E:E,2),0)','=IFERROR(運用!D2,0)','=SUM(推移!E2:E31)','=運用!A2'],['=運用!B2','申込フォーム未接続','地域はGA4推定','時刻は日本時間'],['分別履歴は取得時点の速報。欠測時間は空白。日別は再集計値。'],['ファネルは段階別の利用者数。申込数は未接続。検索日は米国太平洋時間。']],'ヒートマップ!B2':[['mobile','grid_click']],'ヒートマップ!A3':[['端末は mobile / desktop / tablet、種別は grid_click / rage_click / dead_click。左上がページの先頭。']],'運用!A1':[['更新時刻','30分利用者','状態','30日利用者','前日PV','日次集計日時']]},'USER_ENTERED')
 ids['schema']=len(t);ids[key+'ready']=True;save()
if __name__=='__main__':
 init('アクセス分析',tabs)
 print(ids['アクセス分析'])
