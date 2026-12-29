"""Makes src/turtle/poses.json: the traced poses (trace.py) with the parts that are drawn by hand.

A shape is [color name, path] or [color name, path, line], where line is the width of an ink outline
around it. Colors are names, so the app paints the shell in the color someone chose.
"""
import json, math, os, re
HERE=os.path.dirname(os.path.abspath(__file__)); P=json.load(open(HERE+'/traced.json')); L=34
def ell(cx,cy,rx,ry,r=0):
    a=math.radians(r); f=lambda x,y:f'{cx+x*math.cos(a)-y*math.sin(a):.0f} {cy+x*math.sin(a)+y*math.cos(a):.0f}'
    return f'M{f(-rx,0)}A{rx} {ry} {r} 1 0 {f(rx,0)}A{rx} {ry} {r} 1 0 {f(-rx,0)}Z'
def shift(d,dx,dy):
    """Moves a path. Only the capitals: small letters count from where the pen is."""
    out=[]; cmd=''; n=0
    for t in re.findall(r'[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?',d):
        if t.isalpha(): cmd=t; n=0; out.append(t); continue
        v=float(t)
        if cmd in 'MLCSQT': v+=dx if n%2==0 else dy
        elif cmd=='A' and n%7>4: v+=dx if n%7==5 else dy
        n+=1; out.append(f'{v:g}')
    return re.sub(r' ?([A-Za-z]) ?',r'\1',' '.join(out))
def moved(shapes,dx,dy): return [[s[0],shift(s[1],dx,dy),*s[2:]] for s in shapes]
def drop(n,*idx): return [s for i,s in enumerate(P[n]['p']) if i not in idx]
def eyes(xl,xr,y,look=(0,0),s=1.0):
    out=[]
    for x in (xl,xr): out+= [['ink',ell(x,y,round(72*s),round(108*s))],['white',ell(x+16*s+look[0],y-44*s+look[1],round(27*s),round(34*s))]]
    return out
out={n:dict(P[n]) for n in P}

# In his shell: clear round eyes that look at you.
out['hidden']['p']=drop('hidden',5,6,7,8)+[['white',ell(465,382,62,80)],['white',ell(727,382,62,80)],['ink',ell(478,388,36,52)],['ink',ell(714,388,36,52)],['white',ell(490,366,13,16)],['white',ell(726,366,13,16)]]

# The nightcap, drawn again: the folds came out ragged.
cap=[['cap','M200 300C250 130 400 28 545 26C690 26 790 120 842 200C800 236 762 246 716 232C738 262 742 284 738 312Z',L],
     ['capLight','M150 356C136 300 164 262 214 254C380 222 560 226 706 256C756 268 768 330 740 372C556 322 332 324 158 380Z',L],
     ['capLight',ell(852,214,58,58),L]]
out['sleep']['p']=drop('sleep',4,8,24,30,29,31)+cap+[['ink','M210 540C226 512 262 500 286 508C296 512 296 526 284 530C262 534 246 542 230 556C216 566 200 556 210 540Z'],['ink','M486 478C520 468 556 476 578 494C588 506 576 520 562 514C540 500 516 496 492 500C474 502 470 484 486 478Z']]

base=drop('breathe',7,9,10)              # sitting, without the puffs of breath
awake=[s for i,s in enumerate(P['breathe']['p']) if i not in (7,9,10,11,12)]
def pose(shapes,w=1533,h=1422): return {'w':w,'h':h,'p':shapes}
# Reading: the book in his lap, eyes on the page.
book=[['tongue','M430 1010C560 960 720 972 816 1040C912 972 1072 960 1202 1010L1202 1330C1072 1284 912 1292 816 1360C720 1292 560 1284 430 1330Z',L],
      ['white','M470 990C590 948 730 962 816 1026L816 1316C730 1254 590 1244 470 1284Z',22],['white','M1162 990C1042 948 902 962 816 1026L816 1316C902 1254 1042 1244 1162 1284Z',22],
      ['bellyShade','M540 1050C610 1034 690 1044 754 1078L754 1100C690 1066 610 1056 540 1072Z'],['bellyShade','M540 1130C610 1114 690 1124 754 1158L754 1180C690 1146 610 1136 540 1152Z'],
      ['bellyShade','M1092 1050C1022 1034 942 1044 878 1078L878 1100C942 1066 1022 1056 1092 1072Z'],['bellyShade','M1092 1130C1022 1114 942 1124 878 1158L878 1180C942 1146 1022 1136 1092 1152Z'],
      ['skin',ell(420,1180,70,92,-14),L],['skin',ell(1212,1180,70,92,14),L]]
