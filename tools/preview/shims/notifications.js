import { notify } from './phone';

export const AndroidImportance = { HIGH: 4, DEFAULT: 3, LOW: 2, MIN: 1 };
export const AndroidNotificationPriority = { HIGH: 'high' };
export const SchedulableTriggerInputTypes = { TIME_INTERVAL: 'timeInterval', DATE: 'date', WEEKLY: 'weekly' };
export const DEFAULT_ACTION_IDENTIFIER = 'default';
const sub = { remove() {} };
export const setNotificationHandler = () => {};
export const setNotificationChannelAsync = async () => null;
// notif=0: off. asked=no: someone says no to Android's question; asked=never: Android no longer shows it.
export const getPermissionsAsync = async () => ({ granted: notify.on(), canAskAgain: notify.answer !== 'never' });
export const requestPermissionsAsync = async () => { if (notify.answer === 'yes') notify.allow(); return getPermissionsAsync(); };
export const scheduleNotificationAsync = async ({ identifier = 'id', content, trigger }) => { if (!trigger?.type && notify.on()) window.phone.messages[identifier] = content.title; return identifier; };
export const cancelScheduledNotificationAsync = async () => {};
export const setNotificationCategoryAsync = async () => null;
export const getAllScheduledNotificationsAsync = async () => [];
export const getLastNotificationResponseAsync = async () => null;
export const addNotificationResponseReceivedListener = () => sub;
export const dismissNotificationAsync = async (id) => { delete window.phone.messages[id]; };
export const cancelAllScheduledNotificationsAsync = async () => {};
export const dismissAllNotificationsAsync = async () => {};
