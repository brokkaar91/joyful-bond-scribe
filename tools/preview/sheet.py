# python3 sheet.py out.png file[:top:height] …   puts phone pictures side by side
import sys
from PIL import Image
out, files = sys.argv[1], sys.argv[2:]
imgs=[]
for f in files:
    parts=f.split(':'); im=Image.open(parts[0]).convert('RGB')
    if len(parts)==3:
        t,h=int(parts[1]),int(parts[2]); im=im.crop((0,t,im.width,min(im.height,t+h)))
    imgs.append(im)
H=max(i.height for i in imgs); W=sum(i.width for i in imgs)+16*(len(imgs)-1)
sheet=Image.new('RGB',(W,H),(60,60,70)); x=0
for i in imgs: sheet.paste(i,(x,0)); x+=i.width+16
sheet.save(out); print(sheet.size)
