from pathlib import Path
O=Path(__file__).resolve().parent
D=O.parents[1]/'03-详细设计'/'合稿'
D.mkdir(exist_ok=True)
from PIL import Image,ImageDraw,ImageFont
import math
def graph(file,nodes,edges):
 im=Image.new('RGB',(1560,820),'white');g=ImageDraw.Draw(im)
 def label(x,y,t,n=26):
  g.text((x,y),t,font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',n),fill='#1F3864',anchor='mm')
 if file.startswith('模块'):
  for x in [190,580,970,1360]:g.rounded_rectangle((x-173,300,x+173,795),16,'#F2F6FB','#A2C0CF',3)
 for a,b,k in edges:
  x,y=nodes[a][:2];u,v=nodes[b][:2];dx=u-x;dy=v-y
  ratio=min(161/abs(dx) if dx else 100,53/abs(dy) if dy else 100)
  x1,y1=x+dx*ratio,y+dy*ratio;x2,y2=u-dx*ratio,v-dy*ratio
  g.line((x1,y1,x2,y2),'#247778',4);ang=math.atan2(dy,dx)
  g.polygon([(x2,y2)]+[(x2-16*math.cos(ang+j),y2-16*math.sin(ang+j))for j in [-.5,.5]],'#247778')
  if k:label((x+u)/2+ (60 if not dx else 0),(y+v)/2-19,k,22)
 for x,y,t,s in nodes:
  g.rounded_rectangle((x-158,y-50,x+158,y+50),12,'#EAF4F7','#5994AB',2);label(x,y-16,t,28);label(x,y+20,s,22)
 if file.startswith('十'):
  g.line([(1370,770),(1370,801),(185,801),(185,770)],'#247778',3);g.polygon([(185,770),(176,785),(194,785)],'#247778');label(775,782,'可选城市  N:0..1',20)
 im.save(O/file)
graph('部署拓扑.png',[(190,175,'浏览器','管理员 / 医师'),(780,175,'Nginx','公网入口与静态文件'),(1370,175,'Vue 静态目录','前端构建产物'),(190,615,'高德地图','管理员选点和点位展示'),(780,615,'Spring Boot','JDK 17 · 业务与鉴权'),(1370,500,'MySQL 8.0','业务数据及关联约束'),(1370,730,'图片目录','持久化存储')],[(0,1,'HTTP'),(1,2,'静态资源'),(0,3,'地图'),(1,4,'/api'),(4,5,'JDBC'),(4,6,'文件')])
graph('十表关系.png',[(185,80,'account','账号'),(185,334,'doctor','医师'),(185,720,'city','城市'),(775,334,'sale_record','预置销售记录'),(775,720,'sale_location','网点'),(1370,334,'drug','药品'),(1370,720,'medical_policy','医保政策'),(1370,80,'drugcompany','医药公司'),(775,80,'company_policy','公司政策'),(480,520,'required_material','报销材料 · 独立维护')],[(1,0,'唯一'),(1,2,'N:1'),(3,1,'N:1'),(3,5,'N:1'),(3,4,'N:1'),(4,2,'N:1'),(5,6,'N:1'),(5,7,'N:1'),(8,7,'N:1')])
graph('模块结构.png',[(780,72,'智慧数字医疗','11 个功能模块')]+[(x,y,t,s) for x,items in zip([190,580,970,1360],[[('身份与权限','M05 认证与菜单'),('公共鉴权','M06 角色校验')],[('人员与区域','M01 医师'),('城市','M09 城市信息'),('网点','M03 地点与地图')],[('公司与药品','M07 医药公司'),('公司政策','M08 公司政策'),('药品','M02 药品与图片')],[('保障与展示','M10 医保政策'),('材料','M11 独立报销'),('面板','M04 数据统计')]]) for y,(t,s) in zip([368,545,720],items)],[(0,i,'') for i in [1,3,6,9]])
graph('类关系.png',[(200,110,'AuthFilter','verify(token)'),(780,110,'AuthService','login / authenticate'),(1350,110,'AccountMapper','find / disable'),(200,415,'DoctorController','create / remove'),(780,415,'DoctorService','save / remove / reset'),(1350,415,'DoctorMapper','find / insert / delete'),(200,720,'DoctorForm','doctorNo / cityCode'),(780,720,'SaleRecordMapper','existsByDoctorId'),(1350,720,'Doctor','id / accountId')],[(0,1,'身份'),(1,2,'读状态'),(0,3,''),(3,4,'调用'),(4,5,'读写'),(4,2,''),(3,6,''),(4,7,''),(5,8,'')])
graph('包依赖.png',[(190,115,'views / router','角色页面'),(780,115,'api','请求与异常处理'),(1370,115,'security','身份与角色'),(1370,400,'controller','输入校验'),(780,400,'service','规则与事务'),(190,400,'mapper','数据读写'),(190,700,'entity','数据库实体'),(780,700,'storage','图片与临时文件'),(1370,700,'dto / vo','接口参数与输出')],[(0,1,''),(1,2,'HTTPS'),(2,3,''),(3,4,''),(4,5,''),(5,6,''),(4,7,''),(3,8,'')])
im=Image.new('RGB',(1500,935),'white');g=ImageDraw.Draw(im)
xs=[127,424,738,1055,1365]
for x,n in zip(xs,['管理员','药品编辑页','药品服务','文件目录','数据库']):
 g.rounded_rectangle((x-120,8,x+120,81),12,'#E4F4F7');g.text((x,44),n,font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',29),fill='#183961',anchor='mm')
 for k in range(84,924,19):g.line((x,k,x,k+10),'#B7C5CD',3)
for i,(a,b,s) in enumerate([(0,1,'填表并选择图片'),(1,2,'B03 提交'),(2,1,'越权即返回 403'),(2,3,'限量暂存并解码'),(2,4,'核对公司与医保政策'),(2,1,'不合法返回 400'),(2,3,'唯一命名并验读'),(2,4,'事务写入相对路径并提交'),(4,2,'成功返回药品编号'),(2,1,'201 与编号'),(1,0,'刷新列表'),(2,3,'确认失败后清理'),(2,1,'500 并保留表单')]):
 x,y=xs[a],142+i*63;u=xs[b];col='#AE4236' if i in [2,5,11,12] else '#12696C'
 g.line((x,y,u,y),col,4);dx=16 if u<x else -16;g.polygon([(u,y),(u+dx,y-7),(u+dx,y+7)],col)
 g.text(((x+u)//2,y-23),s,font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',23),fill=col,anchor='mm')
im.save(D/'药品时序.png')
