"""Uses the app on a test phone (an Android emulator) and fails if it does not work.

It turns alerts on, reads the real sites, opens a job, and sends a test alert. Then it closes the app, makes it
forget a few jobs, lets Android run the background check, and expects an alert for those jobs. It does this twice:
once with the app closed by Android, and once with the app closed by the user.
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


def box(pattern):
    for n in nodes():
        if re.search(pattern, n.get('text') or n.get('content-desc') or ''):
            return tuple(map(int, re.findall(r'-?\d+', n.get('bounds'))))
    return None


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
# A slow emulator can stall its own home screen and cover the app with a message about it. A stall of this app is
# still caught, in the log at the end.
shell('settings put global hide_error_dialogs 1')
shell('settings put global auto_time_zone 0')
shell('cmd alarm set-timezone Asia/Kolkata')
say('Phone: Android ' + shell('getprop ro.build.version.release').strip() + ', ' + shell('date').strip())
say(adb('install', '-r', APK, timeout=300).strip())
shell('logcat -G 16M')
shell('logcat -c')
time.sleep(15)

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
    # Cleared, so that only the real alerts are on the screen later.
    shell('cmd statusbar expand-notifications')
    time.sleep(2)
    tap('^Clear all$', 8) or shell('cmd statusbar collapse')
    time.sleep(2)
if tap('^officer, scientist$'):
    time.sleep(2)
    shot('10-keyboard')
    keys = re.search(r'type=ime\b[^\n]*?frame=\[\d+,(\d+)\]\[\d+,\d+\][^\n]*visible=true', shell('dumpsys window'))
    field = box('^officer, scientist$')
    say(f'      field {field}, keyboard starts at {keys and keys.group(1)}')
    check(bool(keys and field and field[3] <= int(keys.group(1))), 'The keyboard does not cover the keyword field')
    shell('input keyevent KEYCODE_BACK')
    time.sleep(1)
for i in range(3):
    scroll(2)
    shot(f'11-sites-{i + 1}')

# The background check, with the app closed.
DB = f'/data/data/{PKG}/databases/RKStorage'
STORE = "select key, value from catalystLocalStorage where key like 'vacancy-bell/%'"


def pull_state():
    for ext in ('', '-wal', '-shm', '-journal'):
        if os.path.exists('RKStorage' + ext):
            os.remove('RKStorage' + ext)
        if 'No such' not in shell(f'ls {DB}{ext}'):
            adb('pull', DB + ext, 'RKStorage' + ext)
    con = sqlite3.connect('RKStorage')
    key, value = con.execute(STORE).fetchone()
    return con, key, json.loads(value)


def forget(skip):
    """Removes up to three open jobs from the app's list, so the next check sees them as new. Returns their titles."""
    con, key, state = pull_state()
    today = time.strftime('%Y-%m-%d')
    fine = [j for j in state['jobs'] if j['kind'] == 'vacancy' and (j.get('lastDate') or '9') > today
            and not state['sources'][j['sourceId']].get('error') and j['id'] not in state['saved'] and j['title'] not in skip]
    gone = fine[:3]
    state['jobs'] = [j for j in state['jobs'] if j not in gone]
    con.execute('update catalystLocalStorage set value=? where key=?', (json.dumps(state), key))
    con.commit()
    con.execute('pragma wal_checkpoint(truncate)')
    con.close()
    owner = shell(f'stat -c %u:%g {DB}').strip()
    shell(f'rm -f {DB}-wal {DB}-shm {DB}-journal')
    adb('push', 'RKStorage', DB)
    shell(f'chown {owner} {DB}; chmod 660 {DB}; restorecon {DB}')
    return [j['title'] for j in gone]


def job_id():
    for l in shell('dumpsys jobscheduler').splitlines():
        m = 'JOB ' in l and PKG in l and re.search(r'u\d+a\d+/(\d+)', l)
        if m:
            return m.group(1)
    return None


def run_job():
    i = job_id()
    if i is not None:
        say('      ' + shell(f'cmd jobscheduler run -f -n androidx.work.systemjobscheduler {PKG} {i}').strip().replace('\n', ' '))
    return i


def app_log(pattern):
    return [l for l in adb('logcat', '-d').splitlines() if re.search(pattern, l)]


