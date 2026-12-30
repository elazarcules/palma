# Independent reference: walks one day at a time with Fractions. Shares no code with the engine.
import json,random,sys,calendar
from fractions import Fraction as F
from datetime import date,timedelta as T
D=date.fromisoformat;N=date(2025,1,1)
def am(d,n):
    y,m=divmod(d.year*12+d.month-1+n,12);m+=1
    return date(y,m,min(d.day,calendar.monthrange(y,m)[1]))
def hu(x): return (2*x.numerator+x.denominator)//(2*x.denominator)
def rate(rs,d):
    for r in rs:
        if D(r['from'])<=d<=D(r['to']): return F(r['value'])
    raise KeyError(d)
def run(i):
    s,due,end=D(i['interestFrom']),D(i['dueDate']),D(i['until']);P=i['principal'];sep=0
    if s<N:
        o=i['opening']
        if due>=N or o['joinsPrincipal']: P+=o['oldLawAmount']
        else: sep=o['oldLawAmount']
        s=N
    lf=max(due,N);fees={};k=1
    while i['lateFees'] and am(lf,3*k)<=end: fees[am(lf,3*k)]=1;k+=1
    joins=set();k=1
    if s<lf:
        while am(s,12*k)<lf: joins.add(am(s,12*k));k+=1
        joins.add(lf)
    k=1
    while am(lf,12*k)<=end: joins.add(am(lf,12*k));k+=1
    pay={}
    for p in i.get('payments',[]): pay.setdefault(p['date'],[]).append(p)
    run_=F(0);I=0;L=0;base=P;over=0;d=s
    while True:
        if d in fees:
            b=min(base,P) if i.get('lateFeeBase')=='after-payments' else (base if P>0 else 0)
            L+=hu(F(b)*rate(i['lateFeeRates'],d-T(1))/400)
        if d in joins and d<=end: I+=hu(run_);run_=F(0);P+=I;I=0;base=P
        for p in pay.get(d.isoformat(),[]):
            I+=hu(run_);run_=F(0);tot=P+I+sep+L;use=min(tot,p['amount']);over+=p['amount']-use;a=i['allocation'];left=use;tl=0
            if a['kind']!='order' and tot: tl=min(L,hu(F(use*L,tot)));left-=tl
            got={}
            for c in a['order']:
                cap={'principal':P,'interest':I+sep,'lateFees':L}[c];got[c]=min(left,cap);left-=got[c]
            tl+=got.get('lateFees',0)+left
            L-=tl;P-=got.get('principal',0);x=got.get('interest',0);y=min(x,sep);sep-=y;I-=x-y
        if d==end: break
        run_+=F(P)*rate(i['shekelRates'],d)/36500
        d+=T(1)
    I+=hu(run_)
    return {'principal':P,'interest':I,'oldLawInterest':sep,'lateFees':L,'total':P+I+sep+L,'overpaid':over}
def q(n,seed,lo=1,hi=9):
    r=random.Random(seed);o=[];d=N
    for _ in range(n):
        e=am(d,3)-T(1);o.append({'from':d.isoformat(),'to':e.isoformat(),'value':f'{r.uniform(lo,hi):.2f}','state':'published'});d=e+T(1)
    return o
if __name__=='__main__':
    r=random.Random(11);out=[]
    for n in range(2500):
        S,Lr=q(48,n),q(48,n+9999,2,6)
        old=r.random()<.3;s=(N-T(r.randint(1,900))) if old else N+T(r.randint(0,900))
        due=s+T(r.choice([0,30,r.randint(0,1500)]));beg=max(s,N);end=beg+T(r.randint(0,2200))
        i={'principal':r.randint(1,10**r.randint(3,11)),'interestFrom':s.isoformat(),'dueDate':due.isoformat(),'until':end.isoformat(),'lateFees':r.random()<.8,'shekelRates':S,'lateFeeRates':Lr}
        if old: i['opening']={'oldLawAmount':r.randint(0,i['principal']),'joinsPrincipal':True if due>=N else r.random()<.5}
        if r.random()<.7:
            i['payments']=[{'id':f'p{k}','date':(beg+T(r.randint(0,(end-beg).days))).isoformat(),'amount':r.randint(1,max(1,int(i['principal']*r.choice([.1,.5,1.4]))))} for k in range(r.randint(1,6))]
            i['payments'].sort(key=lambda p:p['date'])
            if r.random()<.5: o=['lateFees','interest','principal'];r.shuffle(o);i['allocation']={'kind':'order','order':o}
            else: o=['interest','principal'];r.shuffle(o);i['allocation']={'kind':'late-fees-pro-rata','order':o}
            i['lateFeeBase']=r.choice(['last-capitalization','after-payments'])
        out.append([i,run(i)])
    json.dump(out,open(sys.argv[1],'w'))
