"""Restore the 2026-12-23 PipeHangers backup in a new folder. No hosting or database connections."""
from pathlib import Path, PurePosixPath
import argparse,base64,collections,hashlib,io,json,os,shutil,sqlite3,subprocess as sp,sys,tarfile,tempfile,zipfile
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.exceptions import InvalidTag
HERE=Path(__file__).resolve().parent
def check(test,why):
    if not test:raise ValueError(why)
def sha(b):return hashlib.sha256(b).hexdigest()
def gitid(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def safe(p):
    n=PurePosixPath(p)
    check(not n.is_absolute() and '..' not in n.parts and ':' not in p and '\\' not in p and p==n.as_posix(),'Unsafe archive path')
    return p
def write(p,b):
    p.parent.mkdir(parents=True,exist_ok=True)
    with p.open('xb') as f:f.write(b)
def unseal(key,folder,vol,tmp):
    cipher=AESGCM(key)
    def unpack(name,v):return cipher.decrypt(v[:12],v[12:],name.encode('ascii'))
    index=vol+'.index'
    table=json.loads(unpack(index,(folder/index).read_bytes()))
    dst=tmp/(vol+'.zip')
    h=hashlib.sha256()
    with dst.open('xb') as z:
        for i,(fn,d,g,n) in enumerate(table['parts'],1):
            check(fn==vol+'-'+str(i).zfill(4)+'.phsb','Part order')
            v=(folder/fn).read_bytes()
            check(len(v)==n and digestok(v,d,g),'Corrupt part '+fn)
            b=unpack(fn,v);h.update(b);z.write(b)
    check(h.hexdigest()==table['sha256'],'Archive mismatch')
    return dst
def digestok(b,d,g):return sha(b)==d and gitid(b)==g
def extract(zpath,root):
    with zipfile.ZipFile(zpath) as z:
        checks=json.loads(z.read('CHECKS.json'))
        check(len(checks)+1==len(z.namelist()),'Archive inventory count')
        for f,(digest,size) in checks.items():
            v=z.read(f)
            check(len(v)==size and sha(v)==digest,'File integrity error '+f)
            write(root/safe(f),v)
    return checks
def read_objects(repo,oids):
    p=sp.Popen(['git','-C',str(repo),'cat-file','--batch'],stdin=sp.PIPE,stdout=sp.PIPE)
    try:
        for oid in sorted(oids):
            p.stdin.write((oid+'\n').encode());p.stdin.flush()
            hdr=p.stdout.readline().decode().split()
            check(hdr[:2]==[oid,'blob'],'Missing Git object. Use a complete clone or supply --offline-base.')
            b=p.stdout.read(int(hdr[2]))
            check(p.stdout.read(1)==b'\n','Git read error')
            yield oid,b
    finally:
        p.stdin.close();p.stdout.close();p.wait()
def app(root,cache,repo,offline):
    control=cache/'Recovery'
    filemap=json.loads((control/'main-files.json').read_bytes())
    modes=json.loads((control/'source-modes.json').read_bytes())
    want=collections.defaultdict(list)
    for f,(key,checksum,n) in filemap['files'].items():want[key].append((f,checksum,n))
    def recover(k,b):
        check(k==gitid(b),'Git object content mismatch')
        digest=sha(b)
        for path,h,n in want.pop(k):
            check(n==len(b) and h==digest,'Source or application mismatch')
            write(root/safe(path),b)
            if path.startswith('Source/PipeHangers/') and modes[path[19:]]=='100755':(root/path).chmod(0o755)
    if offline:
        with zipfile.ZipFile(offline) as z:
            for k in filemap['shared']:recover(k,z.read(k))
    else:
        for k,b in read_objects(repo,filemap['shared']):recover(k,b)
    for k in list(want):recover(k,(control/'objects'/safe(k)).read_bytes())
    check(len(want)==0,'Missing application files')
    for sub in ['Pilot','Records','Unpublished-workspace']:
        if (cache/sub).exists():shutil.copytree(cache/sub,root/sub)
    for path in control.iterdir():
        if path.is_file():write(root/'Recovery'/path.name,path.read_bytes())
    projects=json.loads((control/'projects.json').read_bytes())
    with zipfile.ZipFile(next((root/'Pilot').glob('*Owner.zip'))) as z:
        m=json.loads(z.read('Release-manifest.json'))
        check(m['id']=='PHS-INT-1.1-R04','Wrong release')
        for f,digest in m['sha256'].items():check(sha(z.read(f))==digest,'Frozen owner mismatch')
        counts={}
        for i,(title,c) in enumerate(zip(['SupportIQ','QualityIQ','Docs'],m['components'],strict=True)):
            check(projects[i]['commit']==c['commit'],'Git revision mismatch')
            with zipfile.ZipFile(io.BytesIO(z.read('Source/'+title+'-source.zip'))) as src:
                check(len(src.namelist())==c['source_count'],'Frozen source count')
                for name in src.namelist():
                    write(root/'Source'/title/safe(name),src.read(name))
                    if (src.getinfo(name).external_attr>>16)&0o111:(root/'Source'/title/name).chmod(0o755)
            vals={r[66:]:r[:64] for r in z.read('Verification/'+title+'-deployment.sha256').decode().splitlines()}
            package=z.read('Deployment/'+title+'-site-v'+str(c['site_version'])+'.tar.gz')
            check(sha(package)==c['upload_sha256'],'Original upload mismatch')
            with tarfile.open(fileobj=io.BytesIO(package),mode='r:gz') as tar:
                for item in tar:
                    if item.isdir():continue
                    check(item.isfile(),'Invalid restore archive')
                    b=tar.extractfile(item).read()
                    check(sha(b)==vals.pop(item.name),'Deployment validation failed')
                    write(root/'Deployed'/title/safe(item.name),b)
            check(not vals,'Missing deployment files')
    for name,s,d in [('PipeHangers',2806,810),('SupportIQ',274,47),('QualityIQ',146,85),('Docs',203,203)]:
        counts[name]={}
        for kind,num in [('Source',s),('Deployed',d)]:
            cnt=sum(p.is_file() for p in (root/kind/name).rglob('*'))
            check(cnt==num,name+' '+kind+' count');counts[name][kind]=cnt
        print(name,s,'source files and',d,'deployment files verified.',flush=True)
    return counts
def storage(root):
    db=root/'Database'
    base=root/'Source'/'PipeHangers'/'public'
    tours=json.loads((db/'factory-map.json').read_bytes())
    for item in tours:
        dest=root/'Storage'/'PipeHangers'/safe(item['key'])
        digest=hashlib.sha256();dest.parent.mkdir(exist_ok=True,parents=True)
        with dest.open('xb') as f:
            for path,(pos,length) in sorted(item['files'].items(),key=lambda p:p[1][0]):
                check(path.startswith('/360tour/') and pos==f.tell(),'Invalid factory media order')
                b=(base/safe(path[1:])).read_bytes()
                check(len(b)==length,'Invalid tour fragment')
                digest.update(b);f.write(b)
        check(item['key']=='factory/'+digest.hexdigest() and dest.stat().st_size==item['bytes'],'Incorrect factory reconstruction')
    refs=json.loads((db/'workbooks.json').read_bytes())
    for item in refs:
        check(item['app'] in ['SupportIQ','PipeHangers'],'Invalid storage target')
        b=(db/'Objects'/safe(item['digest'])).read_bytes()
        check(sha(b)==item['digest'],'Invalid workbook')
        dest=root/'Storage'/item['app']/safe(item['key'])
        if dest.exists():check(dest.read_bytes()==b,'Duplicate conflict')
        else:write(dest,b)
    print(len(tours),'factory objects and',len(refs),'workbook references verified.')
def databases(root):
    meta=json.loads((root/'Database'/'Coverage.json').read_bytes())
    for name,info in meta['sites'].items():
        p=root/'Database'/(name+'.sqlite')
        db=sqlite3.connect(p.resolve().as_uri()+'?mode=ro',uri=True)
        try:
            check(db.execute('pragma integrity_check').fetchall()==[('ok',)],'Database integrity failure')
            check(not db.execute('pragma foreign_key_check').fetchall(),'Foreign key inconsistency')
            check(info['sha256']==sha(p.read_bytes()),'Database file changed')
            for tbl,n in info['saved'].items():
                check(tbl.replace('_','').isalnum(),'Invalid table name')
                check(db.execute('SELECT count(*) FROM "'+tbl+'"').fetchone()[0]==n,'Row count mismatch')
        finally:db.close()
        print(name,sum(info['saved'].values()),'database rows verified.',flush=True)
    return meta
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--key',type=Path,required=True,help='Path to the separately stored recovery key file')
    parser.add_argument('--destination',type=Path,required=True,help='New private folder')
    parser.add_argument('--repo',type=Path,default=HERE,help='Full local Git clone (default is this script location)')
    parser.add_argument('--offline-base',type=Path,help='Optional folder with encrypted base.index instead of a Git clone')
    parser.add_argument('--applications-only',action='store_true',help='Restore code and documents without the databases')
    args=parser.parse_args()
    key=base64.b64decode(args.key.read_text(encoding='utf-8-sig').splitlines()[1],validate=True)
    check(len(key)==32,'Invalid key')
    to=args.destination.resolve()
    check(not to.exists(),'Choose a new destination. Existing paths are never overwritten.')
    to.parent.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory(prefix='phs-',dir=to.parent) as temp:
        temp=Path(temp)
        extract(unseal(key,HERE,'applications',temp),temp/'app')
        offline=unseal(key,args.offline_base,'base',temp) if args.offline_base else None
        if not args.applications_only:
            data=unseal(key,HERE,'data',temp)
        to.mkdir()
        totals=app(to,temp/'app',args.repo,offline)
        additional=extract(unseal(key,HERE,'records',temp),to)
        totals['AdditionalRecords']=len(additional)
        print(len(additional),'additional project records verified.',flush=True)
        if not args.applications_only:
            extract(data,to)
            totals['Data']=databases(to)
            storage(to)
        write(to/'RECOVERY-VERIFIED.json',json.dumps(totals,indent=2).encode())
    print('Local recovery complete. Review the coverage and configuration notes before using this copy.')
if __name__=='__main__':
    try:main()
    except InvalidTag:sys.exit('Integrity check failed. The key is incorrect or a backup file has changed.')
    except Exception as exc:sys.exit('Recovery stopped: '+str(exc))
