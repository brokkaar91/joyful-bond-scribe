"""Makes src/turtle/things.json: the things of the game, drawn by hand in 240 x 240, in the style of the turtle."""
import json, math, os
HERE=os.path.dirname(os.path.abspath(__file__)); L=11
def ell(cx,cy,rx,ry,r=0):
    a=math.radians(r); f=lambda x,y:f'{cx+x*math.cos(a)-y*math.sin(a):.1f} {cy+x*math.sin(a)+y*math.cos(a):.1f}'
    return f'M{f(-rx,0)}A{rx} {ry} {r} 1 0 {f(rx,0)}A{rx} {ry} {r} 1 0 {f(-rx,0)}Z'
def rr(x,y,w,h,r): return f'M{x+r} {y}h{w-2*r}a{r} {r} 0 0 1 {r} {r}v{h-2*r}a{r} {r} 0 0 1 {-r} {r}h{2*r-w}a{r} {r} 0 0 1 {-r} {-r}v{2*r-h}a{r} {r} 0 0 1 {r} {-r}Z'
def star(cx,cy,R,r=None,n=5,rot=-90):
    r=r or R*.46; pts=[(cx+(R if i%2==0 else r)*math.cos(math.radians(rot+i*180/n)),cy+(R if i%2==0 else r)*math.sin(math.radians(rot+i*180/n))) for i in range(2*n)]
    return 'M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in pts)+'Z'
SH='M120 20C143 34 168 42 192 45C198 46 201 49 201 55L200 116C196 162 164 197 120 221C76 197 44 162 40 116L39 55C39 49 42 46 48 45C72 42 97 34 120 20Z'
SI='M120 47C139 58 159 65 178 68L177 114C173 149 150 176 120 194C90 176 67 149 63 114L62 68C81 65 101 58 120 47Z'
SHH='M120 47C101 58 81 65 62 68L63 114C67 149 90 176 120 194Z'
BARS='M94 88a10.5 10.5 0 0 1 21 0v52a10.5 10.5 0 0 1 -21 0ZM125 88a10.5 10.5 0 0 1 21 0v52a10.5 10.5 0 0 1 -21 0Z'
def shield(a='shell',b='shellLight',bars='lime',rim='belly'): return [[rim,SH,L],[a,SI,8],[b,SHH],[bars,BARS]]
def medal(face,shade,ribbon='cap',ribbon2='capLight',mark=None):
    return [[ribbon,'M66 14L112 14L132 104L92 116Z',L],[ribbon2,'M174 14L128 14L108 104L148 116Z',L],[face,ell(120,152,70,70),L],[shade,ell(120,152,52,52)],[face,ell(120,150,48,48)]]+(mark or [['white',star(120,152,34)]])
fan=lambda c1,c2:[[c1,'M120 34C152 34 160 50 172 60C196 64 212 86 208 112C208 146 178 172 150 190L156 208C140 220 100 220 84 208L90 190C62 172 32 146 32 112C28 86 44 64 68 60C80 50 88 34 120 34Z',L],
    [c2,'M84 206C98 196 142 196 156 206C140 218 100 218 84 206Z'],['ink','M120 58L120 190M88 74L106 188M152 74L134 188M58 98L92 184M182 98L148 184',7,'line'],['white','M62 82C68 74 76 70 86 70',9,'line']]
