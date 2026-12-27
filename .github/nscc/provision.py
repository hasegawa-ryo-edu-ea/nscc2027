"""Run after gws auth login using the NSCC2027 user. Stages only, no public deploy."""
from setup import *
import urllib.request,re
here=pathlib.Path(__file__).resolve().parent
def stage(name,source,scopes):
 if name not in ids:
  ids[name]=call('script projects create',body={'title':'NSCC2027 '+name})['scriptId']
  save()
 manifest={'runtimeVersion':'V8','timeZone':'Asia/Tokyo','exceptionLogging':'STACKDRIVER','oauthScopes':['https://www.googleapis.com/auth/'+s for s in ['spreadsheets']+scopes]}
 if name=='Reports':
  manifest['dependencies']={'enabledAdvancedServices':[{'userSymbol':'AnalyticsData','serviceId':'analyticsdata','version':'v1beta'}]}
 else:
  manifest['webapp']={'executeAs':'USER_DEPLOYING','access':'ANYONE_ANONYMOUS'}
 files=[{'name':'appsscript','type':'JSON','source':json.dumps(manifest)},{'name':name,'type':'SERVER_JS','source':source}]
 call('script projects updateContent',{'scriptId':ids[name]},{'files':files})
 print('https://script.google.com/home/projects/'+ids[name]+'/edit')
def migrate():
 p=book('運営管理',admin)
 url=re.search(r"NSCC_API = '([^']+)'",(here.parents[1]/'config.js').read_text(encoding='utf8'))[1]
 with urllib.request.urlopen(url+'?action=list',timeout=30) as response:
  old=json.load(response)
 assert old['ok']
 rows=call('sheets spreadsheets values get',{**p,'range':'記事!A2:I'}).get('values',[])
 if rows:raise RuntimeError('記事あり。移行前に照合してください')
 result=[]
 for item in old['items']:
  r=[str(item.get(k) or '') for k in ['id','date','department','title','body','link','linkLabel']]
  assert r[0] and (not r[5] or r[5].startswith('https://'))
  result.append(r+['旧サイト',os.environ['NSCC_OWNER']])
 if result:
  put(p,{'記事!A2':result})
  assert call('sheets spreadsheets values get',{**p,'range':'記事!A2:I'})['values']==result
if __name__=='__main__':
 if sys.argv[1:]==['migrate']:migrate()
 else:
  for name,scopes in [('Reports',['analytics.readonly','webmasters.readonly','script.external_request','script.scriptapp']),('Staff',['script.send_mail'])]:
   src=(here/(name+'.gs')).read_text(encoding='utf8').replace('__ADMIN__',ids['運営管理']).replace('__REPORT__',ids['アクセス分析'])
   stage(name,src,scopes)
