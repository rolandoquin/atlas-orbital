import empresas as e, re, json
from collections import defaultdict
DROP_G={'Exxon Mobil Holdings','JPMorgan Chase','Industrial & Commercial Bank of China','Banco Santander','UPS','Banco Bilbao Vizcaya Argentaria','Lenovo Group','International Business Machines','Assicurazioni Generali','PDD Holdings','Contemporary Amperex Technology (CATL)','Enterprise Products Partners','Lufthansa Group','AIA','CK Hutchison Holdings','Jardine Matheson','CRH','Christian Dior','Energy Transfer','Fomento Económico Mexicano','QNB Group','New China Life Insurance','DHL Group','PowerChina','XMXYG','Bunge Global','Plains GP Holdings'}
DROP_F={'China Mobile','CNOOC','Geely Automobile Holdings','Lloyds Banking Group','ING Group','Cosco Shipping','Guangzhou Automobile Group','Olam Group','PetroChina','China Unicom','China Telecom','HBIS','Hengli Petrochemical','Rongsheng Petrochemical','Hengyi Petrochemical ','Hengyi Petrochemical','Jiangsu Eastern Shenghong','Tongwei','New Hope Liuhe','Bullish','Huadian Power International','Datang International Power','Shandong Hi-Speed Road & Bridge Group','Baoshan Iron & Steel','China Resources Land','China Resources Pharmaceutical Group','China Resources Power'}
def lista():
    T,N=e.reune(); R=[]
    for t in T:
        if t['f']=='G' and t['o'] in DROP_G: continue
        if t['f']=='F' and t['o'].strip() in {x.strip() for x in DROP_F}: continue
        R.append(t)
    return sorted(R,key=lambda t:-t['v'])
if __name__=='__main__':
    R=lista(); print(len(R)); print('; '.join(f"{t['n']}[{t['p']}]" for t in R[:560]))
