import re,sys
pts=[(230,300),(320,190),(410,280),(510,150),(600,280),(670,110),(800,220),(910,40),(880,400)]
edges=[(0,1),(1,2),(2,3),(3,4),(4,5),(5,6),(6,7),(6,8)]
for path in sys.argv[1:]:
    s=open(path,encoding='utf-8').read()
    paths=re.findall(r'<path class="stars__line" pathLength="1" d="[^"]*"/>',s)
    assert len(paths)==8,(path,len(paths))
    for old,(a,b) in zip(paths,edges):
        new=f'<path class="stars__line" pathLength="1" d="M{pts[a][0]} {pts[a][1]}L{pts[b][0]} {pts[b][1]}"/>'
        s=s.replace(old,new,1)
    lis=re.findall(r'<li style="--x:[0-9.]+%;--y:[0-9.]+%">',s)
    assert len(lis)==9,(path,len(lis))
    it=iter(pts)
    s=re.sub(r'<li style="--x:[0-9.]+%;--y:[0-9.]+%">',lambda m:(lambda p:f'<li style="--x:{p[0]/10:g}%;--y:{p[1]/6:.2f}%">')(next(it)),s)
    open(path,'w',encoding='utf-8',newline='').write(s)
    print(path,'ok')
