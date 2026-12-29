"""Draws every pose on one sheet, to look at. show.py <out.png> [background] [names]"""
import json,sys,io,os,cairosvg
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); P=json.load(open(HERE+'/../../src/turtle/poses.json'))
C={'ink':'#10243E','skin':'#48E3C2','skinShade':'#30BEA4','belly':'#F9EBC8','bellyShade':'#EDCD94','shell':'#107E77','front':'#107E77','frontLight':'#1B9A8C','shellLight':'#1B9A8C','blush':'#F99A84','lime':'#B2F21E','gold':'#F8CB3A','goldShade':'#E9A72B','white':'#FFFFFF','mouth':'#8E2F45','tongue':'#F2707A','sky':'#7FD6FF','bar':'#30BEA4','cap':'#4F8FD9','capLight':'#9CC9F5','none':'none','fur':'#F6B765','furShade':'#E0954A','flame':'#FF7A3D','stone':'#A9B8BF','stoneLight':'#C6D2D6','silver':'#DCE6EA','wood':'#C98A4B','woodDark':'#A66B33','grape':'#A47BEF','grapeShade':'#8A5CDB'}
def shape(s):
    k,d,*r=s; t=''
    if len(r)==2: return f'<path d="{d}" fill="none" stroke="{C["ink"] if k=="none" else C[k]}" stroke-width="{r[0]}" stroke-linecap="round"{t}/>'
    line=f' stroke="{C["ink"]}" stroke-width="{r[0]}" stroke-linejoin="round" stroke-linecap="round"' if r else ''
    return f'<path d="{d}" fill="{C[k]}"{line}{t}/>'
def png(v,w,h):
    k=min(w/v['w'],h/v['h']); return Image.open(io.BytesIO(cairosvg.svg2png(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 -30 {v["w"]+60} {v["h"]+60}">{"".join(map(shape,v["p"]))}</svg>'.encode(),output_width=int(v['w']*k),output_height=int(v['h']*k)))).convert('RGBA')
if __name__=='__main__':
    names=sys.argv[3].split(',') if len(sys.argv)>3 else list(P); cols=5; W=400; rows=-(-len(names)//cols)
    o=Image.new('RGB',(cols*W,rows*W),sys.argv[2] if len(sys.argv)>2 else '#FFF6E6')
    for i,n in enumerate(names): im=png(P[n],370,370); o.paste(im,((i%cols)*W+(W-im.width)//2,(i//cols)*W+(W-im.height)//2),im)
    o.save(sys.argv[1]); print(o.size)
