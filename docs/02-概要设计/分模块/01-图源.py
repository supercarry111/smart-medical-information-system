from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import math
root=Path(__file__).resolve().parents[2]
o=next(root.rglob('01-刘畅-总体*.md'));detail=next(root.rglob('01-刘畅-登录*.md'))
def fig(h):
 global im,g
 im=Image.new('RGB',(1500,h),'white');g=ImageDraw.Draw(im)
def label(x,y,s,n=30,color='#173853'):
 g.text((x,y),s,font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',n),fill=color,anchor='mm')
def box(x,y,w,h,t,fill='#E8F4F7'):
 g.rounded_rectangle((x-w//2,y-h//2,x+w//2,y+h//2),14,fill,'#83AABE',2);label(x,y,t)
def arrow(x,y,u,v):
 g.line((x,y,u,v),'#237673',4);a=math.atan2(v-y,u-x)
 g.polygon([(u,v)]+[(u-18*math.cos(a+k),v-18*math.sin(a+k))for k in [-.45,.45]],'#237673')
fig(765)
for i,s in enumerate(['浏览器   Vue 页面、路由、表单与角色菜单','Nginx   静态页面与 /api 反向代理','Spring Security   身份、状态、角色校验','Controller   接收 DTO，校验请求参数','Service   业务规则、事务、返回字段裁剪','MyBatis Mapper   参数绑定与持久化','MySQL 8   账号、档案、业务记录和外键']):
 y=60+i*107;box(515,y,980,74,s,'#E9F6F3' if i in [0,4,6] else '#EAF1FA')
 if i:arrow(515,y-70,515,y-38)
for y,s,k in [(60,'高德地图服务','仅管理员加载'),(488,'图片持久化目录','校验与文件清理')]:
 box(1260,y,423,74,s);arrow(1005,y,1048,y);label(1260,y+78,k,27)
label(1260,320,'箭头表示请求方向',26);label(1260,363,'响应沿原路径返回',26)
im.save(o.with_name('01-总体架构.png'))
fig(840)
pos=[132,431,746,1054,1364]
for x,s in zip(pos,['用户','Vue','认证接口','认证服务','账号库']):
 box(x,45,240,75,s)
 for j in range(85,817,20):g.line((x,j,x,j+10),'#8DABB0',2)
for i,(a,b,s) in enumerate([(0,1,'输入凭证'),(1,2,'POST 登录'),(2,3,'校验请求'),(3,4,'按登录名查'),(4,3,'账号及哈希'),(3,2,'校验状态与密码'),(2,1,'失败 401 或成功 200 + 令牌'),(1,2,'GET 菜单'),(2,3,'复核令牌及账号版本'),(3,2,'按角色选路由'),(2,1,'菜单与角色'),(1,0,'进入授权页')]):
 y=145+i*60;arrow(pos[a],y,pos[b],y);label((pos[a]+pos[b])//2,y-24,s,22 if i==6 else 24)
label(1190,633,'失败分支停留在登录页',23);label(1190,681,'仅成功后请求菜单',23)
im.save(detail.with_name('01-登录鉴权时序.png'))
