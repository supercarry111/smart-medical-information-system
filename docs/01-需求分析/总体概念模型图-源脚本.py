from pathlib import Path
w=Path(__file__).parent
from PIL import Image, ImageDraw, ImageFont
import xml.etree.ElementTree as et, math,io
from pathlib import Path
def start(width,height):
 global im,draw,xml,root
 im=Image.new('RGB',(width*2,height*2),'white');draw=ImageDraw.Draw(im)
 xml=et.Element('mxfile');root=et.SubElement(et.SubElement(et.SubElement(xml,'diagram',name='第13组'),'mxGraphModel',pageWidth=str(width),pageHeight=str(height)),'root')
 et.SubElement(root,'mxCell',id='0');et.SubElement(root,'mxCell',id='1',parent='0')
def node(x,y,w,h,msg,typ=0,sz=23):
 bg,bd=[('#EDF5FF','#335F91'),('#FFF4D7','#B47822'),('#E1F6EF','#197960'),('#FFF0EF','#B75450'),('#FFFFFF','#FFFFFF'),('#DEEBF9','#254675')][typ]
 a=et.SubElement(root,'mxCell',id=str(len(root)),parent='1',vertex='1',value=msg,style=f'rounded=1;whiteSpace=wrap;fontSize={sz};fillColor={bg};strokeColor={bd};fontColor=#163958;')
 et.SubElement(a,'mxGeometry',x=str(x),y=str(y),width=str(w),height=str(h),**{'as':'geometry'})
 draw.rounded_rectangle((x*2,y*2,(x+w)*2,(y+h)*2),15,fill=bg,outline=bd,width=3)
 lines=msg.split('\n')
 ft=ImageFont.truetype('msyh.ttc',sz*2)
 assert max(ft.getlength(t)for t in lines)<w*2,msg
 for j,v in enumerate(lines):draw.text((2*x+w,2*y+h+(j-(len(lines)-1)/2)*sz*2.45),v,font=ft,fill='#163958',anchor='mm')
def edge(x,y,u,v,end=True):
 a=et.SubElement(root,'mxCell',id=str(len(root)),parent='1',edge='1',style='strokeColor=#45617B;endArrow='+('block' if end else 'none')+';')
 g=et.SubElement(a,'mxGeometry',relative='1',**{'as':'geometry'})
 for X,Y,k in [(x,y,'sourcePoint'),(u,v,'targetPoint')]:et.SubElement(g,'mxPoint',x=str(X),y=str(Y),**{'as':k})
 draw.line((2*x,2*y,2*u,2*v),'#45617B',4)
 if end:
  t=math.atan2(v-y,u-x);draw.polygon([(2*u,2*v)]+[(2*u-24*math.cos(t+a),2*v-24*math.sin(t+a))for a in (-.43,.43)],'#45617B')
def save(name):
 im.save(w/(name+'.png'));et.ElementTree(xml).write(w/(name+'.drawio'),encoding='utf-8',xml_declaration=True)
def model():
 start(1380,1100)
 titles=['用户账号','医师','城市','必备材料','销售记录','销售地点','医保政策','药品','医药公司','公司政策']
 vals=['账号、密码哈希、角色、状态','编号、姓名、性别、年龄（选填）\n电话、职称、科室','城市名称、行政区划代码','编号、报销事项标题、材料内容','编号、医师、药品、销售地点','名称、地址、经纬度\n联系电话（选填）','名称、类别、报销比例\n发布日期、生效日期','名称、规格、价格、图片路径','公司编号、名称、地址','标题、内容、发布日期']
 for i,(s,v) in enumerate(zip(titles,vals)):
  x=16+i%3*490;y=15+i//3*280
  node(x,y,365,148,s+'\n'+v,2 if i==4 else 0,21)
 def rel(i,j,a,b):
  x=16+i%3*490;y=15+i//3*280
  if j==i+1:
   edge(x+365,y+74,x+490,y+74,False);node(x+367,y+30,121,38,a+'     '+b,4,19)
  else:
   edge(x+182,y+148,x+182,y+280,False);node(x+190,y+150,80,35,a,4,19);node(x+190,y+241,80,35,b,4,19)
 rel(0,1,'1','0..1');rel(1,2,'N','1');rel(1,4,'1','N');rel(2,5,'1','N');rel(4,5,'N','1');rel(4,7,'N','1');rel(6,7,'1','N');rel(7,8,'N','1')
 edge(1178,723,1178,781,False);edge(1178,781,198,781,False);edge(198,781,198,855,False);node(1185,730,50,38,'1',4);node(210,810,50,38,'N',4)
 node(450,846,900,158,'N 表示零条或多条。每个医师对应一个账号，管理员可独立存在。\n销售记录只用于验证引用，不提供交易页面。\n必备材料按报销事项独立维护，不与药品绑定。',4,23)
 save('总体概念模型图')

model()
import base64
(w/"总体概念模型图-源文件.html").write_text('<!doctype html><meta charset="utf-8"><title>总体概念模型图</title><img style="width:100%;max-width:1380px" alt="十个实体及其联系" src="data:image/png;base64,'+base64.b64encode((w/"总体概念模型图.png").read_bytes()).decode()+'">',encoding="utf8")
