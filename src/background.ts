import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { update } from './store.ts';
import { readNotices, sync } from './sync';

const TASK = 'check-for-jobs';
export const EVERY_HOURS = 3;

// Defined at module level: Android can start the app for this task without opening any screen.
if (Platform.OS !== 'web') {
  TaskManager.defineTask(TASK, async () => {
    try {
      console.log('Vacancy Bell: background check started');
      const s = await sync();
      await readNotices(4);
      await update((x) => ({ ...x, autoAt: new Date().toISOString() }));
      console.log(`Vacancy Bell: background check finished, ${Object.values(s.sources).filter((x) => !x.error).length} sites read`);
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch (e) {
      console.log(`Vacancy Bell: background check failed, ${e}`);
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export async function setBackground(on: boolean) {
  if (Platform.OS === 'web') return;
  const has = await TaskManager.isTaskRegisteredAsync(TASK);
  if (on && !has) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: EVERY_HOURS * 60 });
  if (!on && has) await BackgroundTask.unregisterTaskAsync(TASK);
}
