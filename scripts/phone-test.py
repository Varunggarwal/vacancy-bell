"""Uses the app on a test phone (an Android emulator) and fails if it does not work.

It turns alerts on, reads the real sites, opens a job, and sends a test alert. It fills in the details of a made-up
person and expects posts that suit them. It hides some of the checked rules, so that the app has to open those notices
(PDF files) by itself. Then it closes the app, makes it forget a few jobs, lets Android run the background check, and
expects an alert for those jobs. It does this twice: once with the app closed by Android, and once by the user.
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
            seen = list(ET.fromstring(x[x.index('<?xml'):x.rindex('>') + 1]).iter('node'))
        except (ValueError, ET.ParseError):
            time.sleep(1)
            continue
        if not cleared(seen):
            return seen
    return []


def cleared(seen):
    """A slow emulator can stall its own home screen and cover the app with a message about it. This puts it away."""
    about = next((n.get('text') for n in seen if re.search(r"(isn.t responding|keeps stopping)$", n.get('text') or '')), None)
    if not about or 'Vacancy Bell' in about:
        return False
    button = next((n for n in seen if n.get('text') in ('Wait', 'Close app')), None)
    if button is None:
        return False
    x1, y1, x2, y2 = map(int, re.findall(r'-?\d+', button.get('bounds')))
    say(f'      (the test phone said {about!r}, which is not about this app; put away)')
    shell(f'input tap {(x1 + x2) // 2} {(y1 + y2) // 2}')
    time.sleep(2)
    return True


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


def keyboard_top():
    m = re.search(r'type=ime\b[^\n]*?frame=\[\d+,(\d+)\]\[\d+,\d+\][^\n]*visible=true', shell('dumpsys window'))
    return int(m.group(1)) if m else None


def hide_keyboard():
    if keyboard_top():
        shell('input keyevent KEYCODE_BACK')
        time.sleep(1)


def seek(pattern, tries=14):
    """Scrolls down a little at a time until something is on the screen."""
    w, h = screen_size()
    for _ in range(tries):
        hits = find(pattern)
        if hits:
            return hits
        shell(f'input swipe {w // 2} {int(h * .62)} {w // 2} {int(h * .38)} 500')
        time.sleep(1)
    say(f'      (could not find {pattern!r})')
    return []


def pick(pattern, last=False):
    hits = sorted(seek(pattern), key=lambda t: t[1])
    if not hits:
        return False
    x, y, _ = hits[-1 if last else 0]
    shell(f'input tap {x} {y}')
    time.sleep(1.2)
    return True


def under(label, pattern, tries=10):
    """Taps the first match below a heading, scrolling until both are on the screen."""
    w, h = screen_size()
    for _ in range(tries):
        seen = []
        for n in nodes():
            text = n.get('text') or n.get('content-desc') or ''
            x1, y1, x2, y2 = map(int, re.findall(r'-?\d+', n.get('bounds')))
            if x2 > x1 and y2 > y1:
                seen.append(((x1 + x2) // 2, (y1 + y2) // 2, text))
        heads = [y for _, y, t in seen if re.search(label, t)]
        hits = sorted((y, x) for x, y, t in seen if heads and y > heads[-1] and re.search(pattern, t))
        if hits:
            shell(f'input tap {hits[0][1]} {hits[0][0]}')
            time.sleep(1.2)
            return True
        shell(f'input swipe {w // 2} {int(h * .6)} {w // 2} {int(h * .42)} 500')
        time.sleep(1)
    say(f'      (could not find {pattern!r} under {label!r})')
    return False


def fill(pattern, value):
    if not pick(pattern):
        return False
    shell(f'input text {value}')
    time.sleep(.8)
    return True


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
# A stall of this app is still caught, in the log at the end.
shell('settings put global hide_error_dialogs 1')
shell('settings put global auto_time_zone 0')
shell('cmd alarm set-timezone Asia/Kolkata')
say('Phone: Android ' + shell('getprop ro.build.version.release').strip() + ', ' + shell('date').strip())
say(adb('install', '-r', APK, timeout=300).strip())
shell('logcat -G 16M')
shell('logcat -c')
time.sleep(15)

launch()
if not wait('Turn on alerts', 60):
    check(False, 'The app opens on the welcome screen')
    shot('01-did-not-open')
    for l in adb('logcat', '-d', timeout=120).splitlines():
        if re.search(r'ReactNativeJS|AndroidRuntime|FATAL|DEBUG +:|SoLoader|hermes', l):
            say('      ' + l[:400])
    sys.exit(1)
check(True, 'The app opens on the welcome screen')
shot('01-welcome')
tap('^Turn on alerts$')
if tap('^(Allow|While using the app)$', 10):
    say('      allowed notifications')
check(bool(wait('Fill in my details', 30)), 'The For you screen invites the person to fill in their details')
shot('02-for-you')
tap('^Jobs$')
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
    check(bool(wait('^(Vacancy|Type)$', 10)), 'A job opens')
    shot('05-job')
    pick('^Save$')
    check(bool(wait('^Remove from saved$', 10)), 'The job can be saved')
    shot('06-job-saved')
    shell('input keyevent KEYCODE_BACK')
    time.sleep(1)
    check(bool(wait('Open to apply', 10)), 'Back returns to the list')
tap('^Saved$')
if reached:
    check(bool(wait('days left|Closes tomorrow|Last day today|Posted |Opened |Last date is in the notice', 10)), 'The saved job is on the Saved screen')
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
if pick('^officer, scientist$'):
    time.sleep(2)
    shot('10-keyboard')
    keys = keyboard_top()
    field = box('^officer, scientist$')
    say(f'      field {field}, keyboard starts at {keys}')
    check(bool(keys and field and field[3] <= keys), 'The keyboard does not cover the keyword field')
    hide_keyboard()
for i in range(3):
    scroll(2)
    shot(f'11-sites-{i + 1}')

# The details of a made-up person: 25 years old, OBC, B.Tech in civil engineering.
tap('^For you$')
time.sleep(1)
tap('^Fill in my details$')
check(bool(wait('^Your details$', 10)), 'The details form opens')
fill('^Day$', '10')
fill('^Month$', '5')
fill('^Year$', '2001')
shot('12-form')
hide_keyboard()
under('^Gender$', '^Male$')
under('^Category$', '^OBC .non-creamy')
under('^Marital status$', '^Unmarried$')
shot('13-form-about')
under('^Class 10$', '^Passed$')
under('^Class 12$', '^Passed$')
for subject in ('^Physics$', '^Chemistry$', '^Maths$'):
    pick(subject)
fill('^Class 12 marks in per cent$', '78')
hide_keyboard()
shot('14-form-school')
pick('^Add a course$')
pick('^Bachelor.s degree$')
pick('^B\\.E\\. or B\\.Tech$')
pick('^Civil$')
fill('^Month$', '6')
fill('^Year$', '2023')
hide_keyboard()
fill('^Marks in per cent$', '66')
hide_keyboard()
shot('15-form-course')
pick('^Save course$')
check(bool(wait('^B.E. or B.Tech .Civil.$', 10)), 'The course is saved in the form')
pick('^No work experience$')
shot('16-form-work')
tap('^Show my posts$')
check(bool(wait('^You can apply now', 20)), 'The app lists posts this person can apply for')
shot('17-suggestions')
suggested = find('NABARD Assistant Manager|BARC Scientific Officer|Deendayal Port')
check(bool(suggested), 'They are the ones the notices allow')
if suggested:
    x, y, name = suggested[0]
    shell(f'input tap {x} {y}')
    time.sleep(2)
    check(bool(seek('^You can apply')), f'The page of a job says so too ({name[:40]})')
    seek('^Education\\.')
    shot('18-why')
    shell('input keyevent KEYCODE_BACK')
    time.sleep(1.5)
if pick('^Civil Services Examination'):
    check(bool(seek('You can apply|This may suit you')), 'A coming exam opens with its rules')
    shot('19-coming-exam')
    shell('input keyevent KEYCODE_BACK')
    time.sleep(1.5)
check(bool(find('^For you$')), 'Back returns to the suggestions')
tap('^Alerts$')
if seek('^Only vacancies that may suit me$'):
    shot('19-alert-choice')
tap('^For you$')

DB = f'/data/data/{PKG}/databases/RKStorage'
STORE = "select key, value from catalystLocalStorage where key = 'vacancy-bell/v1'"


def pull_state():
    for ext in ('', '-wal', '-shm', '-journal'):
        if os.path.exists('RKStorage' + ext):
            os.remove('RKStorage' + ext)
        if 'No such' not in shell(f'ls {DB}{ext}'):
            adb('pull', DB + ext, 'RKStorage' + ext)
    con = sqlite3.connect('RKStorage')
    key, value = con.execute(STORE).fetchone()
    return con, key, json.loads(value)


def push_state(con):
    """Puts the changed storage back on the phone. The app must be closed."""
    con.commit()
    con.execute('pragma wal_checkpoint(truncate)')
    con.close()
    owner = shell(f'stat -c %u:%g {DB}').strip()
    shell(f'rm -f {DB}-wal {DB}-shm {DB}-journal')
    adb('push', 'RKStorage', DB)
    shell(f'chown {owner} {DB}; chmod 660 {DB}; restorecon {DB}')


def reading_test():
    """Hides the checked rules of notices that are open now. The app must then open those PDF files by itself."""
    shell(f'am force-stop {PKG}')
    time.sleep(1)
    con, key, state = pull_state()
    kept = state.get('profile') or {}
    check(kept.get('dob') == '2001-05-10' and kept.get('category') == 'OBC' and bool(kept.get('education')), 'The details are kept on the phone')
    rules = json.load(open('data/eligibility.json'))
    hidden = re.compile(r'^(upsc-advt|sbi-sco|barc|isro-nesac)')
    rules['rules'] = [r for r in rules['rules'] if not hidden.search(r['id'])]
    rules['updated'] = '2099-01-01'
    con.execute('insert or replace into catalystLocalStorage (key, value) values (?, ?)', ('vacancy-bell/rules', json.dumps(rules)))
    push_state(con)
    shell('logcat -c')
    launch()
    tap('^Jobs$')
    tap('^Check now$')
    end = time.time() + 240
    quiet = 0
    seen = 0
    while time.time() < end and quiet < 6:
        time.sleep(5)
        n = len(app_log('Vacancy Bell: opened'))
        quiet = quiet + 1 if n == seen and n else 0
        seen = n
    for l in app_log('Vacancy Bell: opened'):
        say('      ' + l.split('ReactNativeJS: ')[-1].strip("'"))
    con, _, state = pull_state()
    con.close()
    reads = {k: v for k, v in (state.get('reads') or {}).items() if v.get('posts')}
    json.dump(state.get('reads'), open(f'{OUT}/reads.json', 'w'), indent=1, ensure_ascii=False)
    for k, v in reads.items():
        for p in v['posts'][:4]:
            say(f"      {k[:34]}: {p['name'][:60]} | age {json.dumps(p.get('age'))} | {len((p.get('edu') or {}).get('any', []))} qualifications | last {v.get('last')}")
    if any(not state['sources'].get(x, {}).get('error') for x in ('upsc-advt', 'sbi', 'barc')):
        check(len(reads) >= 2, f'The app opened notices by itself and found posts in {len(reads)} of them')
    tap('^For you$')
    time.sleep(2)
    if seek('^May suit you'):
        shot('20-read-by-the-app')
    # The checked rules come back for the rest of the test.
    shell(f'am force-stop {PKG}')
    time.sleep(1)
    con, _, _ = pull_state()
    con.execute("delete from catalystLocalStorage where key='vacancy-bell/rules'")
    push_state(con)
    launch()


def forget(skip):
    """Removes up to three open jobs from the app's list, so the next check sees them as new. Returns their titles."""
    con, key, state = pull_state()
    today = time.strftime('%Y-%m-%d')
    fine = [j for j in state['jobs'] if j['kind'] == 'vacancy' and (j.get('lastDate') or '9') > today
            and not state['sources'][j['sourceId']].get('error') and j['id'] not in state['saved'] and j['title'] not in skip]
    gone = fine[:3]
    state['jobs'] = [j for j in state['jobs'] if j not in gone]
    con.execute('update catalystLocalStorage set value=? where key=?', (json.dumps(state), key))
    push_state(con)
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
    reading_test()
