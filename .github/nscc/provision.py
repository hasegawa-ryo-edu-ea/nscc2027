"""Run after gws auth login using the NSCC2027 user. Stages only, no public deploy."""
from setup import *

here=pathlib.Path(__file__).resolve().parent
def stage(name,source,scopes):
 if name not in ids:
  ids[name]=call('script projects create',body={'title':'NSCC2027 '+name})['scriptId']
  save()
 manifest={'runtimeVersion':'V8','timeZone':'Asia/Tokyo','exceptionLogging':'STACKDRIVER','oauthScopes':['https://www.googleapis.com/auth/'+s for s in ['spreadsheets']+scopes]}
 if name=='Reports':
  manifest['dependencies']={'enabledAdvancedServices':[{'userSymbol':'AnalyticsData','serviceId':'analyticsdata','version':'v1beta'}]}

 files=[{'name':'appsscript','type':'JSON','source':json.dumps(manifest)},{'name':name,'type':'SERVER_JS','source':source}]
 call('script projects updateContent',{'scriptId':ids[name]},{'files':files})
 print('https://script.google.com/home/projects/'+ids[name]+'/edit')
if __name__=='__main__':
 src=(here/'Reports.gs').read_text(encoding='utf8').replace('__REPORT__',ids['アクセス分析'])
 stage('Reports',src,['analytics.readonly','webmasters.readonly','script.external_request','script.scriptapp'])