T={
 'shell':fan('gold','goldShade'),
 'pearl':[['white',ell(120,122,78,78),L],['sky','M174 156C154 194 96 200 64 170C96 184 148 178 174 156Z'],['capLight',ell(92,92,20,14,-35)]],
 'flame':[['flame','M126 14C134 60 188 78 188 142C188 190 158 224 120 224C80 224 52 192 52 148C52 116 70 98 82 74C92 88 98 96 106 98C100 66 106 36 126 14Z',L],['gold','M122 104C128 132 158 140 158 172C158 196 142 210 121 210C98 210 82 194 82 172C82 152 92 142 98 130C106 138 110 140 114 140C112 126 114 114 122 104Z'],['white','M122 160C126 172 138 176 138 190C138 200 130 206 121 206C111 206 104 199 104 189C104 178 116 172 122 160Z']],
 'flameOff':[['stone','M126 14C134 60 188 78 188 142C188 190 158 224 120 224C80 224 52 192 52 148C52 116 70 98 82 74C92 88 98 96 106 98C100 66 106 36 126 14Z',L],['stoneLight','M122 104C128 132 158 140 158 172C158 196 142 210 121 210C98 210 82 194 82 172C82 152 92 142 98 130C106 138 110 140 114 140C112 126 114 114 122 104Z']],
 'shield':shield(),
 'spare':shield('cap','capLight','white'),
 'shieldOff':shield('stone','stoneLight','white','white'),
 'gold':medal('gold','goldShade'),
 'silver':medal('silver','stone','cap','capLight'),
 'bronze':medal('fur','furShade','cap','capLight'),
 'trophy':[['none','M66 60C20 52 22 118 78 122M174 60C220 52 218 118 162 122',30,'line'],['gold','M66 60C20 52 22 118 78 122M174 60C220 52 218 118 162 122',11,'line'],['gold','M58 30H182C184 96 168 146 134 158L138 184H102L106 158C72 146 56 96 58 30Z',L],['goldShade','M150 36H176C178 92 166 136 138 150C150 116 154 76 150 36Z'],['gold',rr(74,182,92,34,10),L],['white',star(114,84,28)]],
 'chest':[['wood','M30 104C30 58 60 36 96 36H144C180 36 210 58 210 104V116H30Z',L],['wood',rr(30,104,180,102,12),L],['woodDark','M36 170H204V194C204 198 200 201 196 201H44C40 201 36 198 36 194Z'],['gold',rr(58,38,22,166,3),7],['gold',rr(160,38,22,166,3),7],['gold',rr(96,92,48,52,10),L],['ink',ell(120,112,8,9)],['ink','M116 114H124L127 131H113Z']],
 'chestOpen':[['woodDark','M34 70C34 34 60 14 96 14H144C180 14 206 34 206 70V112H34Z',L],['ink','M46 72C46 46 66 28 98 28H142C174 28 194 46 194 72V112H46Z'],['gold','M44 116C52 82 74 92 84 70C98 52 118 66 124 76C142 52 166 66 170 86C190 84 198 100 198 118Z',8],['white',star(92,88,13)],['white',star(150,84,11)],['wood',rr(30,108,180,100,12),L],['gold',rr(58,108,22,98,3),7],['gold',rr(160,108,22,98,3),7],['gold',rr(98,100,44,44,10),L],['ink',ell(120,122,8,9)]],
 'moon':[['gold','M150 28C96 34 56 74 56 124C56 176 98 216 150 216C168 216 186 210 200 200C150 200 116 166 116 120C116 80 130 48 150 28Z',L],['white',star(184,76,22),8],['white',star(206,130,13),6]],
 'target':[['tongue',ell(112,128,88,88),L],['white',ell(112,128,62,62)],['tongue',ell(112,128,38,38)],['white',ell(112,128,15,15)],['ink','M112 128L190 50',12,'line'],['lime','M176 26L182 58L214 64L228 46L204 42L198 16Z',9]],
 'flag':[['ink','M62 24V222',15,'line'],['white','M66 34H200L176 78L200 122H66Z',L],['ink','M69 38H100V60H69ZM100 60H131V82H100ZM131 38H162V60H131ZM69 82H100V104H69ZM131 82H162V104H131ZM162 60H186L176 78L178 82H162ZM162 104H190L197 118H162Z']],
 'crown':[['gold','M34 78L82 116L120 44L158 116L206 78L190 184H50Z',L],['goldShade','M46 160H194L190 184H50Z'],['tongue',ell(120,138,13,15),7],['sky',ell(78,144,9,11),6],['sky',ell(162,144,9,11),6],['gold',ell(34,74,13,13),9],['gold',ell(120,40,14,14),9],['gold',ell(206,74,13,13),9]],
 'gift':[['tongue',rr(40,96,160,112,14),L],['blush',rr(30,70,180,44,10),L],['lime',rr(104,72,32,134,2),8],['lime','M120 70C96 70 62 62 66 36C70 14 108 26 120 70C132 26 170 14 174 36C178 62 144 70 120 70Z',L]],
 'lock':[['none','M76 112V80C76 22 164 22 164 80V112',44,'line'],['silver','M76 112V80C76 22 164 22 164 80V112',22,'line'],['gold',rr(46,104,148,108,24),L],['goldShade','M52 178H188V190C188 200 180 206 170 206H70C60 206 52 200 52 190Z'],['ink',ell(120,146,14,15)],['ink','M114 150H126L131 182H109Z']],
 'clock':[['white',ell(120,122,90,90),L],['capLight',ell(120,122,72,72)],['white',ell(120,122,62,62)],['ink','M120 122V76M120 122L152 140',13,'line'],['tongue',ell(120,122,10,10)]],
 'hourglass':[['white','M66 40H174C174 96 134 106 134 122C134 138 174 148 174 204H66C66 148 106 138 106 122C106 106 66 96 66 40Z',L],['gold','M82 74H158C152 92 130 102 122 116H118C110 102 88 92 82 74ZM76 200C78 172 104 164 120 154C136 164 162 172 164 200Z'],['wood',rr(48,24,144,26,10),L],['wood',rr(48,194,144,26,10),L]],
 'footsteps':[['skin',ell(84,150,34,52,-12),L],['skin',ell(158,92,34,52,12),L],['skinShade',ell(84,160,18,30,-12)],['skinShade',ell(158,102,18,30,12)]],
 'heart':[['tongue','M120 208C52 162 28 126 32 88C36 48 88 34 120 76C152 34 204 48 208 88C212 126 188 162 120 208Z',L],['white','M62 86C64 72 74 64 86 64',11,'line']],
 'check':[['lime',ell(120,120,92,92),L],['ink','M78 124L108 154L164 92',22,'line']],
 'mountain':[['skinShade','M16 204L92 74L134 142L160 104L224 204Z',L],['white','M92 74L118 116L104 112L92 126L78 112L66 118Z',7],['lime','M92 72V26',8,'line'],['tongue','M94 24L134 36L94 50Z',7]],
 'group':[['cap',ell(78,96,34,34),L],['cap','M22 200C22 148 48 136 78 136C108 136 134 148 134 200Z',L],['skin',ell(160,84,38,38),L],['skin','M98 204C98 146 128 128 160 128C192 128 222 146 222 204Z',L]],
 'map':[['belly','M24 52L88 30L152 52L216 30V188L152 210L88 188L24 210Z',L],['bellyShade','M88 30L152 52V210L88 188Z'],['ink','M50 150C76 120 96 170 122 140C140 118 150 132 170 104',9,'line'],['tongue','M162 74L188 100M188 74L162 100',12,'line']],
}
json.dump(T,open(HERE+'/../../src/turtle/things.json','w'),separators=(',',':'))
if __name__=='__main__':
    import sys
    from show import png
    from PIL import Image
    n=list(T); c=8; o=Image.new('RGB',(c*190,-(-len(n)//c)*190),'#FFF6E6')
    for i,k in enumerate(n): im=png({'w':240,'h':240,'p':T[k]},170,170); o.paste(im,((i%c)*190+10,(i//c)*190+10),im)
    o.save(sys.argv[1]); print(len(n),o.size)