except Exception as e:  # noqa: BLE001 - reported as a failed step
    check(False, f'The reading test could run ({e!r})')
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
        shot('21-background-alerts')
        alert = next((a for a in shown_alerts() if a[0] != 'Test alert'), None)
        # Android bundles the alerts of one app. A tap on the bundle opens the list; a tap inside it opens a job.
        tap('^Expand$', 8, last=False)
        shot('21-background-alerts-expanded')
        if alert and tap(re.escape(alert[1][:40]), 10):
            time.sleep(6)
            shot('22-opened-from-alert')
            name = re.sub(r'^Last date [^.]*\. ', '', alert[1])
            check(bool(find('^' + re.escape(name[:30]))), 'Tapping an alert opens the job it names')
            shell('input keyevent KEYCODE_BACK')
            time.sleep(1)
            check(bool(wait('^For you$', 10)), 'Back goes from the job to the app')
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
shot('23-last-check')
said = ' '.join(t for _, _, t in find('automatic check'))[:200]
say('      ' + said)
check('Last automatic check' in said, 'The Alerts screen shows when the last automatic check ran')

def update_test():
    """The new version must install over the last release and keep what the person saved in it."""
    rows = 'days left|Closes tomorrow|Last day today|Posted |Opened |Last date is in the notice'
    adb('uninstall', PKG)
    say('      last release: ' + adb('install', 'previous.apk', timeout=300).strip().splitlines()[-1])
    launch()
    tap('^Just show the jobs$', 60)
    wait('Open to apply', 30)
    end = time.time() + 90
    while time.time() < end and not find(rows):
        time.sleep(3)
    hits = find(rows)
    if hits:
        shell(f'input tap {hits[0][0]} {hits[0][1]}')
        time.sleep(2)
        pick('^Save$')
        shell('input keyevent KEYCODE_BACK')
        time.sleep(1)
    out = adb('install', '-r', APK, timeout=300)
    check('Success' in out, 'The new version installs over the last release' + ('' if 'Success' in out else ': ' + out[-300:]))
    launch()
    check(bool(wait('Which of these can you apply for', 60)), 'It keeps the settings and asks for the details')
    shot('24-updated')
    tap('^Saved$')
    if hits:
        check(bool(wait(rows, 10)), 'The job saved in the last release is still there')
    shot('25-updated-saved')


if os.path.exists('previous.apk'):
    try:
        update_test()
    except Exception as e:  # noqa: BLE001 - reported as a failed step
        check(False, f'The update test could run ({e!r})')

logcat = adb('logcat', '-d', timeout=120)
keep = re.compile(r'ReactNative|vacancybell|TaskService|TaskManager|BackgroundTask|WM-|AndroidRuntime|FATAL|expo', re.I)
open(f'{OUT}/logcat.txt', 'w').write('\n'.join(l for l in logcat.splitlines() if keep.search(l))[-400000:])
crash = re.search(rf'FATAL EXCEPTION[\s\S]{{0,400}}{re.escape(PKG)}[\s\S]{{0,1500}}|Fatal signal[^\n]*(?:{re.escape(PKG)}|vacancybell)[\s\S]{{0,1500}}', logcat)
check(not crash, 'No crash' + (': ' + crash.group(0)[:900] if crash else ''))
check(f'ANR in {PKG}' not in logcat, 'The app never froze')
say(f'\n{len(problems)} problems' if problems else '\nEverything worked')
sys.exit(1 if problems else 0)
