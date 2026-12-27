"""Uses the app on a test phone (an Android emulator) and fails if it does not work.

It turns alerts on, reads the real sites, opens a job, and sends a test alert. Then it closes the app, makes it
forget a few jobs, lets Android run the background check, and expects an alert for those jobs.
"""
import json, os, re, sqlite3, subprocess, sys, time
import xml.etree.ElementTree as ET

PKG = 'com.varunaggarwal.vacancybell'
APK = sys.argv[1]
OUT = 'phone-test'
os.makedirs(OUT, exist_ok=True)
log = open(f'{OUT}/steps.txt', 'w')
problems = []


def say(text):
    print(text, flush=True)
    log.write(text + '\n')
    log.flush()


def check(ok, text):
    say(('PASS  ' if ok else 'FAIL  ') + text)
    if not ok:
        problems.append(text)
    return ok


def adb(*args, raw=False, timeout=90):
    try:
        r = subprocess.run(['adb', *args], capture_output=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        return b'' if raw else ''
    return r.stdout if raw else (r.stdout + r.stderr).decode('utf-8', 'replace')


def shell(cmd, **k):
    return adb('shell', cmd, **k)


def shot(name):
    with open(f'{OUT}/{name}.png', 'wb') as f:
        f.write(adb('exec-out', 'screencap', '-p', raw=True))


def nodes():
    for _ in range(6):
        shell('uiautomator dump /sdcard/ui.xml')
        x = adb('exec-out', 'cat', '/sdcard/ui.xml')
        try:
            return list(ET.fromstring(x[x.index('<?xml'):x.rindex('>') + 1]).iter('node'))
        except (ValueError, ET.ParseError):
            time.sleep(1)
    return []


def find(pattern):
    hits = []
    for n in nodes():
        text = n.get('text') or n.get('content-desc') or ''
        if re.search(pattern, text):
            x1, y1, x2, y2 = map(int, re.findall(r'-?\d+', n.get('bounds')))
            if x2 > x1 and y2 > y1:
                hits.append(((x1 + x2) // 2, (y1 + y2) // 2, text))
    return hits


def wait(pattern, secs=30):
    end = time.time() + secs
    while time.time() < end:
        hits = find(pattern)
        if hits:
            return hits
        time.sleep(1)
    return []


def tap(pattern, secs=20, last=True):
    hits = wait(pattern, secs)
    if not hits:
        say(f'      (nothing to tap for {pattern!r})')
        return False
    x, y, _ = hits[-1 if last else 0]
    shell(f'input tap {x} {y}')
    time.sleep(1.5)
    return True


def screen_size():
    w, h = map(int, re.findall(r'(\d+)x(\d+)', shell('wm size'))[-1])
    return w, h


def scroll(times=1):
    w, h = screen_size()
    for _ in range(times):
        shell(f'input swipe {w // 2} {int(h * .75)} {w // 2} {int(h * .3)} 500')
        time.sleep(1)


def shown_alerts():
    d = shell('dumpsys notification --noredact')
    out = []
    for part in d.split('NotificationRecord(')[1:]:
        if f'pkg={PKG}' in part[:400]:
            title = re.search(r'android\.title=\w+ \((.*?)\)\n', part)
            text = re.search(r'android\.text=\w+ \((.*?)\)\n', part)
            if title:
                out.append((title.group(1), text.group(1) if text else ''))
    return list(dict.fromkeys(out))


def launch():
    shell(f'am start -W -n {PKG}/.MainActivity')
    time.sleep(3)


adb('root')
time.sleep(3)
adb('wait-for-device')
shell('cmd alarm set-timezone Asia/Kolkata')
say('Phone: Android ' + shell('getprop ro.build.version.release').strip() + ', ' + shell('date').strip())
say(adb('install', '-r', APK, timeout=300).strip())
shell('logcat -c')

launch()
check(bool(wait('Turn on alerts', 60)), 'The app opens on the welcome screen')
shot('01-welcome')
tap('^Turn on alerts$')
if tap('^(Allow|While using the app)$', 10):
    say('      allowed notifications')
check(bool(wait('Open to apply', 30)), 'The jobs list opens')
shot('02-checking')
time.sleep(3)
end = time.time() + 90
while time.time() < end:
    now = [n.get('text') for n in nodes()]
    # The screen cannot be read while the loading circle turns, so an empty answer also means "still busy".
    if now and 'Checking official sites' not in now:
        break
    time.sleep(2)
shot('03-jobs')
done = find('^(Checked |Not checked yet|Checking official)')
rows = [t for _, _, t in find('days left|Closes tomorrow|Last day today|Posted |Opened |Last date is in the notice')]
reached = bool(rows)
say(f'      status: {[t for _, _, t in done][:1]}, job rows on the first screen: {len(rows)}')
if tap('^All notices$'):
    shot('04-all-notices')
    tap('^Open to apply$')
if reached:
    x, y, _ = find('days left|Closes tomorrow|Last day today|Posted |Opened |Last date is in the notice')[0]
    shell(f'input tap {x} {y}')
    time.sleep(2)
    check(bool(wait('Open official notice', 10)), 'A job opens')
    shot('05-job')
    tap('^Save$')
    scroll()
    shot('06-job-saved')
    shell('input keyevent KEYCODE_BACK')
    time.sleep(1)
    check(bool(wait('Open to apply', 10)), 'Back returns to the list')
tap('^Saved$')
shot('07-saved')
tap('^Alerts$')
time.sleep(1)
shot('08-alerts')
if tap('^Send a test alert$'):
    time.sleep(3)
    check(any(t == 'Test alert' for t, _ in shown_alerts()), 'A test alert is shown')
    shot('09-test-alert')
if tap('^officer, scientist$'):
    time.sleep(2)
    shot('10-keyboard')
    check(bool(find('^officer, scientist$')), 'The keyboard does not cover the keyword field')
    shell('input keyevent KEYCODE_BACK')
    time.sleep(1)
for i in range(3):
    scroll(2)
    shot(f'11-sites-{i + 1}')

# The background check, with the app closed.
shell('input keyevent KEYCODE_HOME')
time.sleep(3)
for _ in range(10):
    shell(f'am kill {PKG}')
    time.sleep(1)
    if not shell(f'pidof {PKG}').strip():
        break
check(not shell(f'pidof {PKG}').strip(), 'The app is fully closed')

db_dir = f'/data/data/{PKG}/databases'
adb('pull', f'{db_dir}/RKStorage', 'RKStorage')
for ext in ('-wal', '-journal', '-shm'):
    if os.path.exists('RKStorage' + ext):
        os.remove('RKStorage' + ext)
    if 'No such' not in shell(f'ls {db_dir}/RKStorage{ext}'):
        adb('pull', f'{db_dir}/RKStorage{ext}', f'RKStorage{ext}')
forgotten = []
try:
    con = sqlite3.connect('RKStorage')
    key, value = con.execute("select key, value from catalystLocalStorage where key like 'vacancy-bell/%'").fetchone()
    state = json.loads(value)
    json.dump(state, open(f'{OUT}/state.json', 'w'), indent=1, ensure_ascii=False)
    for sid, st in sorted(state['sources'].items()):
        n = sum(j['sourceId'] == sid for j in state['jobs'])
        say(f"      {sid}: {'could not be read: ' + st['error'] + ' ' + (st.get('detail') or '') if st.get('error') else f'{n} notices'}")
    today = time.strftime('%Y-%m-%d')
    fine = [j for j in state['jobs'] if j['kind'] == 'vacancy' and (j.get('lastDate') or '9') > today and not state['sources'][j['sourceId']].get('error')]
    forgotten = [j for j in fine if j['id'] not in state['saved']][:3]
    ids = {j['id'] for j in forgotten}
    state['jobs'] = [j for j in state['jobs'] if j['id'] not in ids]
    con.execute('update catalystLocalStorage set value=? where key=?', (json.dumps(state), key))
    con.commit()
    con.execute('pragma wal_checkpoint(truncate)')
    con.close()
    owner = shell(f'stat -c %u:%g {db_dir}/RKStorage').strip()
    shell(f'rm -f {db_dir}/RKStorage-wal {db_dir}/RKStorage-shm {db_dir}/RKStorage-journal')
    adb('push', 'RKStorage', f'{db_dir}/RKStorage')
    shell(f'chown {owner} {db_dir}/RKStorage; chmod 660 {db_dir}/RKStorage; restorecon {db_dir}/RKStorage')
    say('      made the app forget: ' + ' | '.join(j['title'][:60] for j in forgotten))
except Exception as e:  # noqa: BLE001 - reported as a failed step
    check(False, f'The stored list could be edited for the test ({e!r})')

jobs = shell('dumpsys jobscheduler')
open(f'{OUT}/jobscheduler.txt', 'w').write('\n'.join(l for l in jobs.splitlines() if PKG in l or 'systemjobscheduler' in l))
ids = sorted({m.group(1) for l in jobs.splitlines() if 'JOB ' in l and PKG in l for m in [re.search(r'u\d+a\d+/(\d+)', l)] if m})
check(bool(ids), f'Android has the background check scheduled (job {", ".join(ids) or "none"})')
for i in ids:
    say('      ' + shell(f'cmd jobscheduler run -f -n androidx.work.systemjobscheduler {PKG} {i}').strip().replace('\n', ' '))
if ids and forgotten:
    began = time.time()
    got = []
    while time.time() < began + 240 and not got:
        time.sleep(4)
        got = [a for a in shown_alerts() if a[0] != 'Test alert']
    say(f'      waited {time.time() - began:.0f} s')
    while time.time() < began + 240 and 'background check finished' not in adb('logcat', '-d', '-s', 'ReactNativeJS'):
        time.sleep(4)
    say(f'      background check over after {time.time() - began:.0f} s')
    got = [a for a in shown_alerts() if a[0] != 'Test alert']
    for a in got:
        say(f'      alert: {a[0]} / {a[1][:110]}')
    check(bool(got), 'With the app closed, the background check finds the forgotten jobs and alerts')
    shell('cmd statusbar expand-notifications')
    time.sleep(2)
    shot('12-background-alerts')
    if got and tap(re.escape(got[0][0][:30]), 10):
        time.sleep(6)
        shot('13-opened-from-alert')
        check(bool(wait('Open official notice', 20)), 'Tapping an alert opens that job')
    else:
        shell('cmd statusbar collapse')
elif not forgotten:
    say('SKIP  No job could be read from this location, so the background alert was not tested')
launch()
shell('input keyevent KEYCODE_BACK')
time.sleep(1)
launch()
tap('^Alerts$')
time.sleep(1)
shot('14-last-check')
say('      ' + ' '.join(t for _, _, t in find('automatic check'))[:200])

logcat = adb('logcat', '-d', timeout=120)
keep = re.compile(r'ReactNative|vacancybell|TaskService|TaskManager|BackgroundTask|WM-|AndroidRuntime|FATAL|expo', re.I)
open(f'{OUT}/logcat.txt', 'w').write('\n'.join(l for l in logcat.splitlines() if keep.search(l))[-400000:])
crash = re.search(rf'FATAL EXCEPTION[\s\S]{{0,400}}{re.escape(PKG)}[\s\S]{{0,1500}}', logcat)
check(not crash, 'No crash' + (': ' + crash.group(0)[:900] if crash else ''))
if problems:
    say('\nLog around the background check')
    lines = open(f'{OUT}/logcat.txt').read().splitlines()
    start = next((i for i, l in enumerate(lines) if 'doWork' in l or 'WM-' in l and 'systemjob' in l.lower()), 0)
    say('\n'.join(l[:260] for l in lines[start:start + 260]))
say(f'\n{len(problems)} problems' if problems else '\nEverything worked')
sys.exit(1 if problems else 0)