out['read']=pose([s for i,s in enumerate(P['breathe']['p']) if i not in (7,9,10,11,12,28,29)]+eyes(606,1008,372,(-6,58),.92)+book)
# Headphones on, eyes closed.
phones=[['none','M352 430C330 180 540 26 802 26C1064 26 1272 180 1250 430',96],['cap','M352 430C330 180 540 26 802 26C1064 26 1272 180 1250 430',40,'line'],['cap',ell(338,470,84,128),L],['cap',ell(1264,470,84,128),L],['capLight',ell(326,452,30,62)],['capLight',ell(1252,452,30,62)]]
note=lambda x,y,s:[['lime',f'M{x} {y}l{12*s} {-150*s}l{120*s} {-26*s}l{-12*s} {150*s}a{40*s} {30*s} 0 1 1 {-26*s} {-28*s}l{7*s} {-78*s}l{-66*s} {14*s}l{-9*s} {116*s}a{40*s} {30*s} 0 1 1 {-26*s} {-28*s}Z',16]]
out['music']=pose(base+phones+note(1395,330,1.0)+note(60,250,.8),1560)
# Tea, with steam.
tea=[['white','M600 1040L1010 1040C1016 1190 960 1300 806 1300C650 1300 594 1190 600 1040Z',L],['ink','M1000 1090C1110 1066 1130 1206 976 1212',84,'line'],['white','M1000 1090C1110 1066 1130 1206 976 1212',26,'line'],['bellyShade','M640 1066L970 1066L968 1100L642 1100Z'],
     ['skin',ell(566,1170,84,74,-20),L],['skin',ell(1052,1180,70,66,20),L],['lime','M760 1140L786 1140L786 1230L760 1230ZM824 1140L850 1140L850 1230L824 1230Z']]
steam=[['sky','M700 960C660 900 740 860 700 790C770 840 750 900 740 960Z'],['sky','M860 960C820 900 900 860 860 790C930 840 910 900 900 960Z']]
out['tea']=pose([s for i,s in enumerate(base) if s[0]!='bar']+steam+tea)
# "Oops, that happens": the same friendly wave, a small smile and a drop.
hello=[s for i,s in enumerate(P['hello']['p']) if i not in (8,17,19)]
out['oops']=pose(hello+[['none','M592 566C630 536 668 604 742 556',30],['sky','M1098 150C1150 226 1166 262 1150 300C1132 340 1074 340 1056 300C1042 262 1056 226 1098 150Z',24]],1314,1617)
# He looks at you over his shield: the picture of the app (icon, start screen).
shield='M766 600C880 672 1010 712 1150 724C1176 728 1184 742 1184 768L1180 1010C1160 1220 1010 1380 766 1500C522 1380 372 1220 352 1010L348 768C348 742 356 728 382 724C522 712 652 672 766 600Z'
inner='M766 706C872 764 970 794 1076 808L1074 1004C1056 1172 944 1292 766 1384C588 1292 476 1172 458 1004L456 808C562 794 660 764 766 706Z'
half='M766 706C660 764 562 794 456 808L458 1004C476 1172 588 1292 766 1384Z'
head=[s for i,s in enumerate(P['breathe']['p']) if i in (13,14,25,26)]
face=[['skin',P['breathe']['p'][1][1],L+24]]
dx=-36
front=[['belly',shield,L+6],['shell',inner,26],['shellLight',half],['lime','M650 912a40 40 0 0 1 80 0L730 1148a40 40 0 0 1 -80 0ZM802 912a40 40 0 0 1 80 0L882 1148a40 40 0 0 1 -80 0Z']]
hands=[['skin',ell(392,770,96,78,-24),L],['skin',ell(1140,770,96,78,24),L]]
out['peek']=pose(moved(face+head,dx,0)+eyes(570,962,356)+[['none','M694 486C722 536 812 536 838 486',30]]+front+hands,1533,1530)

# The hare of the fable: fast and vain. Built on the turtle's own body, so they belong together.
def fur(shapes): return [[{'skin':'fur','skinShade':'furShade','shell':'fur','shellLight':'fur'}.get(s[0],s[0]),*s[1:]] for s in shapes]
def ear(x,y,r,h=290): return [['fur',ell(x,y,96,h,r),L],['blush',ell(x+8*math.cos(math.radians(r)),y+26,44,h-96,r)]]
def snout(x,y,smile,teeth=True):
    out=[['white',ell(x-52,y+62,82,62)],['white',ell(x+52,y+62,82,62)],['tongue',ell(x,y,42,30),20],['none',smile,26]]
    return out[:3]+([['white',f'M{x-40} {y+88}L{x+40} {y+88}L{x+34} {y+166}Q{x} {y+180} {x-34} {y+166}Z',18],['none',f'M{x} {y+92}L{x} {y+160}',12]] if teeth else [])+out[3:]