def background_check(name, close, again, skip):
    """Closes the app with `close`, runs the scheduled check and expects alerts for the forgotten jobs."""
    shell('input keyevent KEYCODE_HOME')
    time.sleep(3)
    close()
    time.sleep(2)
    check(not shell(f'pidof {PKG}').strip(), f'{name}: the app is fully closed')
    titles = forget(skip)
    if not titles:
        say(f'SKIP  {name}: no job could be read from this location')
        return []
    say('      made the app forget: ' + ' | '.join(t[:60] for t in titles))
    before = set(shown_alerts())
    shell('logcat -c')
    if not check(run_job() is not None, f'{name}: Android has the check scheduled'):
        return titles
    if again:
        # After the user closes an app, Android's scheduler first puts the check back in the queue. Outside a test it
        # is already due and runs at once; here it has to be asked again.
        time.sleep(12)
        run_job()
    began = time.time()
    while time.time() < began + 150 and not app_log('background check (finished|failed)'):
        time.sleep(4)
    say(f'      check over after {time.time() - began:.0f} s: ' + ' '.join(l.split('ReactNativeJS: ')[-1] for l in app_log('Vacancy Bell: background')))
    time.sleep(2)
    got = [a for a in shown_alerts() if a not in before]
    for a in got:
        say(f'      alert: {a[0]} / {a[1][:110]}')
    if not check(len(got) >= len(titles), f'{name}: the background check alerts for the {len(titles)} forgotten jobs'):
        say('\n'.join('      ' + l[6:250] for l in app_log(r'WM-(System|Worker|Force)|BackgroundTask|TaskService|ReactNativeJS|AndroidRuntime')[:80]))
    return titles


def closed_by_android():
    for pid in shell(f'pidof {PKG}').split():
        shell(f'kill -9 {pid}')


def closed_by_user():
    for _ in range(10):
        shell(f'am kill {PKG}')
        time.sleep(1)
        if not shell(f'pidof {PKG}').strip():
            break


try:
    con, _, state = pull_state()
    con.close()
    json.dump(state, open(f'{OUT}/state.json', 'w'), indent=1, ensure_ascii=False)
    for sid, st in sorted(state['sources'].items()):
        n = sum(j['sourceId'] == sid for j in state['jobs'])
        say(f"      {sid}: {'could not be read: ' + st['error'] + ' ' + (st.get('detail') or '') if st.get('error') else f'{n} notices'}")
    used = background_check('Closed by Android', closed_by_android, False, [])
    if used:
        shell('cmd statusbar expand-notifications')
        time.sleep(2)
        shot('12-background-alerts')
        alert = next((a for a in shown_alerts() if a[0] != 'Test alert'), None)
        # Android bundles the alerts of one app. A tap on the bundle opens the list; a tap inside it opens a job.
        tap('^Expand$', 8, last=False)
        shot('12-background-alerts-expanded')
        if alert and tap(re.escape(alert[1][:40]), 10):
            time.sleep(6)
            shot('13-opened-from-alert')
            check(bool(wait('Open official notice', 20)), 'Tapping an alert opens that job')
            check(bool(find('^' + re.escape(alert[1][:30]))), 'It is the job named in the alert')
            shell('input keyevent KEYCODE_BACK')
            time.sleep(1)
            check(bool(wait('Open to apply', 10)), 'Back goes from the job to the list')
        else:
            check(False, 'An alert can be tapped')
    background_check('Closed by the user', closed_by_user, True, used)
except Exception as e:  # noqa: BLE001 - reported as a failed step
    check(False, f'The background test could run ({e!r})')
launch()
shell('input keyevent KEYCODE_BACK')
time.sleep(1)
launch()
tap('^Alerts$')
time.sleep(1)
shot('14-last-check')
said = ' '.join(t for _, _, t in find('automatic check'))[:200]
say('      ' + said)
check('Last automatic check' in said, 'The Alerts screen shows when the last automatic check ran')

logcat = adb('logcat', '-d', timeout=120)
keep = re.compile(r'ReactNative|vacancybell|TaskService|TaskManager|BackgroundTask|WM-|AndroidRuntime|FATAL|expo', re.I)
open(f'{OUT}/logcat.txt', 'w').write('\n'.join(l for l in logcat.splitlines() if keep.search(l))[-400000:])
crash = re.search(rf'FATAL EXCEPTION[\s\S]{{0,400}}{re.escape(PKG)}[\s\S]{{0,1500}}|Fatal signal[^\n]*(?:{re.escape(PKG)}|vacancybell)[\s\S]{{0,1500}}', logcat)
check(not crash, 'No crash' + (': ' + crash.group(0)[:900] if crash else ''))
check(f'ANR in {PKG}' not in logcat, 'The app never froze')
say(f'\n{len(problems)} problems' if problems else '\nEverything worked')
sys.exit(1 if problems else 0)
