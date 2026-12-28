import subprocess, sys, time, re, base64, io
import xml.etree.ElementTree as ET
from PIL import Image
APK, ROUNDS = sys.argv[1], int(sys.argv[2])
PKG = 'com.varunaggarwal.vacancybell'
def adb(*a, raw=False, timeout=120):
    try: r = subprocess.run(['adb', *a], capture_output=True, timeout=timeout)
    except subprocess.TimeoutExpired: return b'' if raw else ''
    return r.stdout if raw else (r.stdout + r.stderr).decode('utf-8', 'replace')
def shell(c, **k): return adb('shell', c, **k)
def texts():
    out = shell('uiautomator dump /sdcard/ui.xml')
    xml = adb('exec-out', 'cat', '/sdcard/ui.xml', raw=True)
    shell('rm -f /sdcard/ui.xml')
    try: return out.strip()[-80:], [(n.get('text') or n.get('content-desc')) for n in ET.fromstring(xml).iter('node') if n.get('text') or n.get('content-desc')]
    except ET.ParseError: return out.strip()[-80:], None
def show(name):
    im = Image.open(io.BytesIO(adb('exec-out', 'screencap', '-p', raw=True))).convert('RGB'); im.thumbnail((360, 800))
    b = io.BytesIO(); im.save(b, 'JPEG', quality=50)
    print(f'IMG {name} {base64.b64encode(b.getvalue()).decode()}', flush=True)
adb('root'); time.sleep(3); adb('wait-for-device')
shell('settings put global hide_error_dialogs 1'); shell('logcat -G 16M')
bad = 0
for i in range(ROUNDS):
    adb('uninstall', PKG); out = adb('install', '-r', APK, timeout=300).strip()[-40:]
    if i == 0: time.sleep(15)
    shell('logcat -c'); t = time.time()
    shell(f'am start -W -n {PKG}/.MainActivity')
    ok = False
    while time.time() - t < 45:
        dump, seen = texts()
        if seen and any('Turn on alerts' in x for x in seen): ok = True; break
        time.sleep(1)
    print(f'round {i + 1}: {"opened" if ok else "BLANK"} after {time.time() - t:.0f} s ({out.splitlines()[-1] if out else ""})', flush=True)
    if ok: continue
    bad += 1
    if bad > 3: continue
    print('   texts', dump, seen); print('   focus', re.findall(r'm(?:CurrentFocus|FocusedApp)[^\n]*', shell('dumpsys window'))[:3])
    show(f'blank{i + 1}')
    pid = shell(f'pidof {PKG}').strip()
    print('   pid', pid)
    print('\n'.join('   L ' + l[:300] for l in shell(f'logcat -d --pid={pid}').splitlines()[-140:]))
    bt = shell(f'debuggerd -b {pid}', timeout=60)
    keep = []
    for part in re.split(r'\n(?=")', bt):
        if re.match(r'"(?:mqt|main|AsyncTask|pool|DefaultDisp|arch_disk|expo|hermes|com\.varun|unggarwal|v_js)', part) or 'sqlite' in part.lower(): keep.append('\n'.join(part.splitlines()[:26]))
    print('   B ' + '\n   B '.join('\n'.join(keep).splitlines()[:260]))
    shell('input keyevent KEYCODE_HOME'); time.sleep(2); shell(f'am start -W -n {PKG}/.MainActivity'); time.sleep(6)
    print('   after coming back:', texts()[1]); shell(f'am force-stop {PKG}'); time.sleep(1); shell(f'am start -W -n {PKG}/.MainActivity'); time.sleep(8)
    print('   after a restart:', texts()[1], flush=True)
print(f'{bad} of {ROUNDS} starts stayed blank')