def lids(xl,xr,y): return [['furShade',f'M{x-92} {y-10}C{x-96} {y-150} {x+96} {y-150} {x+92} {y-10}Z',22] for x in (xl,xr)]
up=470
run=[s for i,s in enumerate(P['run']['p']) if i not in (3,8,10,14,15,18,20,22,23,24,25,30,31,32,33)]
back=[['fur','M330 640C210 700 130 860 140 1040C150 1180 260 1260 380 1300L560 1200L430 700Z',L],['white',ell(150,1130,104,96),L]]
out['hareRun']=pose(ear(560,300,-34)+ear(760,262,-16)+moved([back[1],run[0],back[0]]+fur(run[1:]),0,up)+moved(lids(722,1073,372)+snout(905,520,'M830 604C860 632 890 634 905 606C924 640 980 634 1006 578'),0,up),1401,1659+up)
sl=[s for i,s in enumerate(P['sleep']['p']) if i in (0,1,2,5,7,9,14,17,18,19,20,21,22,25,27)]
body=[['fur','M690 470C860 330 1200 350 1380 560C1480 690 1450 900 1330 980L900 1010C760 900 680 700 690 470Z',L],['white',ell(1440,760,104,98),L]]
zz=[['cap','M{0} {1}l130 0l0 34l-78 92l78 0l0 40l-138 0l0 -36l76 -90l-68 0Z'.format(1180,120),14],['capLight','M{0} {1}l96 0l0 26l-56 66l56 0l0 32l-102 0l0 -28l54 -64l-48 0Z'.format(1370,20),12]]
out['hareSleep']=pose(moved(body,0,160)+moved(fur([s for s in sl if s[0]!='ink' or s is not sl[0]]),0,160)+moved(zz,0,0),1600,1173+160)
hz=out['hareSleep']['p']; face0=[['fur',shift(P['sleep']['p'][1][1],0,160),L+20]]
out['hareSleep']['p']=moved(body,0,160)+ear(600,410,60,250)+ear(730,520,80,250)+[['fur',shift(P['sleep']['p'][2][1],0,160),L],['fur',shift(P['sleep']['p'][7][1],0,160),L]]+face0+[['fur',shift(P['sleep']['p'][9][1],0,160),L]]+moved(fur([P['sleep']['p'][i] for i in (17,19,18,22,21,25)]),0,160)+moved(snout(360,770,'M300 846C324 872 348 872 360 850C376 874 400 870 420 844'),0,160)+zz
hl=[s for i,s in enumerate(P['hello']['p']) if i not in (4,8,9,12,13,17,19,20,26,27)]
hb=[['fur','M1060 730C1230 800 1290 960 1270 1120C1250 1280 1170 1350 1080 1370L960 1100Z',L],['white',ell(1236,1250,96,92),L]]
out['hareOops']=pose(ear(480,290,-24,290)+ear(890,270,38,290)+moved([hb[1],hl[0],hb[0]]+fur(hl[1:]),0,330)+moved(snout(676,470,'M610 590C640 556 700 556 744 590',False)+[['sky','M1120 130C1172 206 1188 242 1172 280C1154 320 1096 320 1078 280C1064 242 1078 206 1120 130Z',24]],0,330),1400,1617+330)
# The shield he holds in front of him can drain: its two halves have a name of their own, and from where to where it is full.
def front(n,full,half,top,bottom):
    out[n]['p']=[[{full:'front',half:'frontLight'}.get(i,q[0]),*q[1:]] for i,q in enumerate(out[n]['p'])]; out[n]['drain']=[top,bottom]
front('guard',2,3,674,1437); front('hidden',0,2,159,1254)
i=next(i for i,q in enumerate(out['peek']['p']) if q[0]=='shell'); front('peek',i,i+1,706,1384)
# Only for the store page, the website and the clips (marketing/poses.json): the app does not carry these.
def scaled(d,k,dx,dy):
    """Makes a path of capitals bigger and moves it; of an arc only its radii and its end."""
    res=[]; cmd=''; n=0
    for t in re.findall(r'[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?',d):
        if t.isalpha(): cmd=t; n=0; res.append(t); continue
        v=float(t)
        if cmd in 'MLCSQT': v=v*k+(dx if n%2==0 else dy)
        elif cmd=='A' and n%7<2: v*=k
        elif cmd=='A' and n%7>4: v=v*k+(dx if n%7==5 else dy)
        n+=1; res.append(f'{v:.1f}'.rstrip('0').rstrip('.'))
    return re.sub(r' ?([A-Za-z]) ?',r'\1',' '.join(res))
def heavy(xl,xr,y,color='skinShade'): return [[color,f'M{x-88} {y+2}C{x-92} {y-146} {x+92} {y-146} {x+88} {y+2}Z',22] for x in (xl,xr)]
more={}
# Not impressed: heavy lids and a flat mouth. How Nitro looks at you at two in the morning.
flat=[['none','M738 512L876 512',30]]
body=[s for i,s in enumerate(P['breathe']['p']) if i not in (7,9,10,11,12,19)]
more['meh']=pose(body+eyes(606,1008,384,(0,40),.92)+heavy(606,1008,384)+flat)
nightcap=[[c,scaled(q,1.42,150,-230),*r] for c,q,*r in cap]
more['mehNight']=pose(moved(body+eyes(606,1008,384,(0,40),.92)+heavy(606,1008,384)+flat,0,240)+moved(nightcap,0,240),1533,1422+240)
json.dump(more,open(HERE+'/../../marketing/poses.json','w'),separators=(',',':'))
json.dump(out,open(HERE+'/../../src/turtle/poses.json','w'),separators=(',',':'))
print({n:(v['w'],v['h'],len(v['p'])) for n,v in out.items()})
