import json
from pathlib import Path
w=Path(__file__).resolve().parent.parent;p=w/'nodered/mypet-flow.json';flow=json.loads(p.read_text());by={n['id']:n for n in flow};tab='7f3a1b2c9d4e5f61'
def group(id,name,order,width):return {'id':id,'type':'ui_group','name':name,'tab':'mytab','order':order,'disp':bool(name),'width':str(width),'collapse':False}
def templ(id,name,group,order,width,height,file):return {'id':id,'type':'ui_template','z':tab,'name':name,'group':group,'order':order,'width':width,'height':height,'format':(w/'ui'/file).read_text(),'storeOutMessages':True,'fwdInMessages':False,'resendOnRefresh':True,'templateScope':'local','wires':[[]]}
by['mytab']['name']='MyPet · Chăm bữa ăn';by['mygroup'].update(name='Mức hạt',width='12',disp=True)
flow.extend([group('mp-header-group','',0,24),group('mp-control-group','Điều khiển',2,12),group('mp-chart-group','Mức hạt theo thời gian',3,16),group('mp-schedule-group','Lịch & thông báo',4,8),group('mp-history-group','Hoạt động gần đây',5,24),group('mp-resolve-group','Kiểm tra lệnh chưa rõ kết quả',6,24),group('mp-details-group','Thông tin thiết bị',7,24)])
flow.extend([templ('mp-theme','MyPet styles','mp-header-group',0,0,0,'theme.html'),templ('mp-header','MyPet header','mp-header-group',1,24,2,'header.html'),templ('mp-control','Feed controls guidance','mp-control-group',1,12,3,'control.html'),templ('mp-schedule','Meal schedule','mp-schedule-group',1,8,7,'schedule.html')])
by['tpl-level'].update(templ('tpl-level','Mức hạt','mygroup',1,12,7,'level.html'))
by['tpl-history'].update(templ('tpl-history','Lịch sử hoạt động','mp-history-group',1,24,7,'history.html'))
by['chart-level'].update(group='mp-chart-group',width=16,height=7,label='',nodata='Chưa có dữ liệu mức hạt',colors=['#087f8c'],xformat='HH:mm',interpolate='linear',className='mp-trend')
flow.append({'id':'mp-chart-value','type':'function','z':tab,'name':'Valid telemetry to numeric chart','func':(w/'ui/chart.js').read_text(),'outputs':1,'wires':[['chart-level']]})
by['fn-telemetry']['wires'][1]=['mp-chart-value']
by['btn-feed'].update(group='mp-control-group',width=12,height=1,order=2,label='Cho ăn ngay',tooltip='Gửi một lệnh cho ăn khi thiết bị sẵn sàng',color='#ffffff',bgcolor='#087f8c',icon='pets')
by['btn-testsched'].update(group='mp-control-group',width=12,height=1,order=3,label='Thử một cữ theo lịch',tooltip='Chỉ thử một cữ, không thay đổi lịch hằng ngày',color='#18364b',bgcolor='#edf3f7',icon='schedule')
by['text-ack'].update(group='mp-control-group',width=12,height=2,order=4,label='Phản hồi gần nhất',format='{{msg.payload.status}} · {{msg.payload.reason || ""}}',layout='col-center')
by['text-blocked'].update(group='mp-control-group',width=12,height=2,order=5,label='Lưu ý khi gửi lệnh',layout='col-center')
labels={'text-state':'Trạng thái vận hành','text-updated':'Bản tin gần nhất','text-event':'Sự kiện gần nhất','text-status':'Thiết bị','text-freshness':'Độ tươi dữ liệu','text-status-age':'Kết nối gần nhất','text-timeout':'Lệnh quá thời gian chờ'}
for order,(id,label) in enumerate(labels.items(),1):by[id].update(group='mp-details-group',width=12,height=2,order=order,label=label,layout='col-center')
by['text-unknown'].update(group='mp-resolve-group',width=24,height=2,order=2,label='Kết quả cần kiểm tra',layout='col-center')
by['sel-resolve'].update(group='mp-resolve-group',width=12,order=3,label='Chọn lệnh cần xác nhận')
by['btn-resolve'].update(group='mp-resolve-group',width=12,order=4,label='Tôi đã kiểm tra thiết bị',tooltip='Chỉ xác nhận sau khi đã kiểm tra kết quả thực tế. Không gửi lại lệnh cho ăn.',color='#ffffff',bgcolor='#8d5a12')
flow.append({'id':'mp-resolve-help','type':'ui_template','z':tab,'name':'Unknown outcome guidance','group':'mp-resolve-group','order':1,'width':24,'height':2,'format':'<div class="mp-root mp-resolution"><strong>Chỉ xác nhận sau khi đã kiểm tra thực tế</strong>Mất phản hồi không có nghĩa lệnh chưa chạy. Chọn đúng lệnh, kiểm tra cửa xả và lượng hạt trước khi xác nhận. Thao tác này chỉ ghi nhận, không gửi lại lệnh.</div>','templateScope':'local','wires':[[]]})
flow.append({'id':'mp-ui-tick','type':'inject','z':tab,'name':'Refresh UI state every 2s','props':[{'p':'payload'}],'repeat':'2','crontab':'','once':True,'onceDelay':0.5,'payload':'','payloadType':'date','wires':[['mp-ui-model']]})
flow.append({'id':'mp-ui-model','type':'function','z':tab,'name':'Read-only dashboard presentation state','func':(w/'ui/model.js').read_text(),'outputs':3,'wires':[['mp-header','tpl-level','mp-control','mp-schedule'],['btn-feed','btn-testsched'],['btn-resolve']]})
# UI-only sanitization until the Telegram worker's full formatter patch is applied.
for n in flow:
 if n['id']=='fn-telegram':
  import re
  n['func']=re.sub(r"const token = '[^']*';", "const token = env.get('MYPET_TELEGRAM_BOT_TOKEN') || '';",n['func'])
  n['func']=re.sub(r"const chatId = '[^']*';", "const chatId = env.get('MYPET_TELEGRAM_CHAT_ID') || '';\nif (!token || !chatId) return null;",n['func'])
p.write_text(json.dumps(flow,ensure_ascii=False,indent=2)+'\n')
print('UI applied; nodes',len(flow))
