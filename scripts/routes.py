"""Draw the sampled positions and hazards from balance --routes --record."""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[1]
scale = 2
font = lambda size: ImageFont.truetype("malgun.ttf", size * scale)
colors = ['#fb7797', '#ffca6d', '#b981ff', '#f582c8']
image = Image.new('RGB', (2080*scale, 1610*scale), '#070d21')
canvas = ImageDraw.Draw(image)

def text(x, y, value, size=23, color='#f7fbff'):
    canvas.text((x*scale, y*scale), value, fill=color, font=font(size))

text(46, 24, '8면 어려움   /   첫 나선 회피 경로', 37)
interval = json.loads((root/'.local'/'route3.json').read_text())['interval']
text(46, 82, f'{interval}프레임마다 이동 입력을 바꾼 시뮬레이션 · 사격, 포격, 폭탄, 무적 없이 제한시간까지 생존', 22, '#c5d3f6')
text(1430, 32, '청록색 선   지나온 경로       흰 점   현재 위치', 22, '#5aefee')
text(1430, 75, '노란 원   보스       작은 점과 곡선   적탄 및 광선', 22, '#f4cedf')
for row, (phase, title) in enumerate([(3,'검은 별의 궤도'),(5,'별의 기억, 최후의 포격')]):
    data = json.loads((root/'.local'/f'route{phase}.json').read_text())
    assert data['interval'] == interval
    top=139+row*727
    text(46,top,f'{phase}번째 스펠   {title}      ·      전체 스펠 최소 여유 {data["smallest"]:.2f}px', 24, '#f7dcaa')
    for column, frame in enumerate(data['frames']):
        x0=46+column*503
        y0=top+73
        text(x0,top+41,f'{frame["time"]:.2f}초     /     피격 경계까지 {frame["clearance"]:.1f}px',18,'#c5d3f6')
        panel=Image.new('RGB',(480*scale,640*scale),'#101a34')
        pen=ImageDraw.Draw(panel)
        def line(points,color,width):
            pen.line([(p[0]*scale,p[1]*scale) for p in points],fill=color,width=width*scale,joint='curve')
        def circle(x,y,r,color):
            pen.ellipse(((x-r)*scale,(y-r)*scale,(x+r)*scale,(y+r)*scale), fill=color)
        for x in range(0,480,80):line([(x,0),(x,640)],'#1e2949',1)
        for y in range(0,640,80):line([(0,y),(480,y)],'#1e2949',1)
        boss=frame['boss']
        circle(boss['x'],boss['y'],30,'#f7ce79')
        for i,path in enumerate(frame['paths']):
            coords=[(point['x'],point['y']) for point in path]
            line(coords,colors[i%4],10)
            line(coords,'#ffebf0',2)
        for b in frame['bullets']:
            circle(b['x'],b['y'],b['r'],colors[b['color']%4])
        end=round((frame['time']-data['frames'][0]['time'])*60)+1
        line(data['route'][:end],'#44f5e9',3)
        circle(frame['x'],frame['y'],7,'#09111d')
        circle(frame['x'],frame['y'],4,'#ffffff')
        image.paste(panel,(x0*scale,y0*scale))
image.resize((2080,1610),Image.Resampling.LANCZOS).save(root/'release'/'Dodge.png')

